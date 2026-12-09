-- Apply after 0007. Notifications and complaint messages are private.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  path text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Users read own notifications" on public.notifications for select to authenticated
  using (user_id = auth.uid() and public.can_use_pending_student_tools());
create policy "Users mark own notifications read" on public.notifications for update to authenticated
  using (user_id = auth.uid() and public.can_use_pending_student_tools())
  with check (user_id = auth.uid() and public.can_use_pending_student_tools());

create or replace function public.can_handle_complaints()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_super_admin()
    or public.has_executive_office('Welfare Director')
    or public.has_executive_office('President')
    or public.has_executive_office('General Secretary');
$$;

create table public.complaint_messages (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  message text not null,
  created_at timestamptz not null default now()
);
create index complaint_messages_thread_idx on public.complaint_messages(complaint_id, created_at);
alter table public.complaint_messages enable row level security;
revoke all on public.complaint_messages from public, anon, authenticated;
grant select on public.complaint_messages to authenticated;
grant insert (complaint_id, author_id, message) on public.complaint_messages to authenticated;
create policy "Participants read complaint messages" on public.complaint_messages for select to authenticated
  using (
    public.can_use_pending_student_tools() and exists (
      select 1 from public.complaints c where c.id = complaint_id
        and (c.user_id = auth.uid() or public.can_handle_complaints())
    )
  );
create policy "Participants send complaint messages" on public.complaint_messages for insert to authenticated
  with check (
    author_id = auth.uid() and public.can_use_pending_student_tools()
    and public.feature_enabled('complaints_box') and exists (
      select 1 from public.complaints c where c.id = complaint_id and (
        (c.user_id = auth.uid() and c.status in ('open', 'in_progress'))
        or public.can_handle_complaints()
      )
    )
  );

insert into public.complaint_messages (complaint_id, author_id, message, created_at)
select id, user_id, message, created_at from public.complaints;
insert into public.complaint_messages (complaint_id, author_id, message, created_at)
select id, responded_by, response, coalesce(responded_at, updated_at)
from public.complaints where response is not null;
alter table public.complaint_messages add constraint complaint_messages_new_text_length
  check (char_length(btrim(message)) between 1 and 4000) not valid;

create or replace function public.notify_welfare_team()
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, path)
  select p.id, 'Complaint update', 'A student complaint needs attention.', '/admin/complaints'
  from public.profiles p
  where p.status = 'active' and (
    exists (select 1 from public.super_admins s where s.user_id = p.id)
    or exists (
      select 1 from public.executive_offices o where o.holder_user_id = p.id
        and o.is_active and lower(o.office_title) = 'welfare director'
    )
  );
$$;
revoke all on function public.notify_welfare_team() from public, anon, authenticated;

create or replace function public.on_complaint_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.complaint_messages (complaint_id, author_id, message, created_at)
  values (new.id, new.user_id, new.message, new.created_at);
  return new;
end;
$$;
create trigger trigger_complaint_initial_message after insert on public.complaints
  for each row execute function public.on_complaint_created();

create or replace function public.notify_complaint_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.complaints where id = new.complaint_id;
  if new.author_id = v_owner then
    perform public.notify_welfare_team();
  else
    insert into public.notifications (user_id, title, body, path)
    values (v_owner, 'Complaint reply', 'The welfare team replied to your complaint.', '/complaints');
  end if;
  return new;
end;
$$;
create trigger trigger_notify_complaint_message after insert on public.complaint_messages
  for each row execute function public.notify_complaint_message();

create or replace function public.record_legacy_complaint_response()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.response is distinct from old.response and new.response is not null then
    insert into public.complaint_messages (complaint_id, author_id, message, created_at)
    values (new.id, new.responded_by, new.response, coalesce(new.responded_at, now()));
  end if;
  return new;
end;
$$;
create trigger trigger_record_legacy_complaint_response after update of response on public.complaints
  for each row execute function public.record_legacy_complaint_response();

create or replace function public.notify_verification_decision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role_type = 'student' and old.status in ('pending', 'rejected') and new.status = 'active' then
    insert into public.notifications (user_id, title, body, path)
    values (new.id, 'Verification approved', 'Your student account has been approved.', '/profile');
  end if;
  return new;
end;
$$;
create trigger trigger_notify_verification after update of status on public.profiles
  for each row execute function public.notify_verification_decision();

create or replace function public.notify_new_material()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, title, body, path)
  select p.id, 'New material', 'A new material is available for your cohort.', '/resources'
  from public.profiles p
  where p.department = new.department and (new.level is null or p.level = new.level)
    and (p.status = 'active' or (p.status = 'pending' and p.role_type = 'student'))
    and p.role_type <> 'outsider';
  return new;
end;
$$;
create trigger trigger_notify_new_material after insert on public.resources
  for each row execute function public.notify_new_material();

create or replace function public.notify_timetable_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_department text := case when tg_op = 'DELETE' then old.department else new.department end;
  v_level text := case when tg_op = 'DELETE' then old.level else new.level end;
begin
  insert into public.notifications (user_id, title, body, path)
  select p.id, 'Timetable updated', 'Your cohort timetable has changed.', '/timetable'
  from public.profiles p where p.department = v_department and p.level = v_level
    and p.status = 'active' and p.role_type <> 'outsider';
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger trigger_notify_timetable_change after insert or update or delete on public.timetable_entries
  for each row execute function public.notify_timetable_change();
