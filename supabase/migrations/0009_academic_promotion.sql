-- Apply after 0008. Graduation is separate from authentication status.
alter table public.profiles add column academic_status text not null default 'enrolled'
  check (academic_status in ('enrolled', 'graduated'));

create table public.academic_promotion_runs (
  academic_year integer primary key,
  performed_by uuid references auth.users(id) on delete set null,
  performed_at timestamptz not null default now(),
  promoted_count integer not null,
  graduated_count integer not null
);
alter table public.academic_promotion_runs enable row level security;
revoke all on public.academic_promotion_runs from public, anon, authenticated;

create table public.academic_promotion_authorizations (
  user_id uuid primary key references public.profiles(id) on delete cascade
);
alter table public.academic_promotion_authorizations enable row level security;
revoke all on public.academic_promotion_authorizations from public, anon, authenticated;

create or replace function public.protect_profile_privileged_columns()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_super boolean;
begin
  if auth.uid() is null or exists (
    select 1 from public.student_verification_authorizations where user_id = old.id
  ) or exists (
    select 1 from public.academic_promotion_authorizations where user_id = old.id
  ) then return new; end if;
  if exists (select 1 from public.super_admins where user_id = old.id) and auth.uid() <> old.id then
    raise exception 'Super Admin profiles can only be edited by their owner';
  end if;
  new.id := old.id;
  new.email := old.email;
  if not public.can_manage_academics() then
    new.role_type := old.role_type;
    new.status := old.status;
    new.admission_number := old.admission_number;
    new.entry_year := old.entry_year;
    new.department := old.department;
    new.level := old.level;
    return new;
  end if;
  v_super := public.is_super_admin();
  if new.role_type is distinct from old.role_type then
    if new.role_type = 'super_admin' then new.role_type := old.role_type;
    elsif not v_super and not (
      old.role_type in ('student', 'outsider') and new.role_type in ('student', 'outsider')
    ) then new.role_type := old.role_type;
    end if;
  end if;
  if new.admission_number is distinct from old.admission_number and new.admission_number is not null
     and new.admission_number !~ '^\d{2}(12101|12106|12107)\d{3}$' then
    raise exception 'Invalid admission number format';
  end if;
  return new;
end;
$$;

create or replace function public.protect_academic_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.academic_status is distinct from old.academic_status and auth.uid() is not null
     and not exists (select 1 from public.academic_promotion_authorizations where user_id = old.id) then
    raise exception 'Academic status can only be changed through annual promotion';
  end if;
  return new;
end;
$$;
create trigger trigger_protect_academic_status before update on public.profiles
  for each row execute function public.protect_academic_status();

create or replace function public.current_academic_year()
returns integer language sql stable set search_path = pg_catalog as $$
  select extract(year from now())::integer - case when extract(month from now()) < 9 then 1 else 0 end;
$$;

create or replace function public.is_academic_promotion_candidate(p public.profiles, y integer)
returns boolean language sql stable security definer set search_path = public as $$
  select p.role_type in ('student', 'moderator', 'executive')
    and p.status in ('active', 'pending', 'suspended') and p.academic_status = 'enrolled'
    and p.level in ('100L', '200L', '300L', '400L')
    and p.entry_year is not null and 2000 + p.entry_year < y
    and p.created_at < make_date(y, 9, 1)
    and not exists (select 1 from public.super_admins s where s.user_id = p.id);
$$;
revoke all on function public.is_academic_promotion_candidate(public.profiles, integer) from public, anon, authenticated;

create or replace function public.academic_promotion_revision(y integer)
returns text language sql stable security definer set search_path = public as $$
  select md5(
    coalesce((select string_agg(jsonb_build_array(p.id, p.full_name, p.admission_number, p.department, p.level, p.status)::text, ',' order by p.id)
              from public.profiles p where public.is_academic_promotion_candidate(p, y)), '')
    || '|' || coalesce((select string_agg(jsonb_build_array(cm.user_id, cm.department, cm.level)::text, ',' order by cm.user_id)
                       from public.cohort_moderators cm), '')
    || '|' || coalesce((select string_agg(jsonb_build_array(d.user_id, d.department, d.level)::text, ',' order by d.id)
                       from public.cohort_delegates d), '')
  );
