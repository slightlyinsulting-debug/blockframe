-- Opens Blockframe to everyone, with no accounts. Run this once, after the
-- first file. It changes rules only and doesn't remove any projects or ratings.
--
-- The first time someone submits or rates, Supabase quietly gives their browser
-- an anonymous visitor ID. All the existing rules use that ID: one rating per
-- project, and only editing what you submitted.
--
-- Clearing a browser's cookies gives it a new ID, so this file also adds limits
-- per internet connection ("network"), which are much harder to get around.

begin;

-- ---------------------------------------------------------------------------
-- Visitors and networks
-- ---------------------------------------------------------------------------

create table private.visitors (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- A fingerprint of the internet address, not the address itself.
  network text,
  created_at timestamptz not null default now()
);
create index visitors_network on private.visitors (network);

create table private.blocked_networks (
  network text primary key,
  blocked_until timestamptz not null
);

alter table private.visitors enable row level security;
alter table private.blocked_networks enable row level security;

-- Remembers which network the caller first came from. The address comes from
-- Supabase's own login record, so a visitor can't make one up.
create function private.note_visitor() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_ip inet;
begin
  if v_user is null or exists (select 1 from private.visitors where user_id = v_user) then
    return;
  end if;
  select s.ip into v_ip from auth.sessions s
    where s.user_id = v_user and s.ip is not null
    order by s.created_at limit 1;
  -- Homes usually get a whole block of IPv6 addresses, so treat it as one.
  if family(v_ip) = 6 then
    v_ip := network(set_masklen(v_ip, 64));
  end if;
  insert into private.visitors (user_id, network)
    values (v_user, md5('blockframe:' || v_ip::text))
    on conflict do nothing;
end
$$;

create function private.my_network() returns text
language sql stable security definer set search_path = '' as $$
  select network from private.visitors where user_id = (select auth.uid())
$$;

create or replace function private.can_write() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and not p.suspended
      and (p.role = 'admin' or not exists (
        select 1 from private.blocked_networks b
        join private.visitors v on v.network = b.network
        where v.user_id = p.id and b.blocked_until > now())))
$$;

-- Everyone on one network takes turns, so parallel requests can't beat a limit.
create or replace function private.lock_user() returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(
    coalesce(private.my_network(), auth.uid()::text), 0))
  where auth.uid() is not null
$$;

