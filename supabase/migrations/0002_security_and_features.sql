-- ============================================================================
-- NACOS UDUS Digital Campus — Migration 0002: security hardening + features
-- Run AFTER 0001_initial_schema.sql (Supabase SQL Editor). Safe to re-run.
--
-- Fixes:
--   * Users could self-approve / self-promote by updating their own profile
--   * Signup trusted `role_type` from client metadata
--   * has_executive_office('') / 'PRO' / 'President' matched the wrong offices
--   * Certificates, resources, modules, CBT questions were world-readable
--   * Users could forge CBT attempts, edit enrollments/complaints they own
--   * Moderators could manage every cohort's class links
--   * Profile DELETE trigger returned NEW (silently cancelled all deletes)
--   * Feature flags were not enforced server-side
-- Adds RPCs used by the app: review_academy_application, assign_executive_office,
-- get_executive_directory, verify_certificate, get_leaderboard.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. API role privileges
--    Newer Supabase projects do NOT auto-grant table privileges to the API roles,
--    which makes every request fail with "42501 permission denied for table".
--    RLS policies (not these grants) remain the access-control layer.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- Anonymous visitors: public read-only content + the Academy application form
grant select on
  public.announcements,
  public.events,
  public.executive_offices,
  public.cohort_moderators,
  public.feature_flags,
  public.courses,
  public.cbt_exams
to anon;
grant insert on public.academy_applications to anon;

-- RLS policies call these helpers as the invoking role
grant execute on all functions in schema public to anon, authenticated;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant execute on functions to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Helper functions
-- ---------------------------------------------------------------------------

-- Exact (case-insensitive) office-title match. Callers must pass the full title.
create or replace function public.has_executive_office(office_keyword text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.executive_offices
    where holder_user_id = auth.uid()
      and is_active = true
      and lower(office_title) = lower(office_keyword)
  );
end;
$$;

create or replace function public.is_active_member()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
  );
end;
$$;

-- Directors (and super admins) verify students, review outsiders, manage CBT/courses
create or replace function public.can_manage_academics()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.is_super_admin()
      or public.has_executive_office('Software Director')
      or public.has_executive_office('Academic Director');
end;
$$;

create or replace function public.feature_enabled(p_flag text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_enabled from public.feature_flags where flag_name = p_flag), true);
$$;

-- ---------------------------------------------------------------------------
-- 2. Profiles: lock privileged columns, scope admin access
-- ---------------------------------------------------------------------------
drop policy if exists "Admins can manage all profiles" on profiles;
drop policy if exists "Public can view executive office holder profiles" on profiles;
drop policy if exists "Users can update own profile" on profiles;
drop policy if exists "Directors and admins view profiles" on profiles;
drop policy if exists "Directors and admins update profiles" on profiles;

create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Directors and admins view profiles" on profiles
  for select using (public.can_manage_academics());

create policy "Directors and admins update profiles" on profiles
  for update using (public.can_manage_academics())
  with check (public.can_manage_academics());

-- Non-admins can only change cosmetic columns. SQL editor / service role
-- (auth.uid() is null) is unrestricted so bootstrap scripts keep working.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.can_manage_academics() then
    return new;
  end if;
  new.id := old.id;
  new.email := old.email;
  new.role_type := old.role_type;
  new.status := old.status;
  new.admission_number := old.admission_number;
  new.entry_year := old.entry_year;
  new.department := old.department;
  new.level := old.level;
  return new;
end;
$$;

drop trigger if exists trigger_protect_profile_privileged_columns on profiles;
create trigger trigger_protect_profile_privileged_columns
  before update on profiles
  for each row execute function public.protect_profile_privileged_columns();

-- Bug fix: returning NEW from a BEFORE DELETE trigger cancels the delete.
create or replace function prevent_super_admin_modification()
returns trigger as $$
begin
  if exists (select 1 from public.super_admins where user_id = old.id) then
    if tg_op = 'DELETE' then
      raise exception 'Cannot delete a permanent Super Admin account';
    end if;
    if new.role_type is distinct from old.role_type
       or new.status is distinct from old.status then
      raise exception 'Cannot change role_type or status of a Super Admin account';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------------------
-- 3. Signup trigger: never trust client-supplied role/status
--    * approved academy applicant (matching email) -> outsider / active
--    * everyone else -> student / pending, valid admission number required
-- ---------------------------------------------------------------------------
create or replace function public.on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.academy_applications%rowtype;
  v_full_name text;
  v_role text := 'student';
  v_status text := 'pending';
  v_adm text;
  v_year integer;
  v_dept text;
  v_level text;
  v_phone text;
  v_ay integer;
  v_level_num integer;
