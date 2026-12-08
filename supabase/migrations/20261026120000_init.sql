-- ================================================================
-- CommonGround — schema
-- Catalogue (hobbies, communities, events, posts, replies) and the
-- social graph (profiles, memberships, follows) are readable by
-- everyone. Each person can only write their own rows. Likes, saves,
-- RSVPs and notifications are private to their owner. Every count
-- starts at zero and is kept by triggers.
-- ================================================================

-- ── Catalogue ────────────────────────────────────────────────────
create table public.hobbies (
  id               text primary key,
  name             text not null,
  emoji            text,
  color            text,
  category         text,
  description      text,
  long_description text,
  sort_order       integer not null default 0
);

create table public.communities (
  id              text primary key,
  hobby_id        text references public.hobbies (id) on delete set null,
  name            text not null,
  description     text,
  member_count    integer not null default 0,
  post_count      integer not null default 0,
  color           text,
  trending        boolean not null default false,
  tags            text[] not null default '{}',
  related_hobbies text[] not null default '{}',
  sort_order      integer not null default 0
);

create table public.events (
  id               text primary key default gen_random_uuid()::text,
  title            text not null,
  category         text,
  date_label       text,
  time_label       text,
  location_type    text check (location_type in ('in-person', 'online')),
  location         text,
  description      text,
  interested_count integer not null default 0,
  image_key        text,  -- maps to bundled art in src/data/events.js
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now()
);

-- ── People ───────────────────────────────────────────────────────
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text check (char_length(name) <= 80),
  role       text check (char_length(role) <= 120),
  bio        text check (char_length(bio) <= 1000),
  location   text check (char_length(location) <= 120),
  website    text check (char_length(website) <= 200),
  avatar_url text check (char_length(avatar_url) <= 500),
  interests  text[] not null default '{}',
  details    jsonb not null default '{}'::jsonb
             check (octet_length(details::text) <= 20000),  -- small extras like the joined label
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_interests_idx on public.profiles using gin (interests);

create table public.posts (
  id             text primary key default gen_random_uuid()::text,
  community_id   text references public.communities (id) on delete set null,
  author_id      uuid references public.profiles (id) on delete cascade,
  demo_author_id text,  -- seeded sample posts point at the app's sample people instead
  author_name    text,
  type           text not null default 'discussion'
                 check (type in ('discussion', 'question', 'idea', 'project')),
  title          text not null check (char_length(title) between 1 and 200),
  body           text check (char_length(body) <= 5000),
  interests      text[] not null default '{}',
  tags           text[] not null default '{}',
  attachments    jsonb not null default '{}'::jsonb
                 check (octet_length(attachments::text) <= 20000),
  reply_count    integer not null default 0,
  like_count     integer not null default 0,
  created_at     timestamptz not null default now()
);

create index posts_community_created_idx on public.posts (community_id, created_at desc);
create index posts_author_idx on public.posts (author_id);

