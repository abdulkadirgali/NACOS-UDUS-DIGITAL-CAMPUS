-- Apply after 0010. Existing events cannot recover an actor that was not recorded.
alter table public.security_events
  add column actor_id uuid references auth.users(id) on delete set null,
  add column actor_name text,
  add column subject_name text;

create or replace function public.audit_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_name text;
begin
  if v_actor is not null then
    select full_name into v_actor_name from public.profiles where id = v_actor;
  end if;

  insert into public.security_events (event_type, user_id, actor_id, actor_name, subject_name, details)
  values (
    case when tg_op = 'DELETE' then 'profile_deleted' else 'profile_updated' end,
    old.id,
    v_actor,
    v_actor_name,
    old.full_name,
    jsonb_build_object(
      'old_name', old.full_name,
      'new_name', case when tg_op = 'UPDATE' then new.full_name else null end,
      'old_role', old.role_type,
      'new_role', case when tg_op = 'UPDATE' then new.role_type else null end,
      'old_status', old.status,
      'new_status', case when tg_op = 'UPDATE' then new.status else null end,
      'old_department', old.department,
      'new_department', case when tg_op = 'UPDATE' then new.department else null end,
      'old_level', old.level,
      'new_level', case when tg_op = 'UPDATE' then new.level else null end
    )
  );
  return old;
end;
$$;