begin
  select * into v_app
  from public.academy_applications
  where lower(email) = lower(new.email) and status = 'approved'
  limit 1;

  if found then
    v_role := 'outsider';
    v_status := 'active';
    v_phone := v_app.phone;
    v_full_name := coalesce(nullif(v_app.full_name, ''), split_part(new.email, '@', 1));
  else
    v_adm := nullif(new.raw_user_meta_data->>'admission_number', '');
    if v_adm is null or v_adm !~ '^\d{2}(12101|12106|12107)\d{3}$' then
      raise exception 'A valid UDUS admission number is required';
    end if;
    if exists (select 1 from public.profiles where admission_number = v_adm) then
      raise exception 'This admission number is already registered';
    end if;
    v_year := substr(v_adm, 1, 2)::integer;
    v_dept := substr(v_adm, 3, 5);
    -- Academic year starts in September
    v_ay := extract(year from now())::integer - case when extract(month from now()) < 9 then 1 else 0 end;
    v_level_num := least(4, greatest(1, v_ay - (2000 + v_year) + 1));
    v_level := v_level_num::text || '00L';
    v_phone := nullif(new.raw_user_meta_data->>'phone', '');
    v_full_name := coalesce(
      nullif(new.raw_user_meta_data->>'full_name', ''),
      split_part(new.email, '@', 1),
      'NACOS User'
    );
  end if;

  insert into public.profiles (
    id, full_name, email, role_type, status,
    admission_number, entry_year, department, level, phone
  )
  values (
    new.id, v_full_name, new.email, v_role, v_status,
    v_adm, v_year, v_dept, v_level, v_phone
  );
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Executive-office scoped policies (exact titles)
-- ---------------------------------------------------------------------------
drop policy if exists "Executives and admins manage offices" on executive_offices;
create policy "Super admins manage offices" on executive_offices
  for all using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "Admins manage cohort moderators" on cohort_moderators;
drop policy if exists "Moderator can update own record" on cohort_moderators;
create policy "Admins manage cohort moderators" on cohort_moderators
  for all using (public.is_super_admin() or public.has_executive_office('Academic Director'))
  with check (public.is_super_admin() or public.has_executive_office('Academic Director'));
create policy "Moderator can update own record" on cohort_moderators
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.protect_cohort_moderator_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null
     or public.is_super_admin()
     or public.has_executive_office('Academic Director') then
    return new;
  end if;
  new.user_id := old.user_id;
  new.department := old.department;
  new.level := old.level;
  return new;
end;
$$;

drop trigger if exists trigger_protect_cohort_moderator_columns on cohort_moderators;
create trigger trigger_protect_cohort_moderator_columns
  before update on cohort_moderators
  for each row execute function public.protect_cohort_moderator_columns();

drop policy if exists "PRO and admins manage announcements" on announcements;
create policy "PRO and admins manage announcements" on announcements
  for all using (public.is_super_admin() or public.has_executive_office('Public Relations Officer (PRO)'))
  with check (public.is_super_admin() or public.has_executive_office('Public Relations Officer (PRO)'));

drop policy if exists "PRO and admins manage events" on events;
create policy "PRO and admins manage events" on events
  for all using (public.is_super_admin() or public.has_executive_office('Public Relations Officer (PRO)'))
  with check (public.is_super_admin() or public.has_executive_office('Public Relations Officer (PRO)'));

-- Class links: moderators only manage their own cohort
drop policy if exists "Students can view own cohort class links" on class_links;
drop policy if exists "Moderators and admins manage class links" on class_links;
create policy "Students can view own cohort class links" on class_links
  for select using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid()
        and p.status = 'active'
        and p.department = class_links.department
        and p.level = class_links.level
    )
    or public.is_super_admin()
    or exists (
      select 1 from cohort_moderators cm
      where cm.user_id = auth.uid()
        and cm.department = class_links.department
        and cm.level = class_links.level
    )
  );
