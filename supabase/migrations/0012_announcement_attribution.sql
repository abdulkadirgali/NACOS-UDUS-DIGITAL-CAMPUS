-- Apply after 0011. Office holders may publish announcements; events retain their existing permissions.
alter table public.announcements
  add column posted_by_name text,
  add column posted_by_title text,
  add column on_behalf_of_office_id uuid,
  add column on_behalf_of_name text,
  add column on_behalf_of_title text;

alter table public.announcements add constraint announcement_content_limits
  check (char_length(btrim(title)) between 1 and 200
    and char_length(btrim(content)) between 1 and 10000) not valid;

create or replace function public.can_manage_announcements()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or (
    public.is_active_member() and exists (
      select 1 from public.executive_offices
      where holder_user_id = auth.uid() and is_active
    )
  );
$$;

-- Only these established assistant offices may act on behalf of their principal.
create or replace function public.announcement_principals()
returns table (office_id uuid, office_title text, holder_name text)
language sql stable security definer set search_path = public
as $$
  select principal.id, principal.office_title, p.full_name
  from public.executive_offices assistant
  join public.executive_offices principal on principal.is_active and (
    (assistant.office_title = 'Assistant General Secretary' and principal.office_title = 'General Secretary')
    or (assistant.office_title = 'Assistant Software Director' and principal.office_title = 'Software Director')
  )
  join public.profiles p on p.id = principal.holder_user_id and p.status = 'active'
  where assistant.holder_user_id = auth.uid()
    and assistant.is_active and public.is_active_member();
$$;

create or replace function public.set_announcement_attribution()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    -- Account deletion removes public attribution from shared announcements.
    if old.created_by is not null and new.created_by is null and public.is_super_admin() then
      new.posted_by_name := null;
      new.posted_by_title := null;
      new.on_behalf_of_office_id := null;
      new.on_behalf_of_name := null;
      new.on_behalf_of_title := null;
      return new;
    end if;
    new.created_by := old.created_by;
    new.posted_by_name := old.posted_by_name;
    new.posted_by_title := old.posted_by_title;
    new.on_behalf_of_office_id := old.on_behalf_of_office_id;
    new.on_behalf_of_name := old.on_behalf_of_name;
    new.on_behalf_of_title := old.on_behalf_of_title;
    return new;
  end if;

  if not public.can_manage_announcements() then
    raise exception 'Not authorized to publish announcements';
  end if;
  new.created_by := auth.uid();
  select full_name into new.posted_by_name from public.profiles where id = auth.uid();
  select office_title into new.posted_by_title from public.executive_offices
  where holder_user_id = auth.uid() and is_active order by office_rank limit 1;
  if new.posted_by_title is null and public.is_super_admin() then
    new.posted_by_title := 'Super Admin';
  end if;

  new.on_behalf_of_name := null;
  new.on_behalf_of_title := null;
  if new.on_behalf_of_office_id is not null then
    select holder_name, office_title into new.on_behalf_of_name, new.on_behalf_of_title
    from public.announcement_principals()
    where office_id = new.on_behalf_of_office_id;
    if not found then
      raise exception 'You may only post on behalf of your active principal';
    end if;
  end if;
  return new;
end;
$$;

create trigger trigger_announcement_attribution
before insert or update on public.announcements
for each row execute function public.set_announcement_attribution();

drop policy "PRO and admins manage announcements" on public.announcements;
create policy "Executives and admins manage announcements" on public.announcements
  for all using (public.can_manage_announcements())
  with check (public.can_manage_announcements());

create or replace function public.audit_announcement_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_actor_name text;
  v_target text;
begin
  if tg_op = 'UPDATE' and
    (old.title, old.content, old.is_pinned, old.expires_at)
      is not distinct from (new.title, new.content, new.is_pinned, new.expires_at) then
    return new;
  end if;
  select full_name into v_actor_name from public.profiles where id = auth.uid();
  v_target := case when tg_op = 'DELETE' then old.title else new.title end;
  insert into public.security_events (event_type, actor_id, actor_name, subject_name)
  values (
    case tg_op when 'INSERT' then 'announcement_published'
      when 'UPDATE' then 'announcement_updated' else 'announcement_deleted' end,
    auth.uid(), v_actor_name, v_target
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger trigger_audit_announcement_activity
after insert or update or delete on public.announcements
for each row execute function public.audit_announcement_activity();
