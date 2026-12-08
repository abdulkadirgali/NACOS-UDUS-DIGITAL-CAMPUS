-- ============================================================================
-- NACOS UDUS Digital Campus — Migration 0003: staff tooling RPCs
-- Run AFTER 0002_security_and_features.sql (Supabase SQL Editor). Safe to re-run.
--
-- Adds:
--   * assign_cohort_moderator / remove_cohort_moderator / list_cohort_moderators
--     (Super Admins and the Academic Director manage class representatives)
--   * get_complaints_inbox (Welfare Director, President, General Secretary and
--     Super Admins see complaints together with the student's identity)
-- ============================================================================

create or replace function public.list_cohort_moderators()
returns table (
  user_id uuid,
  full_name text,
  email text,
  department text,
  level text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.is_super_admin() or public.has_executive_office('Academic Director')) then
    raise exception 'Not authorized';
  end if;
  return query
    select cm.user_id, p.full_name, p.email, cm.department, cm.level
    from public.cohort_moderators cm
    join public.profiles p on p.id = cm.user_id
    order by cm.department, cm.level;
end;
$$;

create or replace function public.assign_cohort_moderator(
  p_email text,
  p_department text,
  p_level text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_role text;
  v_prev uuid;
begin
  if not (public.is_super_admin() or public.has_executive_office('Academic Director')) then
    raise exception 'Not authorized';
  end if;
  if p_department not in ('12101', '12106', '12107') or p_level not in ('100L', '200L', '300L', '400L') then
    raise exception 'Invalid department or level';
  end if;

  select id, role_type into v_uid, v_role
  from public.profiles
  where lower(email) = lower(trim(p_email)) and status = 'active';
  if v_uid is null then
    raise exception 'No active user found with that email';
  end if;
  if v_role in ('outsider', 'super_admin') then
    raise exception 'This account cannot be a class representative';
  end if;

  select user_id into v_prev
  from public.cohort_moderators
  where department = p_department and level = p_level;

  -- One moderator per cohort, one cohort per moderator
  delete from public.cohort_moderators
  where (department = p_department and level = p_level) or user_id = v_uid;

  insert into public.cohort_moderators (user_id, department, level)
  values (v_uid, p_department, p_level);

  update public.profiles set role_type = 'moderator'
  where id = v_uid and role_type = 'student';

  if v_prev is not null and v_prev <> v_uid
     and not exists (select 1 from public.cohort_moderators where user_id = v_prev) then
    update public.profiles set role_type = 'student'
    where id = v_prev and role_type = 'moderator';
  end if;
end;
$$;

create or replace function public.remove_cohort_moderator(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_super_admin() or public.has_executive_office('Academic Director')) then
    raise exception 'Not authorized';
  end if;

  delete from public.cohort_moderators where user_id = p_user_id;

  update public.profiles set role_type = 'student'
  where id = p_user_id and role_type = 'moderator';
end;
$$;

create or replace function public.get_complaints_inbox()
returns table (
  id uuid,
  user_id uuid,
  subject text,
  message text,
  status text,
  response text,
  responded_at timestamptz,
  created_at timestamptz,
  student_name text,
  admission_number text,
  department text,
  level text
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.user_id, c.subject, c.message, c.status, c.response, c.responded_at,
         c.created_at, p.full_name, p.admission_number, p.department, p.level
  from public.complaints c
  left join public.profiles p on p.id = c.user_id
  where public.is_super_admin()
     or public.has_executive_office('Welfare Director')
     or public.has_executive_office('President')
     or public.has_executive_office('General Secretary')
  order by c.created_at desc;
$$;

grant execute on all functions in schema public to anon, authenticated;

-- ============================================================================
-- MIGRATION COMPLETE — 0003_staff_tools.sql
-- ============================================================================