create function private.check_network_rate(p_action text, p_max int, p_window interval, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_network text := private.my_network();
begin
  if v_network is null or private.is_admin() then
    return;
  end if;
  if (select count(*) from private.rate_events e
      join private.visitors v on v.user_id = e.user_id
      where v.network = v_network and e.action = p_action
        and e.created_at > clock_timestamp() - p_window) >= p_max then
    raise exception '%', p_message using errcode = 'P0001', detail = 'rate_limited';
  end if;
end
$$;

-- Change the submission limits here.
create or replace function private.check_submission_rate() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_rate('submit', 5, interval '1 hour',
    'You can submit up to 5 projects an hour. Try again a little later.');
  perform private.check_network_rate('submit', 10, interval '1 hour',
    'A lot of projects have come from your internet connection. Try again in an hour.');
  perform private.check_network_rate('submit', 20, interval '1 day',
    'A lot of projects have come from your internet connection today. Try again tomorrow.');
end
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
    values (new.id, 'visitor_' || substr(replace(new.id::text, '-', ''), 1, 12));
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Project and rating rules
-- ---------------------------------------------------------------------------

create or replace function private.before_project_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.note_visitor();
  if auth.uid() is not null and not private.can_write() then
    raise exception 'You can''t submit or edit projects, because you''ve been blocked.'
      using errcode = 'P0001', detail = 'blocked';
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

create or replace function private.before_rating_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.note_visitor();
  if auth.uid() is not null and not private.can_write() then
    raise exception 'You can''t rate projects, because you''ve been blocked.'
      using errcode = 'P0001', detail = 'blocked';
  end if;
  perform private.lock_user();
  perform private.check_rate('rate', 60, interval '5 minutes',
    'That''s a lot of ratings at once. Try again in a few minutes.');

  -- Room for a household, but not for one person clearing cookies all day.
  if tg_op = 'INSERT' and not private.is_admin() and (
    select count(*) from public.ratings r
    join private.visitors v on v.user_id = r.user_id
    where r.project_id = new.project_id
      and v.network = private.my_network()
      and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Several people on your internet connection have rated this today. Try again tomorrow.'
      using errcode = 'P0001', detail = 'rate_limited';
  end if;

  perform private.record_action('rate');
  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

-- There are no public profiles any more, and nobody needs to see who rated what.
revoke select on public.profiles from anon, authenticated;
revoke select (id, username, created_at) on public.profiles from anon, authenticated;
drop policy "Profiles are public" on public.profiles;

revoke select on public.ratings from anon;
drop policy "Ratings are public" on public.ratings;
create policy "Visitors see their own ratings" on public.ratings
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Functions the website calls
-- ---------------------------------------------------------------------------

drop function public.username_available(text);

-- Removing admin rights and handing them out is no longer possible from the
-- website. The only way to add an administrator is SQL in the Supabase dashboard.
drop function public.admin_update_user(uuid, text, boolean);

-- No longer "stable", because the first check a visitor makes records their network.
create or replace function public.check_submission(
  p_title text, p_url text, p_release_date date, p_project_id uuid default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.note_visitor();
  if not private.can_write() then
    raise exception 'You can''t submit or edit projects, because you''ve been blocked.'
      using errcode = 'P0001', detail = 'blocked';
  end if;
  perform private.check_duplicate(p_title, p_url, p_release_date, p_project_id);
  if p_project_id is null then
    perform private.check_submission_rate();
  end if;
end
$$;

-- Blocks a visitor for good and their network for 30 days. Networks are shared
-- and change hands, so those blocks end by themselves.
create function public.admin_set_blocked(p_user_id uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_network text;
begin
  perform private.require_admin();
  if exists (select 1 from public.profiles where id = p_user_id and role = 'admin') then
    raise exception 'Administrators can''t be blocked.' using errcode = 'P0001';
  end if;
  update public.profiles set suspended = p_blocked where id = p_user_id;
  if not found then
    raise exception 'That visitor no longer exists.' using errcode = 'P0001';
  end if;
  select network into v_network from private.visitors where user_id = p_user_id;
  if v_network is null then
    return;
  end if;
  if p_blocked then
    insert into private.blocked_networks (network, blocked_until)
      values (v_network, now() + interval '30 days')
      on conflict (network) do update set blocked_until = excluded.blocked_until;
  else
    delete from private.blocked_networks where network = v_network;
  end if;
end
$$;

drop function public.admin_list_users(text, int, int);

-- Everyone who has submitted or rated something, most recent first.
create function public.admin_list_visitors(p_limit int default 50, p_offset int default 0)
returns table (id uuid, name text, blocked boolean, first_seen timestamptz,
  project_count bigint, rating_count bigint, same_network bigint, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select p.id, p.username, p.suspended, v.created_at,
      (select count(*) from public.projects x where x.submitted_by = p.id),
      (select count(*) from public.ratings r where r.user_id = p.id),
      (select count(*) from private.visitors o where o.network = v.network and o.user_id <> p.id),
      count(*) over ()
    from private.visitors v
    join public.profiles p on p.id = v.user_id
    where p.role <> 'admin'
    order by v.created_at desc, p.id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.can_write() to authenticated;
revoke execute on function
  public.check_submission(text, text, date, uuid), public.admin_set_blocked(uuid, boolean),
  public.admin_list_visitors(int, int)
  from public, anon, authenticated;
grant execute on function
  public.check_submission(text, text, date, uuid), public.admin_set_blocked(uuid, boolean),
  public.admin_list_visitors(int, int)
  to authenticated;

commit;
