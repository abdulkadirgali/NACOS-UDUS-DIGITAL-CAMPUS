-- ============================================================================
-- NACOS UDUS Digital Campus — Initial Database Schema
-- Migration: 0001_initial_schema.sql
-- Description: Complete schema with RBAC, RLS, triggers, audit logging,
--              and secure CBT scoring RPC. Zero-cost-tier ready.
-- ============================================================================

-- Enable required extensions
create extension if not exists pgcrypto;

-- ============================================================================
-- CORE PROFILES TABLE (extends auth.users)
-- ============================================================================
create table profiles (
  id uuid references auth.users not null primary key,
  full_name text not null,
  email text not null unique,
  role_type text not null
    check (role_type in ('student', 'outsider', 'super_admin', 'executive', 'moderator'))
    default 'student',
  status text not null
    check (status in ('pending', 'active', 'suspended', 'rejected'))
    default 'pending',
  admission_number text unique,
  entry_year integer,
  department text
    check (department in ('12101', '12106', '12107')),
  level text
    check (level in ('100L', '200L', '300L', '400L')),
  phone text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- TIER 1 — SUPER ADMINS (3 Permanent Platform Maintainers)
-- ============================================================================
create table super_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null unique,
  full_name text not null,
  email text not null unique,
  builder_role text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- TIER 2 — EXECUTIVE OFFICES (16 Elected NACOS UDUS Offices)
-- ============================================================================
create table executive_offices (
  id uuid primary key default gen_random_uuid(),
  office_rank integer not null check (office_rank >= 1 and office_rank <= 16),
  office_title text not null,
  holder_user_id uuid references auth.users,
  photo_url text,
  manifesto text,
  term_start date,
  term_end date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (office_rank)
);

-- ============================================================================
-- TIER 3 — COHORT MODERATORS (Class Representatives)
-- ============================================================================
create table cohort_moderators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null unique,
  department text not null check (department in ('12101', '12106', '12107')),
  level text not null check (level in ('100L', '200L', '300L', '400L')),
  class_link_url text,
  class_link_platform text check (class_link_platform in ('whatsapp', 'telegram')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (department, level)
);

-- ============================================================================
-- ANNOUNCEMENTS & EVENTS (PRO Managed)
-- ============================================================================
create table announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  created_by uuid references auth.users,
  is_pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  start_date timestamptz not null,
  end_date timestamptz,
  location text,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- FEATURE FLAGS (Global Kill-Switches)
-- ============================================================================
create table feature_flags (
  id uuid primary key default gen_random_uuid(),
  flag_name text not null unique,
  is_enabled boolean not null default true,
  description text,
  updated_by uuid references auth.users,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- SECURITY EVENTS (Immutable Audit Log)
-- ============================================================================
create table security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  user_id uuid references auth.users,
  ip_address text,
  user_agent text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- NACOS ACADEMY (Hybrid Self-Paced)
-- ============================================================================
create table courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  track text not null,
  duration_weeks integer not null default 4,
  is_active boolean not null default true,
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references courses on delete cascade not null,
  week_number integer not null,
  title text not null,
  content_markdown text,
  youtube_url text,
  drive_link text,
  unlock_order integer not null,
  created_at timestamptz not null default now()
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid references modules on delete cascade not null,
  title text not null,
  content_markdown text,
  order_index integer not null,
  created_at timestamptz not null default now()
);

create table enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  course_id uuid references courses on delete cascade not null,
  enrolled_at timestamptz not null default now(),
  progress_percent integer not null default 0,
  certificate_issued boolean not null default false,
  unique (user_id, course_id)
);

create table module_completions (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid references enrollments on delete cascade not null,
  module_id uuid references modules on delete cascade not null,
  completed_at timestamptz not null default now(),
  quiz_score integer,
  unique (enrollment_id, module_id)
);

create table certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  course_id uuid references courses on delete cascade not null,
  verification_code text not null unique,
  issued_at timestamptz not null default now(),
  pdf_url text
);

create table leaderboard_optins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null unique,
  display_name text not null,
  opted_in boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- CBT PRACTICE EXAMS (Anti-Cheating Architecture)
-- ============================================================================
create table cbt_exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department text check (department in ('12101', '12106', '12107', 'GST')),
  level text check (level in ('100L', '200L', '300L', '400L')),
  duration_minutes integer not null,
  passing_score integer not null default 70,
  is_active boolean not null default true,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create table cbt_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references cbt_exams on delete cascade not null,
  question_text text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  points integer not null default 1,
  order_index integer not null,
  created_at timestamptz not null default now()
);

