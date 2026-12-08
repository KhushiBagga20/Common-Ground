-- Let people delete their own account from Settings.
--
-- Deleting the login (auth.users) cascades to profiles, and from there to posts,
-- replies, likes, saves, RSVPs, memberships, follows, notifications and sign-up
-- details. Storage files can't be removed from SQL, so the app deletes the
-- person's pictures through the Storage API before calling this.
--
-- Security definer because only the database owner may delete from auth.users.
-- It only ever deletes the caller: auth.uid() comes from their own session token.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Log in to delete your account' using errcode = '42501';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
