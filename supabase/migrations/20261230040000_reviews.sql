-- Adds names and written reviews to ratings, and makes the plot description
-- optional. Run once. Existing projects and ratings are kept. Ratings made
-- before this have no name, so they are shown as "Anonymous".

begin;

-- ---------------------------------------------------------------------------
-- Plot description: optional, or 10 to 600 characters
-- ---------------------------------------------------------------------------

alter table public.projects drop constraint projects_description_check;
alter table public.projects add constraint projects_description_check
  check (description = '' or char_length(description) between 10 and 600);

-- ---------------------------------------------------------------------------
-- Names and reviews
-- ---------------------------------------------------------------------------

alter table public.ratings
  add column id uuid not null default gen_random_uuid() unique,
  add column name text not null default 'Anonymous'
    constraint ratings_name_check check (char_length(name) between 1 and 30),
  add column review text
    constraint ratings_review_check check (char_length(review) between 1 and 2000);
-- The default was only for old ratings. From now on a name has to be given.
alter table public.ratings alter column name drop default;

create index ratings_recent on public.ratings (updated_at desc, id);

grant insert (name, review) on public.ratings to authenticated;
grant update (name, review) on public.ratings to authenticated;

create or replace function private.before_rating_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.note_visitor();
  if auth.uid() is not null and not private.can_write() then
    raise exception 'You can''t rate projects, because you''ve been blocked.'
      using errcode = 'P0001', detail = 'blocked';
  end if;
  perform private.lock_user();

  new.name := btrim(regexp_replace(coalesce(new.name, ''), '[\s[:cntrl:]]+', ' ', 'g'));
  if new.name !~ '[[:alnum:]]' then
    raise exception 'Add your name.' using errcode = 'P0001', detail = 'name';
  end if;
  new.review := nullif(btrim(regexp_replace(
    replace(new.review, E'\r\n', E'\n'), '\n{3,}', E'\n\n', 'g'), E' \n\t'), '');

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

drop trigger before_rating_write on public.ratings;
create trigger before_rating_write
  before insert or update of score, name, review on public.ratings
  for each row execute function private.before_rating_write();

-- ---------------------------------------------------------------------------
-- Functions the website calls
-- ---------------------------------------------------------------------------

-- Adds or changes the caller's own rating, with their own permissions.
drop function public.rate_project(uuid, int);
create function public.rate_project(p_project_id uuid, p_score int, p_name text, p_review text default null)
returns void language sql volatile security invoker set search_path = '' as $$
  insert into public.ratings (project_id, score, name, review)
    values (p_project_id, p_score::smallint, p_name, p_review)
    on conflict (user_id, project_id) do update
      set score = excluded.score, name = excluded.name, review = excluded.review
$$;

-- The ratings on a project's page, written reviews first. Leaves out who the
-- visitor is, because the ratings table itself is private.
create function public.project_ratings(p_project_id uuid, p_limit int default 20, p_offset int default 0)
returns table (id uuid, name text, score smallint, review text, rated_at timestamptz,
  is_mine boolean, by_admin boolean, total bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.name, r.score, r.review, r.updated_at,
    coalesce(r.user_id = (select auth.uid()), false),
    p.role = 'admin',
    count(*) over ()
  from public.ratings r
  join public.profiles p on p.id = r.user_id
  where r.project_id = p_project_id
  order by (r.review is null), r.updated_at desc, r.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- The latest ratings across every project, for the admin dashboard.
create function public.admin_list_ratings(p_limit int default 50, p_offset int default 0)
returns table (id uuid, name text, score smallint, review text, rated_at timestamptz,
  by_admin boolean, project_title text, project_slug text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
    select r.id, r.name, r.score, r.review, r.updated_at, p.role = 'admin', j.title, j.slug, count(*) over ()
    from public.ratings r
    join public.profiles p on p.id = r.user_id
    join public.projects j on j.id = r.project_id
    order by r.updated_at desc, r.id
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end
$$;

create function public.admin_remove_rating(p_rating_id uuid, p_block boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  perform private.require_admin();
  delete from public.ratings where id = p_rating_id returning user_id into v_user;
  if v_user is null then
    raise exception 'That rating has already been removed.' using errcode = 'P0001';
  end if;
  if p_block then
    perform public.admin_set_blocked(v_user, true);
  end if;
end
$$;

revoke execute on function
  public.rate_project(uuid, int, text, text), public.project_ratings(uuid, int, int),
  public.admin_list_ratings(int, int), public.admin_remove_rating(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.project_ratings(uuid, int, int) to anon, authenticated;
grant execute on function
  public.rate_project(uuid, int, text, text),
  public.admin_list_ratings(int, int), public.admin_remove_rating(uuid, boolean)
  to authenticated;

commit;
