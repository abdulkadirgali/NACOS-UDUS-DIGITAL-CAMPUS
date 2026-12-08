-- Apply after 0005. The roster is private to academic administrators.
create table public.student_roster (
  admission_number text primary key check (admission_number ~ '^\d{2}(12101|12106|12107)\d{3}$'),
  full_name text not null check (
    char_length(btrim(full_name)) between 2 and 120
    and char_length(regexp_replace(full_name, '[^[:alnum:]]', '', 'g')) >= 2
  ),
  created_at timestamptz not null default now()
);

alter table public.student_roster enable row level security;
create policy "Academic administrators read the student roster" on public.student_roster
  for select to authenticated using (public.can_manage_academics());
create policy "Academic administrators add to the student roster" on public.student_roster
  for insert to authenticated with check (public.can_manage_academics());
create policy "Academic administrators remove from the student roster" on public.student_roster
  for delete to authenticated using (public.can_manage_academics());
revoke update on public.student_roster from authenticated;
grant select, insert, delete on public.student_roster to authenticated;

-- One edit for 5-7 characters, two for 8 or more; shorter names must match.
create or replace function public.student_names_match(p_actual text, p_expected text)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  a text;
  b text;
  max_edits integer;
  previous_row integer[];
  current_row integer[];
  i integer;
  j integer;
begin
  if char_length(coalesce(p_actual, '')) > 120 or char_length(coalesce(p_expected, '')) > 120 then
    return false;
  end if;
  a := regexp_replace(lower(coalesce(p_actual, '')), '[^[:alnum:]]', '', 'g');
  b := regexp_replace(lower(coalesce(p_expected, '')), '[^[:alnum:]]', '', 'g');
  if char_length(a) < 2 or char_length(b) < 2
     or char_length(a) > 120 or char_length(b) > 120 then
    return false;
  end if;
  max_edits := case when greatest(char_length(a), char_length(b)) < 5 then 0
                    when greatest(char_length(a), char_length(b)) < 8 then 1
                    else 2 end;
  if abs(char_length(a) - char_length(b)) > max_edits then
    return false;
  end if;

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
  return previous_row[char_length(b) + 1] <= max_edits;
end;
$$;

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
  v_year integer;
  v_dept text;
  v_level text;
  v_academic_year integer;
begin
  select * into v_app from public.academy_applications
  where lower(email) = lower(new.email) and status = 'approved'
  limit 1;
  if found then
    insert into public.profiles (id, full_name, email, role_type, status, phone)
    values (new.id, coalesce(nullif(v_app.full_name, ''), split_part(new.email, '@', 1)),
            new.email, 'outsider', 'active', v_app.phone);
    return new;
  end if;

  v_adm := nullif(new.raw_user_meta_data->>'admission_number', '');
  if v_adm is null or v_adm !~ '^\d{2}(12101|12106|12107)\d{3}$' then
    raise exception 'A valid UDUS admission number is required';
  end if;
  select * into v_roster from public.student_roster
  where admission_number = v_adm
  for key share;
  if not found or not public.student_names_match(new.raw_user_meta_data->>'full_name', v_roster.full_name) then
    raise exception 'Student details do not match the roster';
  end if;
  if exists (select 1 from public.profiles where admission_number = v_adm) then
    raise exception 'This admission number is already registered';
  end if;
  v_year := substr(v_adm, 1, 2)::integer;
  v_dept := substr(v_adm, 3, 5);
  v_academic_year := extract(year from now())::integer - case when extract(month from now()) < 9 then 1 else 0 end;
  v_level := least(4, greatest(1, v_academic_year - (2000 + v_year) + 1))::text || '00L';
  insert into public.profiles (
    id, full_name, email, role_type, status, admission_number, entry_year, department, level, phone
  ) values (
    new.id, v_roster.full_name, new.email, 'student', 'active',
    v_adm, v_year, v_dept, v_level, nullif(new.raw_user_meta_data->>'phone', '')
  );
  return new;
end;
$$;

create or replace function public.sync_student_roster()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set status = 'suspended'
    where admission_number = old.admission_number and status = 'active'
      and not exists (select 1 from public.super_admins s where s.user_id = profiles.id);
    return old;
  end if;
  update public.profiles set status = 'active', full_name = new.full_name
  where admission_number = new.admission_number and status = 'pending'
    and role_type = 'student' and public.student_names_match(full_name, new.full_name);
  return new;
end;
$$;

create trigger trigger_sync_student_roster
  after insert or update or delete on public.student_roster
  for each row execute function public.sync_student_roster();

-- Personal academic data remains unavailable to inactive accounts, even via direct API calls.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'enrollments', 'module_completions', 'modules', 'lessons', 'certificates',
    'leaderboard_optins', 'cbt_attempts', 'complaints'
  ] loop
    execute format(
      'create policy "Active accounts only" on public.%I as restrictive for all to authenticated using (public.is_active_member()) with check (public.is_active_member())',
      table_name
    );
  end loop;
end;
$$;

-- Delete the login and private records atomically. Shared content stays, without attribution.
create or replace function public.delete_user_account(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if not public.is_super_admin() then
    raise exception 'Only an active super admin can delete accounts';
  end if;
  if p_user_id is null or p_user_id = auth.uid()
     or exists (select 1 from public.super_admins where user_id = p_user_id) then
    raise exception 'This account cannot be deleted';
  end if;
  select email into v_email from public.profiles where id = p_user_id;
  if not found then
    raise exception 'Account not found';
  end if;
  if exists (
    select 1 from storage.objects o
    where to_jsonb(o)->>'owner' = p_user_id::text or to_jsonb(o)->>'owner_id' = p_user_id::text
  ) then
    raise exception 'This account owns storage files. Transfer or remove them before deleting the account';
  end if;

  update public.executive_offices set holder_user_id = null where holder_user_id = p_user_id;
  update public.announcements set created_by = null where created_by = p_user_id;
  update public.events set created_by = null where created_by = p_user_id;
  update public.feature_flags set updated_by = null where updated_by = p_user_id;
  update public.courses set created_by = null where created_by = p_user_id;
  update public.cbt_exams set created_by = null where created_by = p_user_id;
  update public.resources set created_by = null where created_by = p_user_id;
  update public.class_links set created_by = null where created_by = p_user_id;
  update public.complaints set responded_by = null where responded_by = p_user_id;
  update public.academy_applications set reviewed_by = null where reviewed_by = p_user_id;
  update public.cohort_delegates set created_by = null where created_by = p_user_id;
  update public.timetable_entries set created_by = null where created_by = p_user_id;
  delete from public.cohort_delegates where user_id = p_user_id;
  delete from public.cohort_moderators where user_id = p_user_id;
  delete from public.enrollments where user_id = p_user_id;
  delete from public.certificates where user_id = p_user_id;
  delete from public.leaderboard_optins where user_id = p_user_id;
  delete from public.cbt_attempts where user_id = p_user_id;
  delete from public.complaints where user_id = p_user_id;
  delete from public.academy_applications where lower(email) = lower(v_email);
  delete from public.profiles where id = p_user_id;
  update public.security_events set user_id = null where user_id = p_user_id;
  delete from auth.users where id = p_user_id;
end;
$$;

revoke all on function public.delete_user_account(uuid) from public, anon;
grant execute on function public.delete_user_account(uuid) to authenticated;