-- cbt_answers: CORRECT ANSWERS STORED SEPARATELY — RLS BLOCKS ALL SELECT FROM BROWSER
create table cbt_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references cbt_questions on delete cascade not null unique,
  correct_option text not null check (correct_option in ('A', 'B', 'C', 'D')),
  created_at timestamptz not null default now()
);

create table cbt_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  exam_id uuid references cbt_exams on delete cascade not null,
  score integer not null,
  total_questions integer not null,
  percentage double precision not null,
  passed boolean not null,
  started_at timestamptz not null default now(),
  submitted_at timestamptz not null default now()
);

-- ============================================================================
-- RESOURCE CENTRE (External Google Drive / YouTube Links)
-- ============================================================================
create table resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  url text not null,
  department text check (department in ('12101', '12106', '12107')),
  level text check (level in ('100L', '200L', '300L', '400L')),
  semester integer check (semester >= 1 and semester <= 8),
  course_code text not null,
  resource_type text check (resource_type in ('pdf', 'video', 'link', 'document')),
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- PRIVATE COMPLAINTS BOX
-- ============================================================================
create table complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  subject text not null,
  message text not null,
  status text not null
    check (status in ('open', 'in_progress', 'resolved', 'closed'))
    default 'open',
  response text,
  responded_by uuid references auth.users,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- CLASS LINKS (Cohort-Locked WhatsApp / Telegram Invites)
-- ============================================================================
create table class_links (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('12101', '12106', '12107')),
  level text not null check (level in ('100L', '200L', '300L', '400L')),
  platform text not null check (platform in ('whatsapp', 'telegram')),
  invite_url text not null,
  created_by uuid references auth.users,
  is_active boolean not null default true,
  unique (department, level, platform),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ACADEMY APPLICATIONS (External Learners / Outsiders)
-- ============================================================================
create table academy_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null unique,
  phone text not null,
  track_slug text not null,
  learning_goal text not null,
  status text not null
    check (status in ('pending', 'approved', 'rejected'))
    default 'pending',
  reviewed_by uuid references auth.users,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index idx_profiles_department_level on profiles(department, level);
create index idx_profiles_role_status on profiles(role_type, status);
create index idx_profiles_admission_number on profiles(admission_number);
create index idx_executive_offices_rank on executive_offices(office_rank);
create index idx_cohort_moderators_dept_level on cohort_moderators(department, level);
create index idx_enrollments_user_course on enrollments(user_id, course_id);
create index idx_module_completions_enrollment on module_completions(enrollment_id);
create index idx_cbt_attempts_user_exam on cbt_attempts(user_id, exam_id);
create index idx_resources_dept_level_semester on resources(department, level, semester, course_code);
create index idx_complaints_status on complaints(status);
create index idx_certificates_verification on certificates(verification_code);
create index idx_security_events_created on security_events(created_at);
create index idx_class_links_dept_level_platform on class_links(department, level, platform);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table profiles enable row level security;
alter table super_admins enable row level security;
alter table executive_offices enable row level security;
alter table cohort_moderators enable row level security;
alter table announcements enable row level security;
alter table events enable row level security;
alter table feature_flags enable row level security;
alter table security_events enable row level security;
alter table courses enable row level security;
alter table modules enable row level security;
alter table lessons enable row level security;
alter table enrollments enable row level security;
alter table module_completions enable row level security;
alter table certificates enable row level security;
alter table leaderboard_optins enable row level security;
alter table cbt_exams enable row level security;
alter table cbt_questions enable row level security;
alter table cbt_answers enable row level security;
alter table cbt_attempts enable row level security;
alter table resources enable row level security;
alter table complaints enable row level security;
alter table class_links enable row level security;
alter table academy_applications enable row level security;

-- ============================================================================
-- RLS HELPER FUNCTIONS (Security Definer — prevents infinite recursion 42P17)
-- ============================================================================
create or replace function public.is_super_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return exists (select 1 from public.super_admins where user_id = auth.uid());
end;
$$;

create or replace function public.has_executive_office(office_keyword text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.executive_offices
    where holder_user_id = auth.uid()
      and is_active = true
      and office_title ilike '%' || office_keyword || '%'
  );
end;
$$;