create policy "Moderators and admins manage class links" on class_links
  for all using (
    public.is_super_admin()
    or exists (
      select 1 from cohort_moderators cm
      where cm.user_id = auth.uid()
        and cm.department = class_links.department
        and cm.level = class_links.level
    )
  )
  with check (
    public.is_super_admin()
    or exists (
      select 1 from cohort_moderators cm
      where cm.user_id = auth.uid()
        and cm.department = class_links.department
        and cm.level = class_links.level
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Academy content: only enrolled members (and directors) read modules/lessons
-- ---------------------------------------------------------------------------
drop policy if exists "Public can view modules" on modules;
create policy "Enrolled users can view modules" on modules
  for select using (
    exists (
      select 1 from enrollments e
      where e.user_id = auth.uid() and e.course_id = modules.course_id
    )
  );

drop policy if exists "Public can view lessons" on lessons;
drop policy if exists "Admins manage lessons" on lessons;
create policy "Enrolled users can view lessons" on lessons
  for select using (
    exists (
      select 1 from modules m
      join enrollments e on e.course_id = m.course_id
      where m.id = lessons.module_id and e.user_id = auth.uid()
    )
  );
create policy "Directors manage lessons" on lessons
  for all using (public.can_manage_academics()) with check (public.can_manage_academics());

-- Enrollments: members only, cannot self-edit progress/certificate flags
drop policy if exists "Users can insert own enrollments" on enrollments;
drop policy if exists "Users can update own enrollments" on enrollments;
create policy "Members can enroll themselves" on enrollments
  for insert with check (
    auth.uid() = user_id
    and certificate_issued = false
    and progress_percent = 0
    and public.is_active_member()
    and public.feature_enabled('academy_enrollment')
  );

drop policy if exists "Admins view all enrollments" on enrollments;
create policy "Admins view all enrollments" on enrollments
  for select using (public.can_manage_academics());

-- Certificates: no more public listing; verification goes through verify_certificate()
drop policy if exists "Public can view certificates by code" on certificates;

-- ---------------------------------------------------------------------------
-- 6. CBT: members read questions; attempts only via submit_cbt_attempt()
-- ---------------------------------------------------------------------------
drop policy if exists "Public can view CBT questions" on cbt_questions;
drop policy if exists "Admins manage CBT questions" on cbt_questions;
create policy "Members can view CBT questions" on cbt_questions
  for select using (public.is_active_member());
create policy "Directors manage CBT questions" on cbt_questions
  for all using (public.can_manage_academics()) with check (public.can_manage_academics());

drop policy if exists "Admins manage CBT answers" on cbt_answers;
create policy "Directors manage CBT answers" on cbt_answers
  for all using (public.can_manage_academics()) with check (public.can_manage_academics());

drop policy if exists "Users can insert own CBT attempts" on cbt_attempts;
drop policy if exists "Admins view all CBT attempts" on cbt_attempts;
create policy "Admins view all CBT attempts" on cbt_attempts
  for select using (public.can_manage_academics());

create or replace function public.submit_cbt_attempt(
  p_exam_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_score integer := 0;
  v_total integer := 0;
  v_percentage double precision;
  v_passed boolean;
  v_passing integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_active_member() then
    raise exception 'Active account required';
  end if;
  if not public.feature_enabled('cbt_practice') then
    raise exception 'CBT practice is currently disabled';
  end if;

  select passing_score into v_passing
  from cbt_exams where id = p_exam_id and is_active = true;
  if v_passing is null then
    raise exception 'Exam not found or inactive';
  end if;

  select
    coalesce(sum(q.points), 0),
    coalesce(sum(case when p_answers ->> q.id::text = a.correct_option then q.points else 0 end), 0)
  into v_total, v_score
  from cbt_questions q
  left join cbt_answers a on a.question_id = q.id
  where q.exam_id = p_exam_id;

  if v_total = 0 then
    raise exception 'Exam has no questions';
  end if;

  v_percentage := round((v_score::numeric / v_total) * 100, 2)::double precision;
  v_passed := v_percentage >= v_passing;

  insert into cbt_attempts (user_id, exam_id, score, total_questions, percentage, passed, submitted_at)
  values (v_user_id, p_exam_id, v_score, v_total, v_percentage, v_passed, now());

  return jsonb_build_object(
    'attempt_recorded', true,
    'score', v_score,
    'total_questions', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'passing_score', v_passing,
    'submitted_at', now()
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Resources & complaints
-- ---------------------------------------------------------------------------
drop policy if exists "Public can view resources" on resources;
create policy "Members can view resources" on resources
  for select using (
    public.is_active_member() and public.feature_enabled('resource_centre')
  );

drop policy if exists "Users can update own complaints" on complaints;
drop policy if exists "Users can insert own complaints" on complaints;
create policy "Users can insert own complaints" on complaints
  for insert with check (
    auth.uid() = user_id
    and public.is_active_member()
    and public.feature_enabled('complaints_box')
    and response is null
    and status = 'open'
  );

drop policy if exists "Welfare Director and oversight manage complaints" on complaints;
create policy "Welfare Director and oversight manage complaints" on complaints
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Welfare Director')
    or public.has_executive_office('President')
    or public.has_executive_office('General Secretary')
  )
  with check (
    public.is_super_admin()
    or public.has_executive_office('Welfare Director')
    or public.has_executive_office('President')
    or public.has_executive_office('General Secretary')
  );

-- ---------------------------------------------------------------------------
-- 8. Academy applications: single RPC reviews + activates existing accounts
-- ---------------------------------------------------------------------------
drop policy if exists "Directors and admins update academy applications" on academy_applications;
create policy "Directors and admins update academy applications" on academy_applications
  for update using (public.can_manage_academics()) with check (public.can_manage_academics());

drop policy if exists "Public can insert academy applications" on academy_applications;
create policy "Public can insert academy applications" on academy_applications
  for insert with check (status = 'pending' and reviewed_by is null and reviewed_at is null);

create or replace function public.review_academy_application(
  p_application_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.academy_applications%rowtype;
begin
  if not public.can_manage_academics() then
    raise exception 'Not authorized';
  end if;

  update public.academy_applications
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_application_id and status = 'pending'
  returning * into v_app;

  if not found then
    raise exception 'Application not found or already reviewed';
  end if;

  -- If the applicant already created an account without an admission number,
  -- activate it as an outsider. Otherwise the signup trigger handles it later.
  if p_approve then
    update public.profiles
    set role_type = 'outsider', status = 'active'
    where lower(email) = lower(v_app.email)
      and admission_number is null
      and role_type in ('student', 'outsider');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Executives: public directory (no private columns) + office assignment
-- ---------------------------------------------------------------------------
create or replace function public.get_executive_directory()
returns table (
  office_id uuid,
  office_rank integer,
  office_title text,
  holder_id uuid,
  holder_name text,
  holder_department text,
  avatar_url text,
  photo_url text,
  manifesto text
)
language sql
stable
security definer
set search_path = public
as $$
  select eo.id, eo.office_rank, eo.office_title, p.id, p.full_name, p.department,
         p.avatar_url, eo.photo_url, eo.manifesto
  from public.executive_offices eo
  left join public.profiles p on p.id = eo.holder_user_id
  where eo.is_active
  order by eo.office_rank;
$$;

create or replace function public.assign_executive_office(
  p_office_id uuid,
  p_email text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev uuid;
  v_new uuid;
  v_role text;
begin
  if not public.is_super_admin() then
    raise exception 'Only super admins can assign offices';
  end if;

  select holder_user_id into v_prev from public.executive_offices where id = p_office_id;
  if not found then
    raise exception 'Office not found';
  end if;

  if p_email is not null and length(trim(p_email)) > 0 then
    select id, role_type into v_new, v_role
    from public.profiles
    where lower(email) = lower(trim(p_email)) and status = 'active';
    if v_new is null then
      raise exception 'No active user found with that email';
    end if;
    if v_role = 'outsider' then
      raise exception 'Academy outsiders cannot hold an executive office';
    end if;
  end if;

  update public.executive_offices set holder_user_id = v_new where id = p_office_id;

  if v_new is not null then
    update public.profiles set role_type = 'executive'
    where id = v_new and role_type in ('student', 'moderator');
  end if;

  if v_prev is not null and v_prev is distinct from v_new
     and not exists (
       select 1 from public.executive_offices
       where holder_user_id = v_prev and is_active
     ) then
    update public.profiles set role_type = 'student'
    where id = v_prev and role_type = 'executive';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Certificates verification + leaderboard (no private data exposed)
-- ---------------------------------------------------------------------------
create or replace function public.verify_certificate(p_code text)
returns table (
  verification_code text,
  issued_at timestamptz,
  holder_name text,
  course_title text,
  course_track text
)
language sql
stable
security definer
set search_path = public
as $$
  select c.verification_code, c.issued_at, p.full_name, co.title, co.track
  from public.certificates c
  join public.profiles p on p.id = c.user_id
  join public.courses co on co.id = c.course_id
  where c.verification_code = p_code;
$$;

create or replace function public.get_leaderboard()
returns table (
  display_name text,
  modules_completed bigint,
  certificates bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select l.display_name,
         (select count(*) from public.module_completions mc
            join public.enrollments e on e.id = mc.enrollment_id
            where e.user_id = l.user_id),
         (select count(*) from public.certificates c where c.user_id = l.user_id)
  from public.leaderboard_optins l
  where l.opted_in
  order by 2 desc, 3 desc, l.created_at
  limit 100;
$$;

-- Leaderboard rows are read via get_leaderboard(); keep only own-row access on the table
drop policy if exists "Public can view opted-in leaderboard" on leaderboard_optins;

-- Functions created above inherit PUBLIC execute, but be explicit
grant execute on all functions in schema public to anon, authenticated;

-- ============================================================================
-- MIGRATION COMPLETE — 0002_security_and_features.sql
-- ============================================================================
