-- Sign-up details
--
-- The sign-up page sends what people tell us as user metadata. The trigger on
-- auth.users copies it into their public profile (name, role, city, bio, hobbies)
-- and into member_details, a private table only its owner can read (age, event
-- preferences). Metadata is whatever the browser sent, so every value is checked
-- here: anything unexpected is dropped rather than failing the sign-up.

create table public.member_details (
  user_id         uuid primary key references public.profiles (id) on delete cascade,
  age             smallint check (age between 13 and 120),
  wants_workshops text check (wants_workshops in ('yes', 'maybe', 'no')),
  event_formats   text[] not null default '{}'
                  check (event_formats <@ array['in-person', 'online']),
  availability    text[] not null default '{}'
                  check (availability <@ array['weekday-daytime', 'weekday-evenings', 'weekends']),
  looking_for     text[] not null default '{}'
                  check (looking_for <@ array['friends', 'learn', 'events', 'share', 'teach']),
  experience      text check (experience in ('new', 'some', 'lots')),
  email_updates   boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger member_details_touch_updated_at
  before update on public.member_details
  for each row execute function public.touch_updated_at();

-- The allowed values of a metadata list, without repeats
create function public.signup_choices(meta jsonb, key text, allowed text[])
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct v order by v), '{}')
  from jsonb_array_elements_text(
    case when jsonb_typeof(meta -> key) = 'array' then meta -> key else '[]'::jsonb end
  ) as v
  where v = any (allowed)
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  age_text text := btrim(meta ->> 'age');
  v_age int;
  v_workshops text := meta ->> 'wants_workshops';
  v_experience text := meta ->> 'experience';
begin
  if age_text ~ '^\d{1,3}$' then
    v_age := age_text::int;
    if v_age not between 13 and 120 then v_age := null; end if;
  end if;
  if v_workshops not in ('yes', 'maybe', 'no') then v_workshops := null; end if;
  if v_experience not in ('new', 'some', 'lots') then v_experience := null; end if;

  insert into public.profiles (id, name, role, bio, location, interests)
  values (
    new.id,
    left(coalesce(nullif(btrim(meta ->> 'name'), ''), split_part(new.email, '@', 1)), 80),
    left(nullif(btrim(meta ->> 'role'), ''), 120),
    left(nullif(btrim(meta ->> 'bio'), ''), 1000),
    left(nullif(btrim(meta ->> 'location'), ''), 120),
    -- Only hobbies that exist
    public.signup_choices(meta, 'interests', array(select h.id from public.hobbies h))
  );

  insert into public.member_details
    (user_id, age, wants_workshops, event_formats, availability, looking_for, experience, email_updates)
  values (
    new.id,
    v_age,
    v_workshops,
    public.signup_choices(meta, 'event_formats', array['in-person', 'online']),
    public.signup_choices(meta, 'availability', array['weekday-daytime', 'weekday-evenings', 'weekends']),
    public.signup_choices(meta, 'looking_for', array['friends', 'learn', 'events', 'share', 'teach']),
    v_experience,
    coalesce(meta -> 'email_updates' = 'true'::jsonb, false)
  );
  return new;
end;
$$;

-- Everyone who signed up before this has an empty row to fill in from their profile
insert into public.member_details (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

-- Only the triggers call these
revoke execute on function public.handle_new_user(), public.signup_choices(jsonb, text, text[])
  from public, anon, authenticated;

-- Private: each person reads and edits only their own row. Rows are made at sign-up.
alter table public.member_details enable row level security;

create policy "Members see their own details" on public.member_details
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Members update their own details" on public.member_details
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.member_details from anon, authenticated;
grant select on public.member_details to authenticated;
grant update (age, wants_workshops, event_formats, availability, looking_for, experience, email_updates)
  on public.member_details to authenticated;