-- Profiles: users manage own; public can read active profiles for directory
create policy "Users can view own profile" on profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

create policy "Public can view executive office holder profiles" on profiles
  for select using (
    exists (
      select 1 from executive_offices eo
      where eo.holder_user_id = profiles.id
      and eo.is_active = true
    )
  );

create policy "Admins can manage all profiles" on profiles
  for all using (
    public.is_super_admin()
    or public.has_executive_office('')
  );
-- Super admins: only super admins can manage
create policy "Super admins manage super_admins" on super_admins
  for all using (public.is_super_admin());

-- Executive offices: public read; executives & admins write
create policy "Public can view executive offices" on executive_offices
  for select using (true);

create policy "Executives and admins manage offices" on executive_offices
  for all using (
    public.is_super_admin()
    or public.has_executive_office('')
  );

-- Cohort moderators: public read; moderator updates own; admins manage
create policy "Public can view cohort moderators" on cohort_moderators
  for select using (true);

create policy "Moderator can update own record" on cohort_moderators
  for update using (auth.uid() = user_id);

create policy "Admins manage cohort moderators" on cohort_moderators
  for all using (
    public.is_super_admin()
    or public.has_executive_office('')
  );
-- Announcements: public read; PRO & admins write
create policy "Public can view announcements" on announcements
  for select using (true);

create policy "PRO and admins manage announcements" on announcements
  for all using (
    public.is_super_admin()
    or public.has_executive_office('PRO')
  );

-- Events: public read; PRO & admins write
create policy "Public can view events" on events
  for select using (true);

create policy "PRO and admins manage events" on events
  for all using (
    public.is_super_admin()
    or public.has_executive_office('PRO')
  );

-- Feature flags: public read; super admins write
create policy "Public can view feature flags" on feature_flags
  for select using (true);

create policy "Super admins manage feature flags" on feature_flags
  for all using (public.is_super_admin());

-- Security events: super admins read only (immutable audit log)
create policy "Super admins view security events" on security_events
  for select using (public.is_super_admin());
-- Courses: public read active; admins manage
create policy "Public can view active courses" on courses
  for select using (is_active = true);

create policy "Admins manage courses" on courses
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

-- Modules: public read for active courses; admins manage
create policy "Public can view modules" on modules
  for select using (
    exists (select 1 from courses c where c.id = modules.course_id and c.is_active = true)
  );

create policy "Admins manage modules" on modules
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

-- Lessons: public read; admins manage
create policy "Public can view lessons" on lessons
  for select using (true);

create policy "Admins manage lessons" on lessons
  for all using (public.is_super_admin());
-- Enrollments: users manage own; admins read all
create policy "Users can view own enrollments" on enrollments
  for select using (auth.uid() = user_id);

create policy "Users can insert own enrollments" on enrollments
  for insert with check (auth.uid() = user_id);

create policy "Users can update own enrollments" on enrollments
  for update using (auth.uid() = user_id);

create policy "Admins view all enrollments" on enrollments
  for select using (public.is_super_admin());

-- Module completions: users manage own; admins read all
create policy "Users can view own module completions" on module_completions
  for select using (
    exists (select 1 from enrollments e
            where e.id = module_completions.enrollment_id
            and e.user_id = auth.uid())
  );

create policy "Users can insert own module completions" on module_completions
  for insert with check (
    exists (select 1 from enrollments e
            where e.id = module_completions.enrollment_id
            and e.user_id = auth.uid())
  );

create policy "Admins view all module completions" on module_completions
  for select using (public.is_super_admin());

-- Certificates: users view own; public can verify by code; admins manage
create policy "Users can view own certificates" on certificates
  for select using (auth.uid() = user_id);

create policy "Public can view certificates by code" on certificates
  for select using (true);

create policy "Admins manage certificates" on certificates
  for all using (public.is_super_admin());

-- Leaderboard opt-ins: users manage own; public read opted-in only
create policy "Users can view own leaderboard opt-in" on leaderboard_optins
  for select using (auth.uid() = user_id);

create policy "Users can manage own leaderboard opt-in" on leaderboard_optins
  for all using (auth.uid() = user_id);

create policy "Public can view opted-in leaderboard" on leaderboard_optins
  for select using (opted_in = true);
-- CBT exams: public read active; admins manage
create policy "Public can view active CBT exams" on cbt_exams
  for select using (is_active = true);

