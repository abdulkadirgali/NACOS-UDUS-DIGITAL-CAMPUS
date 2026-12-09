-- Apply after 0006. Pending applications do not reserve admission numbers.
alter table public.profiles add column verification_status text generated always as (
  case status when 'active' then 'verified' when 'pending' then 'pending_verification' else status end
) stored;

create table public.student_verifications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  admission_number text not null check (admission_number ~ '^\d{2}(12101|12106|12107)\d{3}$'),
  submitted_name text not null,
  roster_name text,
  created_at timestamptz not null default now()
);
alter table public.student_verifications enable row level security;
revoke all on public.student_verifications from public, anon, authenticated;

-- This private transaction-scoped authorization is written only by trusted
-- review/roster functions and prevents direct profile updates bypassing review.
create table public.student_verification_authorizations (
  user_id uuid primary key references public.profiles(id) on delete cascade
);
alter table public.student_verification_authorizations enable row level security;
revoke all on public.student_verification_authorizations from public, anon, authenticated;

insert into public.student_verifications (user_id, admission_number, submitted_name, roster_name, created_at)
select p.id, p.admission_number, p.full_name, r.full_name, p.created_at
from public.profiles p
left join public.student_roster r on r.admission_number = p.admission_number
where p.role_type = 'student' and p.status in ('pending', 'rejected')
  and p.admission_number ~ '^\d{2}(12101|12106|12107)\d{3}$';

update public.profiles p set admission_number = null
where exists (select 1 from public.student_verifications v where v.user_id = p.id);

alter table public.student_roster
  add column claimed_by uuid references public.profiles(id) on delete set null;
revoke insert on public.student_roster from authenticated;
grant insert (admission_number, full_name) on public.student_roster to authenticated;
create unique index student_roster_claimed_by_key on public.student_roster(claimed_by);
update public.student_roster r set claimed_by = p.id
from public.profiles p
where p.admission_number = r.admission_number;

create or replace function public.student_names_match(p_actual text, p_expected text)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  a text;
  b text;
  previous_row integer[];
  current_row integer[];
  i integer;
  j integer;
begin
  if char_length(coalesce(p_actual, '')) > 120 or char_length(coalesce(p_expected, '')) > 120 then
    return false;
  end if;
  for a in
    select token from regexp_split_to_table(
      regexp_replace(lower(coalesce(p_actual, '')), '[^[:alnum:][:space:]]', '', 'g'), '\s+'
    ) token where char_length(token) >= 3
  loop
    for b in
      select token from regexp_split_to_table(
        regexp_replace(lower(coalesce(p_expected, '')), '[^[:alnum:][:space:]]', '', 'g'), '\s+'
      ) token where char_length(token) >= 3
    loop
      previous_row := array(select generate_series(0, char_length(b)));
      for i in 1..char_length(a) loop
        current_row := array[i];
        for j in 1..char_length(b) loop
          current_row := array_append(current_row, least(
            previous_row[j + 1] + 1,
            current_row[j] + 1,
            previous_row[j] + case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end
          ));
        end loop;
        previous_row := current_row;
      end loop;
      if previous_row[char_length(b) + 1] * 5 <= greatest(char_length(a), char_length(b)) then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end;
$$;

-- Preserve the existing profile-edit restrictions while allowing the scoped
-- review function to make its specific, transactionally authorized update.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_super boolean;
begin
  if auth.uid() is null or exists (
    select 1 from public.student_verification_authorizations where user_id = old.id
  ) then
    return new;
  end if;
  if exists (select 1 from public.super_admins where user_id = old.id)
     and auth.uid() <> old.id then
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
    if new.role_type = 'super_admin' then
      new.role_type := old.role_type;
    elsif not v_super
          and not (old.role_type in ('student', 'outsider') and new.role_type in ('student', 'outsider')) then
      new.role_type := old.role_type;
    end if;
  end if;
  if new.admission_number is distinct from old.admission_number
     and new.admission_number is not null
     and new.admission_number !~ '^\d{2}(12101|12106|12107)\d{3}$' then
    raise exception 'Invalid admission number format';
  end if;
  return new;
end;
$$;

create or replace function public.guard_student_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_requested text;
  v_roster_name text;
  v_authorized boolean;
