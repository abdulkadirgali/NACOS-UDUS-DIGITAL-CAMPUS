-- ============================================================================
-- NACOS UDUS Digital Campus — Fix Auth Trigger
-- Run this in Supabase SQL Editor if new user signups fail with
-- "Database error creating new user".
--
-- This replaces the on_auth_user_created() trigger function with a safe version
-- that:
--   1. Uses security definer + set search_path = public (bypasses RLS on profiles)
--   2. Defaults full_name via coalesce(nullif(raw_user_meta_data->>'full_name',''),
--          split_part(email,'@',1), 'NACOS User')
--   3. Defaults role_type via coalesce(nullif(raw_user_meta_data->>'role_type',''),
--          'student')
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
-- FIX COMPLETE — supabase/fix_auth_trigger.sql
-- ============================================================================