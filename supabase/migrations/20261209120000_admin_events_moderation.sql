-- ================================================================
-- Admin authentication & event moderation workflow
--
-- Extends existing `profiles` and `events` tables (no duplicate tables):
--   1. Adds `profiles.is_admin` (locked down so clients cannot self-promote)
--      and `public.is_admin()` helper / RPC.
--   2. Extends `public.events` with hosting & moderation columns
--      (`status`, `host_id`, `rejection_reason`, etc.) and enforces a
--      mandatory non-empty reason on rejections via CHECK constraint + trigger.
--   3. Replaces public SELECT on `events` with RLS:
--        - Public (`anon` / `authenticated`) sees `status = 'approved'`
--        - Hosts also see their own submitted events (`host_id = auth.uid()`)
--        - Admins (`public.is_admin()`) see all events and can approve/reject
--   4. Adds `event-posters` storage bucket for hosted event posters.
-- ================================================================

-- ── 1. Admin flag on profiles & backend check ─────────────────────
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

create or replace function public.protect_profile_is_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_admin is distinct from old.is_admin and auth.uid() is not null then
    raise exception 'Only database administrators can modify admin permissions'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_is_admin on public.profiles;
create trigger profiles_protect_is_admin
  before update on public.profiles
  for each row execute function public.protect_profile_is_admin();

revoke execute on function public.protect_profile_is_admin() from public, anon, authenticated;

-- Authoritative backend admin check (used by RLS policies and RPC)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.is_admin = true
    )
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    or coalesce((auth.jwt() -> 'app_metadata' ->> 'is_admin') = 'true', false)
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ── 2. Extend public.events for hosting & moderation ──────────────
alter table public.events
  add column if not exists full_description text check (char_length(full_description) <= 5000),
  add column if not exists date_iso text,
  add column if not exists start_time text,
  add column if not exists end_time text,
  add column if not exists meeting_link text check (char_length(meeting_link) <= 500),
  add column if not exists registration_link text check (char_length(registration_link) <= 500),
  add column if not exists max_participants integer check (max_participants is null or max_participants between 1 and 5000),
  add column if not exists poster_url text check (char_length(poster_url) <= 500),
  add column if not exists community_id text references public.communities (id) on delete set null,
  add column if not exists community_name text check (char_length(community_name) <= 120),
  add column if not exists host_id uuid references public.profiles (id) on delete set null,
  add column if not exists host_name text check (char_length(host_name) <= 120),
  add column if not exists status text not null default 'approved',
  add column if not exists rejection_reason text check (char_length(rejection_reason) <= 1000),
  add column if not exists submitted_at timestamptz not null default now(),
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null;

-- Future inserts default to 'pending' (existing catalog rows stayed 'approved' above)
alter table public.events alter column status set default 'pending';

alter table public.events drop constraint if exists events_status_check;
alter table public.events add constraint events_status_check
  check (status in ('pending', 'approved', 'rejected'));

alter table public.events drop constraint if exists events_rejected_requires_reason;
alter table public.events add constraint events_rejected_requires_reason
  check (status <> 'rejected' or nullif(btrim(rejection_reason), '') is not null);

create index if not exists events_status_sort_idx on public.events (status, sort_order, submitted_at desc);
create index if not exists events_host_submitted_idx on public.events (host_id, submitted_at desc);
create index if not exists events_community_idx on public.events (community_id);
create index if not exists events_reviewed_by_idx on public.events (reviewed_by);

-- Populate defaults for newly submitted hosted events
create or replace function public.set_event_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
begin
  if new.submitted_at is null then
    new.submitted_at := now();
  end if;
  if new.full_description is null then
    new.full_description := new.description;
  end if;
  if new.host_id is not null and nullif(btrim(new.host_name), '') is null then
    select p.name into v_name from public.profiles p where p.id = new.host_id;
    if v_name is not null then
      new.host_name := v_name || ' · CommonGround Member';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists events_set_defaults on public.events;
create trigger events_set_defaults
  before insert on public.events
  for each row execute function public.set_event_defaults();

-- Enforce moderation metadata & mandatory rejection reason on status transitions
create or replace function public.enforce_event_moderation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     or new.rejection_reason is distinct from old.rejection_reason then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Only admins can moderate events' using errcode = '42501';
    end if;

    if new.status = 'approved' then
      new.rejection_reason := null;
      new.reviewed_at := coalesce(new.reviewed_at, now());
      new.reviewed_by := coalesce(new.reviewed_by, auth.uid());
    elsif new.status = 'rejected' then
      if nullif(btrim(new.rejection_reason), '') is null then
        raise exception 'A rejection reason is required' using errcode = '23514';
      end if;
      new.rejection_reason := btrim(new.rejection_reason);
      new.reviewed_at := coalesce(new.reviewed_at, now());
      new.reviewed_by := coalesce(new.reviewed_by, auth.uid());
    elsif new.status = 'pending' then
      new.rejection_reason := null;
      new.reviewed_at := null;
      new.reviewed_by := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists events_enforce_moderation on public.events;
create trigger events_enforce_moderation
  before update on public.events
  for each row execute function public.enforce_event_moderation();

revoke execute on function public.set_event_defaults(), public.enforce_event_moderation()
  from public, anon, authenticated;

-- ── 3. Row level security & grants on public.events ───────────────
drop policy if exists "Events are public" on public.events;
drop policy if exists "Events select policy" on public.events;
drop policy if exists "Hosts submit pending events" on public.events;
drop policy if exists "Admins moderate events" on public.events;
drop policy if exists "Admins delete events" on public.events;

create policy "Events select policy" on public.events
  for select
  using (
    status = 'approved'
    or host_id = (select auth.uid())
    or public.is_admin()
  );

create policy "Hosts submit pending events" on public.events
  for insert to authenticated
  with check (
    host_id = (select auth.uid())
    and status = 'pending'
    and rejection_reason is null
    and reviewed_at is null
    and reviewed_by is null
    and interested_count = 0
  );

create policy "Admins moderate events" on public.events
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins delete events" on public.events
  for delete to authenticated
  using (public.is_admin());

revoke all on public.events from anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert (
  title, category, date_label, date_iso, time_label, start_time, end_time,
  location_type, location, meeting_link, registration_link, max_participants,
  description, full_description, image_key, poster_url, community_id,
  community_name, host_id, host_name, status
) on public.events to authenticated;
grant update (status, rejection_reason, reviewed_at, reviewed_by) on public.events to authenticated;
grant delete on public.events to authenticated;

-- Only allow RSVPs to approved events
drop policy if exists "Users RSVP to events" on public.event_rsvps;
drop policy if exists "Users RSVP to approved events" on public.event_rsvps;
create policy "Users RSVP to approved events" on public.event_rsvps
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'approved'
    )
  );

-- ── 4. Realtime & poster storage ──────────────────────────────────
do $$
begin
  alter publication supabase_realtime add table public.events;
exception
  when duplicate_object then null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'event-posters',
  'event-posters',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/gif', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "Users see their own event posters" on storage.objects;
create policy "Users see their own event posters" on storage.objects
  for select to authenticated
  using (bucket_id = 'event-posters' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users upload event posters to their own folder" on storage.objects;
create policy "Users upload event posters to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'event-posters' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users delete their own event posters" on storage.objects;
create policy "Users delete their own event posters" on storage.objects
  for delete to authenticated
  using (bucket_id = 'event-posters' and (storage.foldername(name))[1] = (select auth.uid())::text);