begin
  select admission_number into v_requested from public.student_verifications where user_id = old.id;
  v_authorized := exists (select 1 from public.student_verification_authorizations where user_id = old.id);
  if auth.uid() is not null and old.role_type = 'student' and old.status <> 'active'
     and old.admission_number is null and v_requested is null and new.status = 'active' then
    raise exception 'This legacy account has no valid admission number; delete it and register again';
  end if;
  if v_requested is not null and old.admission_number is null then
    if new.status = 'active' and not v_authorized then
      raise exception 'Use the verification queue to approve this account';
    end if;
    if new.admission_number is not null and not v_authorized then
      raise exception 'Pending applications do not reserve admission numbers';
    end if;
    if new.status = 'suspended' then
      raise exception 'Reject an unverified application in the verification queue';
    end if;
    if v_authorized and not (
      (new.status = 'active' and new.admission_number = v_requested)
      or (new.status = 'rejected' and new.admission_number is null)
    ) then
      raise exception 'Invalid verification update';
    end if;
  end if;
  if v_requested is not null and old.admission_number is not null
     and (new.status = 'pending' or new.admission_number is null) then
    raise exception 'A claimed account cannot be moved back to pending';
  end if;
  if new.admission_number is not null and new.status = 'active' then
    select full_name into v_roster_name from public.student_roster
    where admission_number = new.admission_number;
    if found then
      if old.status = 'active' and old.admission_number = new.admission_number
         and new.full_name is distinct from old.full_name
         and new.full_name is distinct from v_roster_name then
        raise exception 'The name is managed by the student roster';
      end if;
      new.full_name := v_roster_name;
    end if;
  end if;
  return new;
end;
$$;
create trigger trigger_verify_student_profile
  before update on public.profiles
  for each row execute function public.guard_student_verification();

create or replace function public.sync_student_claim()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claimed uuid;
begin
  if tg_op = 'UPDATE' and old.admission_number is distinct from new.admission_number then
    update public.student_roster set claimed_by = null
    where admission_number = old.admission_number and claimed_by = old.id;
    if old.admission_number is not null and new.admission_number is not null then
      update public.student_verifications
      set admission_number = new.admission_number,
          roster_name = (select full_name from public.student_roster where admission_number = new.admission_number)
      where user_id = new.id;
    end if;
  end if;
  if new.admission_number is not null then
    select claimed_by into v_claimed from public.student_roster
    where admission_number = new.admission_number for update;
    if found then
      if v_claimed is not null and v_claimed <> new.id then
        raise exception 'This admission number is already claimed';
      end if;
      update public.student_roster set claimed_by = new.id
      where admission_number = new.admission_number and claimed_by is distinct from new.id;
    end if;
  end if;
  return new;
end;
$$;
create trigger trigger_sync_student_claim
  after insert or update of admission_number on public.profiles
  for each row execute function public.sync_student_claim();

create or replace function public.on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_app public.academy_applications%rowtype;
  v_roster public.student_roster%rowtype;
  v_adm text;
  v_name text;
  v_year integer;
  v_dept text;
  v_level text;
  v_academic_year integer;
  v_verified boolean;
begin
  select * into v_app from public.academy_applications
  where lower(email) = lower(new.email) and status = 'approved' limit 1;
  if found then
    insert into public.profiles (id, full_name, email, role_type, status, phone)
    values (new.id, coalesce(nullif(v_app.full_name, ''), split_part(new.email, '@', 1)),
            new.email, 'outsider', 'active', v_app.phone);
    return new;
  end if;
  v_adm := nullif(btrim(new.raw_user_meta_data->>'admission_number'), '');
  v_name := nullif(btrim(new.raw_user_meta_data->>'full_name'), '');
  if v_adm is null or v_adm !~ '^\d{2}(12101|12106|12107)\d{3}$' then
    raise exception 'A valid UDUS admission number is required';
  end if;
  if v_name is null or char_length(v_name) > 120
     or char_length(regexp_replace(v_name, '[^[:alnum:]]', '', 'g')) < 2 then
    raise exception 'A valid full name of at most 120 characters is required';
  end if;
  select * into v_roster from public.student_roster where admission_number = v_adm for update;
  v_verified := found and public.student_names_match(v_name, v_roster.full_name)
    and not exists (select 1 from public.profiles where admission_number = v_adm);
  v_year := substr(v_adm, 1, 2)::integer;
  v_dept := substr(v_adm, 3, 5);
  v_academic_year := extract(year from now())::integer - case when extract(month from now()) < 9 then 1 else 0 end;
  v_level := least(4, greatest(1, v_academic_year - (2000 + v_year) + 1))::text || '00L';
  insert into public.profiles (
    id, full_name, email, role_type, status, admission_number, entry_year, department, level, phone
  ) values (
    new.id, case when v_verified then v_roster.full_name else v_name end, new.email, 'student',
    case when v_verified then 'active' else 'pending' end,
    case when v_verified then v_adm else null end, v_year, v_dept, v_level,
    nullif(new.raw_user_meta_data->>'phone', '')
  );
  insert into public.student_verifications (user_id, admission_number, submitted_name, roster_name)
  values (new.id, v_adm, v_name, v_roster.full_name);
  return new;
