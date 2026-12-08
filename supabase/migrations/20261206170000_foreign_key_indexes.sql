-- Indexes for foreign keys the Supabase performance advisor flagged.
-- Deleting a post, reply or account looks up its notifications by these columns.
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_post_idx on public.notifications (post_id);
create index notifications_reply_idx on public.notifications (reply_id);
create index communities_hobby_idx on public.communities (hobby_id);