$$;
revoke all on function public.academic_promotion_revision(integer) from public, anon, authenticated;

create or replace function public.preview_academic_promotion(p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  y integer := public.current_academic_year();
  result jsonb;
begin
  if not public.can_manage_academics() then raise exception 'Not authorized'; end if;
  if p_offset is null or p_offset < 0 or p_offset > 1000000 then raise exception 'Invalid preview offset'; end if;
  select jsonb_build_object(
    'academic_year', y,
    'revision', public.academic_promotion_revision(y),
    'already_run', exists (select 1 from public.academic_promotion_runs where academic_year = y),
    'to_200', count(*) filter (where p.level = '100L'),
    'to_300', count(*) filter (where p.level = '200L'),
    'to_400', count(*) filter (where p.level = '300L'),
    'graduating', count(*) filter (where p.level = '400L'),
    'representatives_to_clear', (select count(*) from public.cohort_moderators),
    'delegates_to_clear', (select count(*) from public.cohort_delegates),
    'candidates', coalesce((
      select jsonb_agg(to_jsonb(c)) from (
        select q.id, q.full_name, q.admission_number, q.department, q.level, q.status
        from public.profiles q where public.is_academic_promotion_candidate(q, y)
        order by q.department, q.level, q.admission_number nulls last, q.full_name, q.id
        limit 25 offset p_offset
      ) c
    ), '[]'::jsonb)
  ) into result
  from public.profiles p
  where public.is_academic_promotion_candidate(p, y);
  return result;
end;
$$;

create or replace function public.run_academic_promotion(p_academic_year integer, p_revision text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_preview jsonb;
  v_promoted integer;
  v_graduated integer;
begin
  if not public.can_manage_academics() then raise exception 'Not authorized'; end if;
  if p_academic_year is distinct from public.current_academic_year() then
    raise exception 'The academic year has changed; reload the preview';
  end if;
  lock table public.profiles, public.cohort_moderators, public.cohort_delegates in share row exclusive mode;
  v_preview := public.preview_academic_promotion(0);
  if (v_preview->>'already_run')::boolean then raise exception 'This academic year has already been promoted'; end if;
  if p_revision is distinct from v_preview->>'revision' then
    raise exception 'The promotion preview has changed; reload and review it again';
  end if;
  v_promoted := (v_preview->>'to_200')::integer + (v_preview->>'to_300')::integer + (v_preview->>'to_400')::integer;
  v_graduated := (v_preview->>'graduating')::integer;
  if v_promoted + v_graduated = 0 then raise exception 'No eligible students to promote'; end if;
  insert into public.academic_promotion_runs (academic_year, performed_by, promoted_count, graduated_count)
  values (p_academic_year, auth.uid(), v_promoted, v_graduated);

  insert into public.academic_promotion_authorizations(user_id)
  select id from public.profiles p
  where (
    public.is_academic_promotion_candidate(p, p_academic_year)
    or (p.role_type = 'moderator' and exists (select 1 from public.cohort_moderators cm where cm.user_id = p.id))
  ) and not exists (select 1 from public.super_admins s where s.user_id = p.id)
  on conflict do nothing;

  update public.profiles p
  set level = case p.level when '100L' then '200L' when '200L' then '300L'
                           when '300L' then '400L' else p.level end,
      academic_status = case when p.level = '400L' then 'graduated' else p.academic_status end
  where public.is_academic_promotion_candidate(p, p_academic_year)
    and exists (select 1 from public.academic_promotion_authorizations a where a.user_id = p.id);

  update public.profiles p set role_type = 'student'
  where p.role_type = 'moderator' and exists (select 1 from public.cohort_moderators cm where cm.user_id = p.id)
    and exists (select 1 from public.academic_promotion_authorizations a where a.user_id = p.id);
  delete from public.cohort_delegates;
  delete from public.cohort_moderators;
  delete from public.academic_promotion_authorizations;
  return jsonb_build_object('promoted', v_promoted, 'graduated', v_graduated);
end;
$$;
revoke all on function public.preview_academic_promotion(integer), public.run_academic_promotion(integer, text) from public, anon;
grant execute on function public.preview_academic_promotion(integer), public.run_academic_promotion(integer, text) to authenticated;
