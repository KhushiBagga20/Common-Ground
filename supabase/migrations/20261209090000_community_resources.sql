-- ================================================================
-- PENDING MANUAL EXECUTION BY SUPABASE ADMIN
-- CommonGround — Community Resources Migration
--
-- Do NOT assume this has been applied automatically.
-- A Supabase admin must review and execute this file manually in
-- the Supabase SQL Editor (or via supabase db push).
-- ================================================================

-- ── 1. Extend existing tables without altering existing data ─────

-- Support optional private communities (all 19 existing communities default to public)
alter table public.communities
  add column if not exists is_private boolean not null default false;

-- Support community admins inside the existing community_members table
alter table public.community_members
  add column if not exists role text not null default 'member';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'community_members_role_check'
      and conrelid = 'public.community_members'::regclass
  ) then
    alter table public.community_members
      add constraint community_members_role_check
      check (role in ('member', 'admin'));
  end if;
end $$;

create index if not exists community_members_community_role_idx
  on public.community_members (community_id, user_id, role);

-- Prevent authenticated clients from self-assigning 'admin' on join
create or replace function public.enforce_default_member_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('role', true) in ('anon', 'authenticated') then
    new.role := 'member';
  end if;
  return new;
end;
$$;

drop trigger if exists community_members_default_member_role on public.community_members;
create trigger community_members_default_member_role
  before insert on public.community_members
  for each row execute function public.enforce_default_member_role();

revoke execute on function public.enforce_default_member_role()
  from public, anon, authenticated;

-- ── 2. Community Resources table ─────────────────────────────────

create table if not exists public.community_resources (
  id               text primary key default gen_random_uuid()::text,
  community_id     text not null references public.communities (id) on delete cascade,
  user_id          uuid references public.profiles (id) on delete set null,
  contributor_name text,
  title            text not null check (char_length(btrim(title)) between 1 and 160),
  description      text check (char_length(description) <= 1000),
  resource_type    text not null check (resource_type in ('pdf', 'youtube_playlist')),
  category         text not null check (char_length(btrim(category)) between 1 and 60),
  file_path        text,
  resource_url     text,
  thumbnail_url    text,
  is_curated       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint community_resources_payload_check check (
    (
      resource_type = 'youtube_playlist'
      and file_path is null
      and resource_url is not null
      and char_length(btrim(resource_url)) > 0
    )
    or
    (
      resource_type = 'pdf'
      and (
        (file_path is not null and char_length(btrim(file_path)) > 0)
        or (resource_url is not null and char_length(btrim(resource_url)) > 0)
      )
    )
  )
);

create index if not exists community_resources_community_created_idx
  on public.community_resources (community_id, created_at desc);

create index if not exists community_resources_user_idx
  on public.community_resources (user_id);

create index if not exists community_resources_community_category_idx
  on public.community_resources (community_id, category);

-- ── 3. Triggers for updated_at, contributor name, and immutability ──

drop trigger if exists community_resources_touch_updated_at on public.community_resources;
create trigger community_resources_touch_updated_at
  before update on public.community_resources
  for each row execute function public.touch_updated_at();

-- Stamp the contributor's profile name on insert so it can't be spoofed by the client
create or replace function public.set_resource_contributor_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is not null then
    select coalesce(nullif(btrim(p.name), ''), 'Community Member')
      into new.contributor_name
    from public.profiles p
    where p.id = new.user_id;
  elsif new.is_curated then
    new.contributor_name := coalesce(nullif(btrim(new.contributor_name), ''), 'Curated Starter');
  end if;
  return new;
end;
$$;

drop trigger if exists community_resources_contributor_name on public.community_resources;
create trigger community_resources_contributor_name
  before insert on public.community_resources
  for each row execute function public.set_resource_contributor_name();

-- Prevent client updates from reassigning ownership, community, or curated flag.
-- Checks current_user, not the session's role setting: when an account is deleted,
-- the database clears user_id as the table owner, and that must not be undone
-- (the session role still reads 'authenticated' inside delete_my_account()).
create or replace function public.guard_resource_immutable_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.community_id := old.community_id;
    new.user_id := old.user_id;
    new.is_curated := old.is_curated;
    new.contributor_name := old.contributor_name;
  end if;
  -- The contributor deleted their account: keep the resource, drop their name
  if old.user_id is not null and new.user_id is null then
    new.contributor_name := 'Former member';
  end if;
  return new;
end;
$$;

drop trigger if exists community_resources_guard_immutable on public.community_resources;
create trigger community_resources_guard_immutable
  before update on public.community_resources
  for each row execute function public.guard_resource_immutable_fields();

revoke execute on function
  public.set_resource_contributor_name(),
  public.guard_resource_immutable_fields()
  from public, anon, authenticated;

