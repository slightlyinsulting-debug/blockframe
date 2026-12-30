-- Blockframe database setup.
--
-- Run this once in a new Supabase project (SQL Editor > New query > paste > Run).
-- It creates the tables, the permissions, the anti-spam limits and the poster
-- storage bucket. Website updates never touch this data.
--
-- How it is protected:
--   * Every table has Row Level Security, so the rules below apply even to
--     someone who calls the database directly instead of using the website.
--   * API access is granted column by column. Anything not granted is refused.
--   * Helper functions live in the "private" schema, which the API can't reach.

begin;

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Text helpers
-- ---------------------------------------------------------------------------

-- "Émile's Film: Part 2" -> "emilesfilmpart2". Used for search and duplicates.
-- src/lib/validation.ts has a matching version for search queries.
create function private.title_key(p_title text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(
    nullif(
      regexp_replace(
        regexp_replace(lower(normalize(p_title, NFKD)), '[\u0300-\u036f]', '', 'g'),
        '[^[:alnum:]]+', '', 'g'),
      ''),
    lower(btrim(p_title)))
$$;

-- Reduces a link to a comparable key, so that youtu.be/X, youtube.com/watch?v=X
-- and youtube.com/shorts/X all count as the same video.
create function private.url_key(p_url text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v_rest text := split_part(regexp_replace(btrim(p_url), '^https?://(www\.|m\.)?', '', 'i'), '#', 1);
  v_host text := lower(substring(v_rest from '^[^/?]*'));
  v_tail text := substr(v_rest, length(v_host) + 1);
  v_id text;
begin
  if v_host in ('youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'youtu.be') then
    v_id := coalesce(
      substring(v_tail from '[?&]v=([A-Za-z0-9_-]{11})'),
      substring(v_tail from '^/(?:shorts|embed|live|v)/([A-Za-z0-9_-]{11})'),
      case when v_host = 'youtu.be' then substring(v_tail from '^/([A-Za-z0-9_-]{11})') end);
    if v_id is not null then
      return 'youtube:' || v_id;
    end if;
  elsif v_host in ('vimeo.com', 'player.vimeo.com') then
    v_id := substring(v_tail from '/([0-9]{6,})');
    if v_id is not null then
      return 'vimeo:' || v_id;
    end if;
  end if;

  -- Drop tracking parameters, then tidy up what is left.
  v_tail := regexp_replace(v_tail, '([?&])(utm_[^=&]*|si|feature|fbclid|gclid|ref)=[^&]*', '\1', 'g');
  v_tail := regexp_replace(v_tail, '&{2,}', '&', 'g');
  v_tail := replace(v_tail, '?&', '?');
  v_tail := regexp_replace(v_tail, '[?&]+$', '');
  return v_host || regexp_replace(v_tail, '/+$', '');
end
$$;

create function private.release_year(p_date date) returns int
language sql immutable set search_path = '' as $$
  select extract(year from p_date)::int
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  role text not null default 'member' check (role in ('member', 'admin')),
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 120),
  description text not null check (char_length(description) between 20 and 600),
  release_date date not null,
  url text not null check (
    char_length(url) <= 500
    and url ~* '^https?://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9](:[0-9]{1,5})?([/?#][^[:space:]<>"]*)?$'
  ),
  -- Base name of the poster in the "posters" bucket. Two files exist for each
  -- poster: <poster_path>.webp and <poster_path>-sm.webp.
  poster_path text not null unique check (poster_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  submitted_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Filled in by triggers. Nobody can write to these through the API.
  title_key text not null,
  url_key text not null,
  rating_count int not null default 0 check (rating_count >= 0),
  rating_sum int not null default 0 check (rating_sum >= 0),
  average_rating numeric(3, 2) generated always as (
    case when rating_count > 0 then round(rating_sum::numeric / rating_count / 2, 2) end
  ) stored
);

-- These two indexes are what finally stop duplicates, even if two people
-- submit the same project at the same moment.
create unique index projects_url_key on public.projects (url_key);
create unique index projects_title_year_key on public.projects (title_key, (extract(year from release_date)));

create index projects_popular on public.projects (rating_count desc, created_at desc, id);
create index projects_newest on public.projects (release_date desc, created_at desc, id);
create index projects_top on public.projects (average_rating desc nulls last, rating_count desc, id);
create index projects_submitted_by on public.projects (submitted_by);
create index projects_search on public.projects using gin (title_key extensions.gin_trgm_ops);

-- The primary key is what limits each user to one rating per project.
-- Scores are stored in half stars: 1 = half a star, 10 = five stars.
create table public.ratings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  score smallint not null check (score between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index ratings_project on public.ratings (project_id);
create index ratings_user_recent on public.ratings (user_id, updated_at desc);

-- Keeps old links working after two projects are merged.
create table public.slug_redirects (
  slug text primary key,
  project_id uuid not null references public.projects (id) on delete cascade
);
create index slug_redirects_project on public.slug_redirects (project_id);

-- One row per rate-limited action. Old rows are cleaned up as people act.
create table private.rate_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index rate_events_lookup on private.rate_events (user_id, action, created_at);

-- ---------------------------------------------------------------------------
-- Who is asking?
-- ---------------------------------------------------------------------------

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and not suspended)
$$;

create function private.can_write() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and not suspended)
$$;

create function private.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Rate limits
-- ---------------------------------------------------------------------------

-- Refuses the action if the user has already done it p_max times in p_window.
-- Raising an error undoes the whole change that triggered it.
create function private.check_rate(p_action text, p_max int, p_window interval, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or private.is_admin() then
    return;
  end if;
  if (select count(*) from private.rate_events
      where user_id = v_user and action = p_action
        and created_at > clock_timestamp() - p_window) >= p_max then
    raise exception '%', p_message using errcode = 'P0001', detail = 'rate_limited';
  end if;
end
$$;

create function private.record_action(p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or private.is_admin() then
    return;
  end if;
  delete from private.rate_events
    where user_id = v_user and action = p_action
      and created_at < clock_timestamp() - interval '1 day';
  insert into private.rate_events (user_id, action) values (v_user, p_action);
end
$$;

-- Makes one user's actions wait for each other, so that sending many requests
-- at once can't slip past the limits.
create function private.lock_user() returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(coalesce(auth.uid()::text, ''), 0))
  where auth.uid() is not null
$$;

-- Change the submission limits here.
create function private.check_submission_rate() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_rate('submit', 5, interval '1 hour',
    'You can submit up to 5 projects an hour. Try again a little later.');
  perform private.check_rate('submit', 15, interval '1 day',
    'You can submit up to 15 projects a day. Try again tomorrow.');
end
$$;

-- ---------------------------------------------------------------------------
-- New accounts
-- ---------------------------------------------------------------------------

-- Gives every new account a profile. If the username is missing, invalid or was
-- taken a moment earlier, the account still works and gets a generated name.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_username text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if v_username !~ '^[A-Za-z0-9_]{3,20}$' then
    v_username := 'member_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;
  begin
    insert into public.profiles (id, username) values (new.id, v_username);
  exception when unique_violation then
    insert into public.profiles (id, username)
    values (new.id, 'member_' || substr(replace(new.id::text, '-', ''), 1, 10));
  end;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Project rules
-- ---------------------------------------------------------------------------

-- Stops with a helpful message if the project already exists. The "detail"
-- holds the existing project's slug, so the website can link to it.
create function private.check_duplicate(p_title text, p_url text, p_release_date date, p_ignore uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
declare
  v_match record;
begin
  select p.slug, p.title, p.url_key = private.url_key(p_url) as same_url
    into v_match
    from public.projects p
    where p.id is distinct from p_ignore
      and (p.url_key = private.url_key(p_url)
        or (p.title_key = private.title_key(p_title)
          and private.release_year(p.release_date) = private.release_year(p_release_date)))
    order by same_url desc
    limit 1;
  if found then
    raise exception '%', case when v_match.same_url
        then format('That link is already on Blockframe as “%s”.', v_match.title)
        else format('“%s” from the same year is already on Blockframe.', v_match.title) end
      using errcode = 'P0001', detail = 'duplicate:' || v_match.slug;
  end if;
end
$$;

create function private.make_slug(p_title text, p_release_date date) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_base text := btrim(left(regexp_replace(
    regexp_replace(lower(normalize(p_title, NFKD)), '[''’\u0300-\u036f]', '', 'g'),
    '[^a-z0-9]+', '-', 'g'), 80), '-');
  v_slug text;
begin
  if v_base = '' then
    v_base := 'project';
  end if;
  foreach v_slug in array array[
    v_base,
    v_base || '-' || private.release_year(p_release_date),
    v_base || '-' || substr(gen_random_uuid()::text, 1, 8)
  ] loop
    exit when not exists (select 1 from public.projects where slug = v_slug)
      and not exists (select 1 from public.slug_redirects where slug = v_slug);
  end loop;
  return v_slug;
end
$$;

create function private.before_project_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can_write() then
    raise exception 'Your account is suspended, so you can''t submit or edit projects.'
      using errcode = 'P0001', detail = 'suspended';
  end if;
  perform private.lock_user();

  new.title := btrim(regexp_replace(new.title, '\s+', ' ', 'g'));
  new.description := btrim(new.description);
  new.url := btrim(new.url);
  new.title_key := private.title_key(new.title);
  new.url_key := private.url_key(new.url);

  if new.release_date < date '2009-05-01' or new.release_date > current_date + interval '5 years' then
    raise exception 'Choose a release date between May 2009 and five years from now.'
      using errcode = 'P0001', detail = 'release_date';
  end if;

  perform private.check_duplicate(new.title, new.url, new.release_date, new.id);

  -- Posters can only be uploaded by the website's server, after it has checked
  -- and re-encoded the image. This makes sure the poster is one of those.
  if (tg_op = 'INSERT' or new.poster_path is distinct from old.poster_path)
    and not exists (
      select 1 from storage.objects
      where bucket_id = 'posters' and name = new.poster_path || '.webp') then
    raise exception 'The poster did not upload. Choose the image again.'
      using errcode = 'P0001', detail = 'poster';
  end if;

  if tg_op = 'INSERT' then
    perform private.check_submission_rate();
    perform private.record_action('submit');
    new.slug := private.make_slug(new.title, new.release_date);
  else
    perform private.check_rate('edit', 30, interval '1 hour',
      'You''ve made a lot of edits. Try again in an hour.');
    perform private.record_action('edit');
    new.updated_at := now();
  end if;
  return new;
end
$$;

create trigger before_project_insert
  before insert on public.projects
  for each row execute function private.before_project_write();

-- Listing the columns means rating totals can change without running this.
create trigger before_project_update
  before update of title, description, release_date, url, poster_path on public.projects
  for each row execute function private.before_project_write();

-- ---------------------------------------------------------------------------
-- Rating rules
-- ---------------------------------------------------------------------------

create function private.before_rating_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can_write() then
    raise exception 'Your account is suspended, so you can''t rate projects.'
      using errcode = 'P0001', detail = 'suspended';
  end if;
  perform private.lock_user();
  perform private.check_rate('rate', 60, interval '5 minutes',
    'That''s a lot of ratings at once. Try again in a few minutes.');
  perform private.record_action('rate');
  new.updated_at := now();
  return new;
end
$$;

create trigger before_rating_write
  before insert or update of score on public.ratings
  for each row execute function private.before_rating_write();

-- Keeps each project's rating totals in step with the ratings table.
create function private.after_rating_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.projects
      set rating_count = rating_count - 1, rating_sum = rating_sum - old.score
      where id = old.project_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.projects
      set rating_count = rating_count + 1, rating_sum = rating_sum + new.score
      where id = new.project_id;
  end if;
  return null;
end
$$;

create trigger after_rating_change
  after insert or update or delete on public.ratings
  for each row execute function private.after_rating_change();

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.ratings enable row level security;
alter table public.slug_redirects enable row level security;
alter table private.rate_events enable row level security;

revoke all on public.profiles, public.projects, public.ratings, public.slug_redirects
  from anon, authenticated;
grant all on public.profiles, public.projects, public.ratings, public.slug_redirects
  to service_role;

-- Reading. Role and suspension status are deliberately not readable.
grant select (id, username, created_at) on public.profiles to anon, authenticated;
grant select on public.projects, public.ratings, public.slug_redirects to anon, authenticated;

-- Writing.
grant insert (title, description, release_date, url, poster_path) on public.projects to authenticated;
grant update (title, description, release_date, url, poster_path) on public.projects to authenticated;
grant delete on public.projects to authenticated;
grant insert (project_id, score) on public.ratings to authenticated;
grant update (score) on public.ratings to authenticated;
grant delete on public.ratings to authenticated;

create policy "Profiles are public" on public.profiles
  for select to anon, authenticated using (true);

create policy "Projects are public" on public.projects
  for select to anon, authenticated using (true);
create policy "Members submit as themselves" on public.projects
  for insert to authenticated
  with check (submitted_by = (select auth.uid()) and (select private.can_write()));
create policy "Members edit their own projects, admins edit any" on public.projects
  for update to authenticated
  using ((submitted_by = (select auth.uid()) and (select private.can_write())) or (select private.is_admin()))
  with check ((submitted_by = (select auth.uid()) and (select private.can_write())) or (select private.is_admin()));
create policy "Admins remove projects" on public.projects
  for delete to authenticated using ((select private.is_admin()));

create policy "Ratings are public" on public.ratings
  for select to anon, authenticated using (true);
create policy "Members add their own ratings" on public.ratings
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_write()));
create policy "Members change their own ratings" on public.ratings
  for update to authenticated
  using (user_id = (select auth.uid()) and (select private.can_write()))
  with check (user_id = (select auth.uid()) and (select private.can_write()));
create policy "Members remove their own ratings" on public.ratings
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Redirects are public" on public.slug_redirects
  for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Functions the website calls
-- ---------------------------------------------------------------------------

create function public.my_account()
returns table (id uuid, username text, role text, suspended boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.role, p.suspended
  from public.profiles p where p.id = (select auth.uid())
$$;

create function public.username_available(p_username text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(btrim(p_username)))
$$;

-- Adds, changes or (with a null score) removes the caller's rating. Runs with
-- the caller's own permissions, so every rule above still applies.
create function public.rate_project(p_project_id uuid, p_score int)
returns table (average_rating numeric, rating_count int)
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if p_score is null then
    delete from public.ratings r
      where r.project_id = p_project_id and r.user_id = (select auth.uid());
  else
    insert into public.ratings as r (project_id, score) values (p_project_id, p_score::smallint)
      on conflict (user_id, project_id) do update set score = excluded.score;
  end if;
  return query
    select p.average_rating, p.rating_count from public.projects p where p.id = p_project_id;
end
$$;

-- Checks a submission before its poster is processed and uploaded.
create function public.check_submission(
  p_title text, p_url text, p_release_date date, p_project_id uuid default null)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_write() then
    raise exception 'Your account is suspended, so you can''t submit or edit projects.'
      using errcode = 'P0001', detail = 'suspended';
  end if;
  perform private.check_duplicate(p_title, p_url, p_release_date, p_project_id);
  if p_project_id is null then
    perform private.check_submission_rate();
  end if;
end
$$;

-- Moves every rating from the duplicate to the project being kept, then removes
-- the duplicate. If someone rated both, their most recent rating is kept.
-- Returns the duplicate's poster path so the website can delete the files.
create function public.admin_merge_projects(p_keep uuid, p_duplicate uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_slug text;
  v_poster text;
begin
  perform private.require_admin();
  if p_keep = p_duplicate then
    raise exception 'Choose two different projects to merge.' using errcode = 'P0001';
  end if;
  perform 1 from public.projects where id in (p_keep, p_duplicate) order by id for update;
  select slug, poster_path into v_slug, v_poster from public.projects where id = p_duplicate;
  if v_slug is null or not exists (select 1 from public.projects where id = p_keep) then
    raise exception 'One of those projects no longer exists.' using errcode = 'P0001';
  end if;

  delete from public.ratings d using public.ratings k
    where d.project_id = p_duplicate and k.project_id = p_keep
      and d.user_id = k.user_id and k.updated_at >= d.updated_at;
  delete from public.ratings k using public.ratings d
    where k.project_id = p_keep and d.project_id = p_duplicate and d.user_id = k.user_id;
  update public.ratings set project_id = p_keep where project_id = p_duplicate;

  update public.slug_redirects set project_id = p_keep where project_id = p_duplicate;
  delete from public.projects where id = p_duplicate;
  insert into public.slug_redirects (slug, project_id) values (v_slug, p_keep);
  return v_poster;
end
$$;

create function public.admin_possible_duplicates()
returns table (a_id uuid, a_title text, a_slug text, b_id uuid, b_title text, b_slug text, similarity real)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select a.id, a.title, a.slug, b.id, b.title, b.slug,
      extensions.similarity(a.title_key, b.title_key)
    from public.projects a
    join public.projects b
      on (a.created_at, a.id) < (b.created_at, b.id)
      and a.title_key operator(extensions.%) b.title_key
    where extensions.similarity(a.title_key, b.title_key) >= 0.6
    order by 7 desc
    limit 20;
end
$$;

create function public.admin_list_users(p_search text default '', p_limit int default 50, p_offset int default 0)
returns table (id uuid, username text, email text, role text, suspended boolean,
  created_at timestamptz, project_count bigint, rating_count bigint, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := lower(btrim(coalesce(p_search, '')));
begin
  perform private.require_admin();
  return query
    select p.id, p.username, u.email::text, p.role, p.suspended, p.created_at,
      (select count(*) from public.projects x where x.submitted_by = p.id),
      (select count(*) from public.ratings r where r.user_id = p.id),
      count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
    where v_search = ''
      or strpos(lower(p.username), v_search) > 0
      or strpos(lower(u.email::text), v_search) > 0
    order by p.created_at desc, p.id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end
$$;

-- Admins can't change their own access, so there is always at least one left.
create function public.admin_update_user(p_user_id uuid, p_role text default null, p_suspended boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user_id = auth.uid() then
    raise exception 'You can''t change your own access.' using errcode = 'P0001';
  end if;
  update public.profiles
    set role = coalesce(p_role, role), suspended = coalesce(p_suspended, suspended)
    where id = p_user_id;
  if not found then
    raise exception 'That account no longer exists.' using errcode = 'P0001';
  end if;
end
$$;

-- Postgres lets everyone run new functions, so take that away and hand back
-- only what each role needs.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.can_write() to authenticated;

revoke execute on function
  public.my_account(), public.username_available(text), public.rate_project(uuid, int),
  public.check_submission(text, text, date, uuid), public.admin_merge_projects(uuid, uuid),
  public.admin_possible_duplicates(), public.admin_list_users(text, int, int),
  public.admin_update_user(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function
  public.my_account(), public.rate_project(uuid, int),
  public.check_submission(text, text, date, uuid), public.admin_merge_projects(uuid, uuid),
  public.admin_possible_duplicates(), public.admin_list_users(text, int, int),
  public.admin_update_user(uuid, text, boolean)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Poster storage
-- ---------------------------------------------------------------------------

-- Anyone can view posters. There are no upload policies on purpose: only the
-- website's server can add or remove files, after checking the image.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', true, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

commit;