create table public.post_replies (
  id         uuid primary key default gen_random_uuid(),
  post_id    text not null references public.posts (id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index post_replies_post_idx on public.post_replies (post_id, created_at);
create index post_replies_author_idx on public.post_replies (author_id);

-- ── What each person did ─────────────────────────────────────────
create table public.community_members (
  community_id text not null references public.communities (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at    timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.post_likes (
  post_id    text not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.saved_posts (
  post_id    text not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.event_rsvps (
  event_id   text not null references public.events (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status     text not null check (status in ('interested', 'going')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id, status)
);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,  -- who it's for
  actor_id   uuid not null references public.profiles (id) on delete cascade,  -- who did it
  type       text not null check (type in ('reply', 'like', 'follow')),
  post_id    text references public.posts (id) on delete cascade,
  reply_id   uuid references public.post_replies (id) on delete cascade,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index community_members_user_idx on public.community_members (user_id);
create index post_likes_user_idx on public.post_likes (user_id);
create index saved_posts_user_idx on public.saved_posts (user_id, created_at desc);
create index event_rsvps_user_idx on public.event_rsvps (user_id);
create index follows_followee_idx on public.follows (followee_id);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ── Triggers ─────────────────────────────────────────────────────

-- Every new auth user gets a profile, named after their email
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(split_part(new.email, '@', 1), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Counts run as definer: people can't update catalogue rows themselves
create function public.count_community_members()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set member_count = member_count + 1 where id = new.community_id;
    return new;
  end if;
  update public.communities set member_count = greatest(member_count - 1, 0) where id = old.community_id;
  return old;
end;
$$;

create trigger community_members_count
  after insert or delete on public.community_members
  for each row execute function public.count_community_members();

create function public.count_post_likes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id;
    return new;
  end if;
  update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  return old;
end;
$$;

create trigger post_likes_count
  after insert or delete on public.post_likes
  for each row execute function public.count_post_likes();

create function public.count_post_replies()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set reply_count = reply_count + 1 where id = new.post_id;
    return new;
  end if;
  update public.posts set reply_count = greatest(reply_count - 1, 0) where id = old.post_id;
  return old;
end;
$$;

create trigger post_replies_count
  after insert or delete on public.post_replies
  for each row execute function public.count_post_replies();

create function public.count_event_interest()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'interested' then
    update public.events set interested_count = interested_count + 1 where id = new.event_id;
  elsif tg_op = 'DELETE' and old.status = 'interested' then
    update public.events set interested_count = greatest(interested_count - 1, 0) where id = old.event_id;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger event_rsvps_count
  after insert or delete on public.event_rsvps
  for each row execute function public.count_event_interest();

-- Every post counts, sample posts included, so the number matches what you can see
create function public.count_community_posts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.community_id is not null then
    update public.communities set post_count = post_count + 1 where id = new.community_id;
  elsif tg_op = 'DELETE' and old.community_id is not null then
    update public.communities set post_count = greatest(post_count - 1, 0) where id = old.community_id;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger posts_count
  after insert or delete on public.posts
  for each row execute function public.count_community_posts();

-- Stamp the author's current display name so it can't be spoofed from the client
create function public.set_post_author_name()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.author_id is not null then
    select p.name into new.author_name from public.profiles p where p.id = new.author_id;
  end if;
  return new;
end;
$$;

create trigger posts_author_name
  before insert on public.posts
  for each row execute function public.set_post_author_name();

-- ── Notifications, written by the database (people can't insert them) ──
create function public.notify_reply()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
begin
  select author_id into recipient from public.posts where id = new.post_id;
  if recipient is not null and recipient <> new.author_id then
    insert into public.notifications (user_id, actor_id, type, post_id, reply_id)
    values (recipient, new.author_id, 'reply', new.post_id, new.id);
  end if;
  return new;
end;
$$;

create trigger post_replies_notify
  after insert on public.post_replies
  for each row execute function public.notify_reply();

-- A like notifies the author; unliking takes back the unread notification
create function public.notify_like()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
begin
  if tg_op = 'INSERT' then
    select author_id into recipient from public.posts where id = new.post_id;
    if recipient is not null and recipient <> new.user_id then
      insert into public.notifications (user_id, actor_id, type, post_id)
      values (recipient, new.user_id, 'like', new.post_id);
    end if;
    return new;
  end if;
  delete from public.notifications
  where type = 'like' and actor_id = old.user_id and post_id = old.post_id and read_at is null;
  return old;
end;
$$;

create trigger post_likes_notify
  after insert or delete on public.post_likes
  for each row execute function public.notify_like();

create function public.notify_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.followee_id, new.follower_id, 'follow');
    return new;
  end if;
  delete from public.notifications
  where type = 'follow' and actor_id = old.follower_id and user_id = old.followee_id and read_at is null;
  return old;
end;
$$;

create trigger follows_notify
  after insert or delete on public.follows
  for each row execute function public.notify_follow();

-- These only run as triggers; nobody should call them directly through the API
revoke execute on function
  public.handle_new_user(), public.touch_updated_at(), public.count_community_members(),
  public.count_post_likes(), public.count_post_replies(), public.count_event_interest(),
  public.count_community_posts(), public.set_post_author_name(), public.notify_reply(),
  public.notify_like(), public.notify_follow()
  from public, anon, authenticated;

-- ── Row level security ───────────────────────────────────────────
alter table public.hobbies           enable row level security;
alter table public.communities       enable row level security;
alter table public.events            enable row level security;
alter table public.profiles          enable row level security;
alter table public.posts             enable row level security;
alter table public.post_replies      enable row level security;
alter table public.community_members enable row level security;
alter table public.post_likes        enable row level security;
alter table public.saved_posts       enable row level security;
alter table public.event_rsvps       enable row level security;
alter table public.follows           enable row level security;
alter table public.notifications     enable row level security;

create policy "Hobbies are public" on public.hobbies for select using (true);
create policy "Communities are public" on public.communities for select using (true);
create policy "Events are public" on public.events for select using (true);
create policy "Posts are public" on public.posts for select using (true);
create policy "Replies are public" on public.post_replies for select using (true);
create policy "Profiles are public" on public.profiles for select using (true);
create policy "Memberships are public" on public.community_members for select using (true);
create policy "Follows are public" on public.follows for select using (true);

create policy "Users update their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Users publish their own posts" on public.posts
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and demo_author_id is null
    and like_count = 0
    and reply_count = 0
  );

create policy "Users delete their own posts" on public.posts
  for delete to authenticated
  using (author_id = (select auth.uid()));

create policy "Users reply as themselves" on public.post_replies
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Users delete their own replies" on public.post_replies
  for delete to authenticated using (author_id = (select auth.uid()));

create policy "Users join communities" on public.community_members
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users leave communities" on public.community_members
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users see their own likes" on public.post_likes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users like posts" on public.post_likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users unlike posts" on public.post_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users see their own saves" on public.saved_posts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users save posts" on public.saved_posts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users unsave posts" on public.saved_posts
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users see their own RSVPs" on public.event_rsvps
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users RSVP to events" on public.event_rsvps
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users cancel RSVPs" on public.event_rsvps
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users follow as themselves" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "Users unfollow" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

create policy "Users see their own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark their notifications read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users clear their notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

-- Supabase can grant every privilege on new tables to anon and authenticated by default.
-- Start from none, so the grants below are exactly what each role gets.
revoke all on public.hobbies, public.communities, public.events, public.profiles, public.posts,
  public.post_replies, public.community_members, public.post_likes, public.saved_posts,
  public.event_rsvps, public.follows, public.notifications
  from anon, authenticated;

grant select on public.hobbies, public.communities, public.events, public.posts, public.post_replies,
  public.profiles, public.community_members, public.follows
  to anon, authenticated;
grant update (name, role, bio, location, website, avatar_url, interests, details) on public.profiles to authenticated;
grant insert, delete on public.posts, public.post_replies, public.follows to authenticated;
grant insert, delete on public.community_members to authenticated;
grant select, insert, delete on public.post_likes, public.saved_posts, public.event_rsvps to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;  -- marking read is the only edit

-- ── Live updates ─────────────────────────────────────────────────
-- New posts and replies appear without a refresh, and like/reply/member
-- counts update live. Realtime still applies the policies above: each
-- person only receives their own notifications.
alter publication supabase_realtime add table
  public.communities, public.posts, public.post_replies, public.notifications;

-- ── Storage ──────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('post-media', 'post-media', true, 20971520,  -- 20 MB
   array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('avatars', 'avatars', true, 5242880,  -- 5 MB
   array['image/png', 'image/jpeg', 'image/gif', 'image/webp'])
on conflict (id) do nothing;

-- Files live under <user id>/… so people can only write to their own folder.
-- Both buckets are public, so anyone can view a file by its URL.
create policy "Users see files in their own folder" on storage.objects
  for select to authenticated
  using (bucket_id in ('post-media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users upload to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('post-media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users replace files in their own folder" on storage.objects
  for update to authenticated
  using (bucket_id in ('post-media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete files in their own folder" on storage.objects
  for delete to authenticated
  using (bucket_id in ('post-media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