create policy "Admins manage CBT exams" on cbt_exams
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

-- CBT questions: public read (options only, no answers); admins manage
create policy "Public can view CBT questions" on cbt_questions
  for select using (true);

create policy "Admins manage CBT questions" on cbt_questions
  for all using (public.is_super_admin());

-- CBT answers: NO direct SELECT from browser — accessible only via secure RPC
create policy "Block all direct access to CBT answers" on cbt_answers
  for select using (false);

create policy "Admins manage CBT answers" on cbt_answers
  for all using (public.is_super_admin());

-- CBT attempts: users view/insert own; admins view all
create policy "Users can view own CBT attempts" on cbt_attempts
  for select using (auth.uid() = user_id);

create policy "Users can insert own CBT attempts" on cbt_attempts
  for insert with check (auth.uid() = user_id);

create policy "Admins view all CBT attempts" on cbt_attempts
  for select using (public.is_super_admin());
-- Resources: public read; admins manage
create policy "Public can view resources" on resources
  for select using (true);

create policy "Admins manage resources" on resources
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

-- Complaints: users manage own; Welfare Director / President / GS / Super Admins manage
create policy "Users can view own complaints" on complaints
  for select using (auth.uid() = user_id);

create policy "Users can insert own complaints" on complaints
  for insert with check (auth.uid() = user_id);

create policy "Users can update own complaints" on complaints
  for update using (auth.uid() = user_id);

create policy "Welfare Director and oversight manage complaints" on complaints
  for all using (
    public.is_super_admin()
    or public.has_executive_office('Welfare')
    or public.has_executive_office('President')
    or public.has_executive_office('General Secretary')
  );

-- Class links: cohort-locked read; moderators & admins manage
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
    or exists (select 1 from cohort_moderators where user_id = auth.uid())
  );

create policy "Moderators and admins manage class links" on class_links
  for all using (
    public.is_super_admin()
    or exists (select 1 from cohort_moderators where user_id = auth.uid())
  );

-- Academy applications: public INSERT; Super Admins & Directors SELECT/UPDATE
create policy "Public can insert academy applications" on academy_applications
  for insert with check (true);

create policy "Directors and admins view academy applications" on academy_applications
  for select using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

create policy "Directors and admins update academy applications" on academy_applications
  for update using (
    public.is_super_admin()
    or public.has_executive_office('Software Director')
    or public.has_executive_office('Academic Director')
  );

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Trigger: Prevent deletion, demotion, or suspension of Super Admin accounts (Tier 1 lock)
-- Super Admins can update their own full_name, avatar_url, phone, and bio
-- but cannot delete themselves or change their role_type/status
create or replace function prevent_super_admin_modification()
returns trigger as $$
begin
  if exists (select 1 from public.super_admins where user_id = old.id) then
    -- Block DELETE entirely
    if tg_op = 'DELETE' then
      raise exception 'Cannot delete a permanent Super Admin account';
    end if;
    -- Block role_type or status changes for super admins
    if new.role_type is distinct from old.role_type
       or new.status is distinct from old.status then
      raise exception 'Cannot change role_type or status of a Super Admin account';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trigger_protect_super_admin_profiles
  before update or delete on profiles
  for each row
  execute function prevent_super_admin_modification();

-- Trigger: Protect the super_admins table itself from any modification
create or replace function protect_super_admins_table()
returns trigger as $$
begin
  raise exception 'Super Admin accounts are immutable and cannot be modified or deleted';
end;
$$ language plpgsql;

create trigger trigger_protect_super_admins_table
  before update or delete on super_admins
  for each row
  execute function protect_super_admins_table();

-- Trigger: Auto-update updated_at timestamps on tables that have the column
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trigger_profiles_updated_at
  before update on profiles for each row execute function update_updated_at_column();

create trigger trigger_executive_offices_updated_at
  before update on executive_offices for each row execute function update_updated_at_column();

create trigger trigger_cohort_moderators_updated_at
  before update on cohort_moderators for each row execute function update_updated_at_column();

create trigger trigger_announcements_updated_at
  before update on announcements for each row execute function update_updated_at_column();

create trigger trigger_feature_flags_updated_at
  before update on feature_flags for each row execute function update_updated_at_column();

create trigger trigger_courses_updated_at
  before update on courses for each row execute function update_updated_at_column();

create trigger trigger_complaints_updated_at
  before update on complaints for each row execute function update_updated_at_column();