-- ── 4. Membership & Admin helper functions ───────────────────────

create or replace function public.is_community_member(
  target_community_id text,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.community_members cm
    where cm.community_id = target_community_id
      and cm.user_id = target_user_id
  );
$$;

create or replace function public.is_community_admin(
  target_community_id text,
  target_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.community_members cm
    where cm.community_id = target_community_id
      and cm.user_id = target_user_id
      and cm.role = 'admin'
  );
$$;

revoke all on function public.is_community_member(text, uuid) from public;
revoke all on function public.is_community_admin(text, uuid) from public;
grant execute on function public.is_community_member(text, uuid) to anon, authenticated;
grant execute on function public.is_community_admin(text, uuid) to anon, authenticated;

-- ── 5. Row Level Security on community_resources ─────────────────

alter table public.community_resources enable row level security;

drop policy if exists "Public or member resources are viewable" on public.community_resources;
create policy "Public or member resources are viewable"
  on public.community_resources
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.communities c
      where c.id = community_id
        and c.is_private = false
    )
    or (
      auth.uid() is not null
      and public.is_community_member(community_id, (select auth.uid()))
    )
  );

drop policy if exists "Joined members can add resources" on public.community_resources;
create policy "Joined members can add resources"
  on public.community_resources
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and is_curated = false
    and public.is_community_member(community_id, (select auth.uid()))
  );

drop policy if exists "Owners and community admins can update resources" on public.community_resources;
create policy "Owners and community admins can update resources"
  on public.community_resources
  for update
  to authenticated
  using (
    public.is_community_admin(community_id, (select auth.uid()))
    or (
      user_id = (select auth.uid())
      and public.is_community_member(community_id, (select auth.uid()))
    )
  )
  with check (
    public.is_community_admin(community_id, (select auth.uid()))
    or (
      user_id = (select auth.uid())
      and public.is_community_member(community_id, (select auth.uid()))
    )
  );

drop policy if exists "Owners and community admins can delete resources" on public.community_resources;
create policy "Owners and community admins can delete resources"
  on public.community_resources
  for delete
  to authenticated
  using (
    public.is_community_admin(community_id, (select auth.uid()))
    or (
      user_id = (select auth.uid())
      and public.is_community_member(community_id, (select auth.uid()))
    )
  );

-- Explicit column privileges
revoke all on public.community_resources from anon, authenticated;
grant select on public.community_resources to anon, authenticated;
grant insert (
  community_id, user_id, title, description, resource_type, category, file_path, resource_url, thumbnail_url
) on public.community_resources to authenticated;
grant update (
  title, description, resource_type, category, file_path, resource_url, thumbnail_url
) on public.community_resources to authenticated;
grant delete on public.community_resources to authenticated;

-- Optional realtime subscription for live resource updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'community_resources'
  ) then
    alter publication supabase_realtime add table public.community_resources;
  end if;
end $$;

-- ── 6. Storage Bucket & Access Policies (community-resources) ────
-- Files are stored at: <community_id>/<user_id>/<timestamp>-<filename>.pdf
-- Bucket is private (public = false) so private community PDFs cannot bypass RLS.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-resources',
  'community-resources',
  false,
  15728640, -- 15 MB max PDF size
  array['application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "Community resource PDFs viewable by members or on public communities" on storage.objects;
create policy "Community resource PDFs viewable by members or on public communities"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'community-resources'
    and (
      exists (
        select 1
        from public.communities c
        where c.id = (storage.foldername(name))[1]
          and c.is_private = false
      )
      or (
        auth.uid() is not null
        and public.is_community_member((storage.foldername(name))[1], (select auth.uid()))
      )
    )
  );

drop policy if exists "Joined members can upload PDFs to their community folder" on storage.objects;
create policy "Joined members can upload PDFs to their community folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'community-resources'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and public.is_community_member((storage.foldername(name))[1], (select auth.uid()))
  );

drop policy if exists "Owners and community admins can update resource PDFs" on storage.objects;
create policy "Owners and community admins can update resource PDFs"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'community-resources'
    and (
      public.is_community_admin((storage.foldername(name))[1], (select auth.uid()))
      or (
        (storage.foldername(name))[2] = (select auth.uid())::text
        and public.is_community_member((storage.foldername(name))[1], (select auth.uid()))
      )
    )
  );

drop policy if exists "Owners and community admins can delete resource PDFs" on storage.objects;
create policy "Owners and community admins can delete resource PDFs"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'community-resources'
    and (
      public.is_community_admin((storage.foldername(name))[1], (select auth.uid()))
      or (
        (storage.foldername(name))[2] = (select auth.uid())::text
        and public.is_community_member((storage.foldername(name))[1], (select auth.uid()))
      )
    )
  );
