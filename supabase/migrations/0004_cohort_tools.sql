-- ============================================================================
-- NACOS UDUS Digital Campus — Migration 0004: cohort timetable, materials,
-- cohort delegates, and safer admin profile editing.
-- Run AFTER 0003_staff_tools.sql (Supabase SQL Editor). Safe to re-run.
--
-- Adds:
--   * cohort_delegates      — people a class rep / admin assigns to help a cohort
--   * can_edit_cohort()     — super admin OR the cohort's class rep OR a delegate
--   * timetable_entries     — one shared timetable per cohort (editors only)
--   * resources.file_path   — uploaded materials (private `materials` bucket, 10 MB)
--   * assign/remove/list cohort delegate RPCs
--   * stricter protect_profile_privileged_columns (admin user editing rules)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Cohort delegates
-- ---------------------------------------------------------------------------
create table if not exists public.cohort_delegates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  department text not null check (department in ('12101', '12106', '12107')),
  level text not null check (level in ('100L', '200L', '300L', '400L')),
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  unique (user_id, department, level)
);
create index if not exists idx_cohort_delegates_cohort on public.cohort_delegates(department, level);
alter table public.cohort_delegates enable row level security;

drop policy if exists "Users view own delegations" on public.cohort_delegates;
create policy "Users view own delegations" on public.cohort_delegates
  for select using (auth.uid() = user_id);
drop policy if exists "Super admins manage delegations" on public.cohort_delegates;
create policy "Super admins manage delegations" on public.cohort_delegates
  for all using (public.is_super_admin()) with check (public.is_super_admin());

grant select, insert, update, delete on public.cohort_delegates to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Permission helpers
-- ---------------------------------------------------------------------------
create or replace function public.can_edit_cohort(p_department text, p_level text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_department is null or p_level is null then
    return public.is_super_admin();
  end if;
  return public.is_super_admin()
    or (
      public.is_active_member()
      and (
        exists (
          select 1 from public.cohort_moderators
          where user_id = auth.uid() and department = p_department and level = p_level
        )
        or exists (
          select 1 from public.cohort_delegates
          where user_id = auth.uid() and department = p_department and level = p_level
        )
      )
    );
end;
$$;

create or replace function public.can_manage_cohort_team(p_department text, p_level text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.is_super_admin()
    or public.has_executive_office('Academic Director')
    or exists (
      select 1 from public.cohort_moderators
      where user_id = auth.uid() and department = p_department and level = p_level
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Cohort timetable
-- ---------------------------------------------------------------------------
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('12101', '12106', '12107')),
  level text not null check (level in ('100L', '200L', '300L', '400L')),
  day text not null check (day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')),
  time_slot text not null check (time_slot in ('8:00 AM', '10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM')),
  course_code text not null,
  venue text,
  lecturer text,
  created_by uuid references auth.users,
  updated_at timestamptz not null default now(),
  unique (department, level, day, time_slot)
);
create index if not exists idx_timetable_cohort on public.timetable_entries(department, level);
alter table public.timetable_entries enable row level security;

drop trigger if exists trigger_timetable_updated_at on public.timetable_entries;
create trigger trigger_timetable_updated_at
  before update on public.timetable_entries
  for each row execute function update_updated_at_column();

drop policy if exists "Cohort members read timetable" on public.timetable_entries;
create policy "Cohort members read timetable" on public.timetable_entries
  for select using (
    public.can_edit_cohort(department, level)
    or public.can_manage_academics()
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.status = 'active'
        and p.department = timetable_entries.department
        and p.level = timetable_entries.level
    )
  );

drop policy if exists "Cohort editors manage timetable" on public.timetable_entries;
create policy "Cohort editors manage timetable" on public.timetable_entries
  for all using (public.can_edit_cohort(department, level))
  with check (public.can_edit_cohort(department, level));

grant select, insert, update, delete on public.timetable_entries to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Materials (Resource Centre): link OR uploaded file
-- ---------------------------------------------------------------------------
alter table public.resources alter column url drop not null;
alter table public.resources add column if not exists file_path text;
alter table public.resources add column if not exists file_name text;

alter table public.resources drop constraint if exists resources_has_source;
alter table public.resources
  add constraint resources_has_source check (url is not null or file_path is not null);

alter table public.resources drop constraint if exists resources_resource_type_check;
alter table public.resources
  add constraint resources_resource_type_check
  check (resource_type in ('pdf', 'video', 'link', 'document', 'slides', 'image'));

drop policy if exists "Cohort editors manage cohort resources" on public.resources;
create policy "Cohort editors manage cohort resources" on public.resources
  for all using (public.can_edit_cohort(department, level))
  with check (public.can_edit_cohort(department, level));

-- Private bucket, 10 MB per file, documents and images only
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials', 'materials', false, 10485760,
  array[
    'application/pdf',
    'image/png', 'image/jpeg',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'application/zip'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Object path convention: {department}/{level}/{uuid}-{filename}
drop policy if exists "Members read materials" on storage.objects;
create policy "Members read materials" on storage.objects
  for select to authenticated
  using (bucket_id = 'materials' and public.is_active_member());

drop policy if exists "Cohort editors upload materials" on storage.objects;
create policy "Cohort editors upload materials" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'materials'
    and (
      public.can_manage_academics()
      or public.can_edit_cohort((storage.foldername(name))[1], (storage.foldername(name))[2])
    )
  );

drop policy if exists "Cohort editors delete materials" on storage.objects;
create policy "Cohort editors delete materials" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'materials'
    and (
      public.can_manage_academics()
      or public.can_edit_cohort((storage.foldername(name))[1], (storage.foldername(name))[2])
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Delegate RPCs
-- ---------------------------------------------------------------------------
create or replace function public.list_cohort_delegates(p_department text, p_level text)
returns table (
  user_id uuid,
  full_name text,
  email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.can_manage_cohort_team(p_department, p_level) then
    raise exception 'Not authorized';
  end if;
  return query
    select d.user_id, p.full_name, p.email
    from public.cohort_delegates d
    join public.profiles p on p.id = d.user_id
    where d.department = p_department and d.level = p_level
    order by p.full_name;
end;
$$;

create or replace function public.assign_cohort_delegate(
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
begin
  if not public.can_manage_cohort_team(p_department, p_level) then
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
  if v_role = 'outsider' then
    raise exception 'Academy outsiders cannot be cohort editors';
  end if;

  insert into public.cohort_delegates (user_id, department, level, created_by)
  values (v_uid, p_department, p_level, auth.uid())
  on conflict (user_id, department, level) do nothing;
end;
$$;

create or replace function public.remove_cohort_delegate(
  p_user_id uuid,
  p_department text,
  p_level text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_cohort_team(p_department, p_level) then
    raise exception 'Not authorized';
  end if;
  delete from public.cohort_delegates
  where user_id = p_user_id and department = p_department and level = p_level;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin editing of user profiles
--    * email is never editable here (it must stay in sync with auth.users)
--    * directors may only switch students <-> outsiders; super admins may set
--      any role except super_admin (that is controlled by the super_admins table)
--    * a Super Admin's profile can only be edited by its owner
--    * admission numbers must keep the UDUS format
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_super boolean;
begin
  if auth.uid() is null then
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

grant execute on all functions in schema public to anon, authenticated;

-- ============================================================================
-- MIGRATION COMPLETE — 0004_cohort_tools.sql
-- ============================================================================