end;
$$;

create or replace function public.can_review_student(p_department text, p_level text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.can_manage_academics() or (
    public.is_active_member() and exists (
      select 1 from public.cohort_moderators cm
      where cm.user_id = auth.uid() and cm.department = p_department and cm.level = p_level
    )
  );
$$;

create or replace function public.list_student_verifications()
returns table (
  id uuid, email text, status text, admission_number text, submitted_name text,
  roster_name text, roster_name_at_signup text, department text, level text, entry_year integer, created_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.can_manage_academics() and not (
    public.is_active_member() and exists (select 1 from public.cohort_moderators where user_id = auth.uid())
  ) then
    raise exception 'Not authorized to review students';
  end if;
  return query
  select p.id, p.email, p.status, v.admission_number, coalesce(v.submitted_name, p.full_name),
         r.full_name, v.roster_name, p.department, p.level, p.entry_year, p.created_at
  from public.profiles p
  left join public.student_verifications v on v.user_id = p.id
  left join public.student_roster r on r.admission_number = v.admission_number
  where p.role_type = 'student' and p.status in ('pending', 'rejected')
    and public.can_review_student(p.department, p.level)
  order by p.created_at;
end;
$$;

create or replace function public.review_student_verification(p_user_id uuid, p_approve boolean)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_application public.student_verifications%rowtype;
  v_roster public.student_roster%rowtype;
begin
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found or v_profile.role_type <> 'student' or v_profile.status not in ('pending', 'rejected') then
    raise exception 'Pending or rejected student not found';
  end if;
  if not public.can_review_student(v_profile.department, v_profile.level) then
    raise exception 'Not authorized to review this student';
  end if;
  if p_approve is null then raise exception 'Review decision is required'; end if;
  if not p_approve then
    insert into public.student_verification_authorizations (user_id) values (p_user_id);
    update public.profiles set status = 'rejected' where id = p_user_id;
    delete from public.student_verification_authorizations where user_id = p_user_id;
    return;
  end if;
  if not public.feature_enabled('student_verification') then
    raise exception 'Student verification is currently disabled';
  end if;
  select * into v_application from public.student_verifications where user_id = p_user_id;
  if not found then
    raise exception 'This legacy account has no valid admission number; a super admin must delete it so the student can register again';
  end if;
  select * into v_roster from public.student_roster
  where admission_number = v_application.admission_number for update;
  if exists (select 1 from public.profiles where admission_number = v_application.admission_number and id <> p_user_id) then
    raise exception 'This admission number is already claimed';
  end if;
  insert into public.student_verification_authorizations (user_id) values (p_user_id);
  update public.profiles
  set status = 'active', admission_number = v_application.admission_number,
      full_name = coalesce(v_roster.full_name, v_application.submitted_name)
  where id = p_user_id;
  delete from public.student_verification_authorizations where user_id = p_user_id;
end;
$$;
revoke all on function public.list_student_verifications(), public.review_student_verification(uuid, boolean)
  from public, anon;
grant execute on function public.list_student_verifications(), public.review_student_verification(uuid, boolean)
  to authenticated;

-- A newly added roster entry may automatically approve a single matching
-- pending application. Ambiguous competing applications stay in the queue.
create or replace function public.sync_student_roster()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_claimed uuid;
  v_match uuid;
  v_count integer;
begin
  if tg_op = 'DELETE' then
    update public.profiles set status = 'suspended'
    where admission_number = old.admission_number and status = 'active'
      and not exists (select 1 from public.super_admins s where s.user_id = profiles.id);
    return old;
  end if;
  update public.student_verifications set roster_name = new.full_name
  where admission_number = new.admission_number;
  select id into v_claimed from public.profiles where admission_number = new.admission_number;
  if found then
    update public.student_roster set claimed_by = v_claimed where admission_number = new.admission_number;
    update public.profiles set full_name = new.full_name
    where id = v_claimed and status = 'active';
    return new;
  end if;
  select count(*), min(v.user_id::text)::uuid into v_count, v_match
  from public.student_verifications v join public.profiles p on p.id = v.user_id
  where v.admission_number = new.admission_number and p.status = 'pending'
    and p.role_type = 'student' and public.student_names_match(v.submitted_name, new.full_name);
  if v_count = 1 then
    insert into public.student_verification_authorizations (user_id) values (v_match);
    update public.profiles set status = 'active', admission_number = new.admission_number, full_name = new.full_name
    where id = v_match and status = 'pending';
    delete from public.student_verification_authorizations where user_id = v_match;
  end if;
  return new;
end;
$$;
drop trigger trigger_sync_student_roster on public.student_roster;
create trigger trigger_sync_student_roster
  after insert or delete on public.student_roster
  for each row execute function public.sync_student_roster();

-- Reconcile pre-existing pending applications against roster entries that were
-- already present before this migration, without choosing between duplicates.
do $$
declare
  candidate record;
begin
  for candidate in
    select v.admission_number, min(v.user_id::text)::uuid as user_id, max(r.full_name) as full_name
    from public.student_verifications v
    join public.profiles p on p.id = v.user_id
    join public.student_roster r on r.admission_number = v.admission_number
    where p.status = 'pending' and p.role_type = 'student'
      and r.claimed_by is null and public.student_names_match(v.submitted_name, r.full_name)
    group by v.admission_number having count(*) = 1
  loop
    insert into public.student_verification_authorizations (user_id) values (candidate.user_id);
    update public.profiles set status = 'active', admission_number = candidate.admission_number,
      full_name = candidate.full_name where id = candidate.user_id and status = 'pending';
    delete from public.student_verification_authorizations where user_id = candidate.user_id;
  end loop;
end;
$$;

create or replace function public.can_use_pending_student_tools()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and (status = 'active' or (status = 'pending' and role_type = 'student'))
  );
$$;

drop policy "Members can view resources" on public.resources;
create policy "Members can view resources" on public.resources for select using (
  public.can_use_pending_student_tools() and public.feature_enabled('resource_centre')
  and exists (
    select 1 from public.profiles p where p.id = auth.uid()
      and p.department = resources.department and (resources.level is null or p.level = resources.level)
  )
);
drop policy "Members can view CBT questions" on public.cbt_questions;
create policy "Members can view CBT questions" on public.cbt_questions
  for select using (public.can_use_pending_student_tools());
drop policy "Active accounts only" on public.cbt_attempts;
create policy "Active or pending students" on public.cbt_attempts as restrictive
  for all to authenticated using (public.can_use_pending_student_tools())
  with check (public.can_use_pending_student_tools());
drop policy "Active accounts only" on public.complaints;
create policy "Active or pending students" on public.complaints as restrictive
  for all to authenticated using (public.can_use_pending_student_tools())
  with check (public.can_use_pending_student_tools());
drop policy "Users can insert own complaints" on public.complaints;
create policy "Users can insert own complaints" on public.complaints for insert with check (
  auth.uid() = user_id and public.can_use_pending_student_tools()
  and public.feature_enabled('complaints_box') and response is null and status = 'open'
);

create or replace function public.submit_cbt_attempt(p_exam_id uuid, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_score integer := 0;
  v_total integer := 0;
  v_percentage double precision;
  v_passed boolean;
  v_passing integer;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.can_use_pending_student_tools() then raise exception 'Active or pending student account required'; end if;
  if not public.feature_enabled('cbt_practice') then raise exception 'CBT practice is currently disabled'; end if;
  select passing_score into v_passing from public.cbt_exams where id = p_exam_id and is_active = true;
  if v_passing is null then raise exception 'Exam not found or inactive'; end if;
  select coalesce(sum(q.points), 0),
         coalesce(sum(case when p_answers ->> q.id::text = a.correct_option then q.points else 0 end), 0)
  into v_total, v_score from public.cbt_questions q
  left join public.cbt_answers a on a.question_id = q.id where q.exam_id = p_exam_id;
  if v_total = 0 then raise exception 'Exam has no questions'; end if;
  v_percentage := round((v_score::numeric / v_total) * 100, 2)::double precision;
  v_passed := v_percentage >= v_passing;
  insert into public.cbt_attempts (user_id, exam_id, score, total_questions, percentage, passed, submitted_at)
  values (v_user_id, p_exam_id, v_score, v_total, v_percentage, v_passed, now());
  return jsonb_build_object('attempt_recorded', true, 'score', v_score, 'total_questions', v_total,
    'percentage', v_percentage, 'passed', v_passed, 'passing_score', v_passing, 'submitted_at', now());
end;
$$;