create trigger trigger_class_links_updated_at
  before update on class_links for each row execute function update_updated_at_column();
-- ============================================================================
-- SECURE RPC FUNCTION: submit_cbt_attempt
-- Calculates scores entirely server-side. Correct answers live in cbt_answers
-- which has RLS blocking all SELECT from the browser. This function runs with
-- security definer so it can read cbt_answers, but clients can never read them
-- directly. Anti-cheating: scores are computed here, never trusted from client.
-- ============================================================================
create or replace function submit_cbt_attempt(
  p_exam_id uuid,
  p_answers jsonb
)
returns jsonb as $$
declare
  v_user_id uuid := auth.uid();
  v_score integer := 0;
  v_total integer := 0;
  v_percentage double precision;
  v_passed boolean := false;
  v_question_id uuid;
  v_correct_option text;
  v_user_option text;
  v_exam_passing_score integer;
begin
  -- Require authenticated user
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Validate exam exists and is active
  select passing_score into v_exam_passing_score
  from cbt_exams
  where id = p_exam_id and is_active = true;

  if v_exam_passing_score is null then
    raise exception 'Exam not found or inactive';
  end if;

  -- Count total possible points
  select coalesce(sum(points), 0) into v_total
  from cbt_questions
  where exam_id = p_exam_id;

  -- Evaluate each answer against secure cbt_answers table (security definer bypasses RLS)
  for v_question_id in
    select id from cbt_questions where exam_id = p_exam_id
  loop
    v_user_option := p_answers->>v_question_id::text;

    select correct_option into v_correct_option
    from cbt_answers
    where question_id = v_question_id;

    if v_user_option is not null and v_user_option = v_correct_option then
      v_score := v_score + coalesce(
        (select points from cbt_questions where id = v_question_id), 1
      );
    end if;
  end loop;

  v_percentage := round((v_score::double precision / nullif(v_total, 0)) * 100, 2);
  v_passed := v_percentage >= v_exam_passing_score;

  -- Record the attempt (RLS allows insert for own user_id)
  insert into cbt_attempts (
    user_id, exam_id, score, total_questions, percentage, passed, submitted_at
  )
  values (
    v_user_id, p_exam_id, v_score, v_total, v_percentage, v_passed, now()
  );

  return jsonb_build_object(
    'attempt_recorded', true,
    'score', v_score,
    'total_questions', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'passing_score', v_exam_passing_score,
    'submitted_at', now()
  );
end;
$$ language plpgsql security definer;
-- ============================================================================
-- AUDIT TRIGGER: Log profile changes to security_events
-- ============================================================================
create or replace function audit_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into security_events (
    event_type, user_id, details
  )
  values (
    case
      when tg_op = 'UPDATE' then 'profile_updated'
      when tg_op = 'DELETE' then 'profile_deleted'
      else 'profile_created'
    end,
    old.id,
    jsonb_build_object(
      'old_role', old.role_type,
      'new_role', case when tg_op = 'UPDATE' then new.role_type else null end,
      'old_status', old.status,
      'new_status', case when tg_op = 'UPDATE' then new.status else null end,
      'changed_at', now()
    )
  );
  return old;
end;
$$;

create trigger trigger_audit_profile_changes
  after update or delete on profiles
  for each row
  execute function audit_profile_changes();

-- ============================================================================
-- AUTO-CREATE PROFILE ON AUTH SIGNUP
-- ============================================================================
create or replace function public.on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_role_type text;
begin
  v_full_name := coalesce(
    nullif(new.raw_user_meta_data->>'full_name', ''),
    split_part(new.email, '@', 1),
    'NACOS User'
  );
  v_role_type := coalesce(
    nullif(new.raw_user_meta_data->>'role_type', ''),
    'student'
  );

  insert into public.profiles (
    id,
    full_name,
    email,
    role_type,
    status,
    admission_number,
    entry_year,
    department,
    level,
    phone
  )
  values (
    new.id,
    v_full_name,
    new.email,
    v_role_type,
    'pending',
    new.raw_user_meta_data->>'admission_number',
    (new.raw_user_meta_data->>'entry_year')::integer,
    new.raw_user_meta_data->>'department',
    new.raw_user_meta_data->>'level',
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$;

create trigger trigger_on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.on_auth_user_created();

-- ============================================================================
-- MIGRATION COMPLETE — 0001_initial_schema.sql
-- ============================================================================