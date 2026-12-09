-- Apply after 0013. Executive portraits are public; only active super admins may manage them.
alter table public.executive_offices add column photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('executive-photos', 'executive-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Public read executive photos" on storage.objects
  for select using (bucket_id = 'executive-photos');
create policy "Super admins upload executive photos" on storage.objects
  for insert with check (
    bucket_id = 'executive-photos' and public.is_super_admin()
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  );
create policy "Super admins delete executive photos" on storage.objects
  for delete using (bucket_id = 'executive-photos' and public.is_super_admin());

create or replace function public.clear_replaced_executive_photo()
returns trigger language plpgsql set search_path = public
as $$
begin
  if new.holder_user_id is distinct from old.holder_user_id then
    new.photo_url := null;
    new.photo_path := null;
  end if;
  return new;
end;
$$;
create trigger trigger_clear_replaced_executive_photo
before update of holder_user_id on public.executive_offices
for each row execute function public.clear_replaced_executive_photo();

create or replace function public.audit_executive_office_changes()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_actor_name text;
  v_old_holder text;
  v_new_holder text;
begin
  if (old.holder_user_id, old.photo_url) is not distinct from (new.holder_user_id, new.photo_url) then
    return new;
  end if;
  select full_name into v_actor_name from public.profiles where id = auth.uid();
  select full_name into v_old_holder from public.profiles where id = old.holder_user_id;
  select full_name into v_new_holder from public.profiles where id = new.holder_user_id;
  insert into public.security_events (event_type, actor_id, actor_name, subject_name, details)
  values (
    case when old.holder_user_id is distinct from new.holder_user_id
      then 'executive_assignment_changed' else 'executive_photo_changed' end,
    auth.uid(), v_actor_name, new.office_title,
    jsonb_build_object('old_holder', v_old_holder, 'new_holder', v_new_holder)
  );
  return new;
end;
$$;
create trigger trigger_audit_executive_office_changes
after update on public.executive_offices
for each row execute function public.audit_executive_office_changes();
