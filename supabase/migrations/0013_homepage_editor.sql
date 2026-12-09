-- Apply after 0012. Editors can publish safe homepage blocks and delegate editing.
create table public.homepage_editors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now()
);
alter table public.homepage_editors enable row level security;

create or replace function public.can_edit_homepage()
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_super_admin() or (
    public.is_active_member() and exists (
      select 1 from public.homepage_editors where user_id = auth.uid()
    )
  );
$$;

create or replace function public.list_homepage_editors()
returns table (user_id uuid, full_name text, email text, status text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.can_edit_homepage() then raise exception 'Not authorized'; end if;
  return query
    select p.id, p.full_name, p.email, p.status
    from public.homepage_editors e join public.profiles p on p.id = e.user_id
    order by p.full_name, p.id;
end;
$$;

create or replace function public.assign_homepage_editor(p_email text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid;
  v_name text;
  v_actor_name text;
begin
  if not public.can_edit_homepage() then raise exception 'Not authorized'; end if;
  select id, full_name into v_user_id, v_name from public.profiles
  where lower(email) = lower(btrim(p_email)) and status = 'active';
  if not found then raise exception 'No active account found with that email'; end if;
  insert into public.homepage_editors (user_id, assigned_by) values (v_user_id, auth.uid())
  on conflict (user_id) do nothing;
  if not found then raise exception 'This person is already a homepage editor'; end if;
  select full_name into v_actor_name from public.profiles where id = auth.uid();
  insert into public.security_events (event_type, user_id, actor_id, actor_name, subject_name)
  values ('homepage_editor_assigned', v_user_id, auth.uid(), v_actor_name, v_name);
end;
$$;

create or replace function public.remove_homepage_editor(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_name text;
  v_actor_name text;
begin
  if not public.can_edit_homepage() then raise exception 'Not authorized'; end if;
  select full_name into v_name from public.profiles where id = p_user_id;
  select full_name into v_actor_name from public.profiles where id = auth.uid();
  delete from public.homepage_editors where user_id = p_user_id;
  if not found then raise exception 'Homepage editor not found'; end if;
  insert into public.security_events (event_type, user_id, actor_id, actor_name, subject_name)
  values ('homepage_editor_removed', p_user_id, auth.uid(), v_actor_name, v_name);
end;
$$;

create or replace function public.valid_homepage_blocks(p_blocks jsonb)
returns boolean
language plpgsql immutable set search_path = public
as $$
declare
  item jsonb;
  ids text[] := array[]::text[];
begin
  if p_blocks is null then return true; end if;
  if jsonb_typeof(p_blocks) <> 'array' or jsonb_array_length(p_blocks) > 20
     or octet_length(p_blocks::text) > 40000 then return false; end if;
  for item in select value from jsonb_array_elements(p_blocks) loop
    if jsonb_typeof(item) <> 'object'
       or coalesce(item->>'type', '') not in ('hero', 'links', 'link', 'text', 'announcements', 'executives')
       or jsonb_typeof(item->'visible') is distinct from 'boolean'
       or jsonb_typeof(item->'id') is distinct from 'string'
       or char_length(item->>'id') not between 1 and 80
       or (item->>'id') = any(ids)
       or jsonb_typeof(item->'title') is distinct from 'string'
       or char_length(item->>'title') > 200
       or jsonb_typeof(item->'kicker') is distinct from 'string'
       or char_length(item->>'kicker') > 100
       or jsonb_typeof(item->'text') is distinct from 'string'
       or char_length(item->>'text') > 3000
       or (item->>'type' = 'link' and (
         jsonb_typeof(item->'url') is distinct from 'string'
         or char_length(item->>'url') > 200
         or (item->>'url') !~ '^/([A-Za-z0-9_-]+/?)*$'
       ))
       or (item->>'type' = 'hero' and (
         jsonb_typeof(item->'primary_label') is distinct from 'string'
         or char_length(item->>'primary_label') > 100
         or jsonb_typeof(item->'primary_url') is distinct from 'string'
         or char_length(item->>'primary_url') > 200
         or (item->>'primary_url') !~ '^/([A-Za-z0-9_-]+/?)*$'
         or jsonb_typeof(item->'secondary_label') is distinct from 'string'
         or char_length(item->>'secondary_label') > 100
         or jsonb_typeof(item->'secondary_url') is distinct from 'string'
         or char_length(item->>'secondary_url') > 200
         or (item->>'secondary_url') !~ '^/([A-Za-z0-9_-]+/?)*$'
         or jsonb_typeof(item->'signin_label') is distinct from 'string'
         or char_length(item->>'signin_label') > 100
       ))
       or (item->>'type' in ('executives', 'announcements') and (
         jsonb_typeof(item->'link_label') is distinct from 'string'
         or char_length(item->>'link_label') > 100
       )) then return false; end if;
    ids := array_append(ids, item->>'id');
  end loop;
  return true;
end;
$$;

create table public.homepage_content (
  id integer primary key default 1 check (id = 1),
  blocks jsonb check (public.valid_homepage_blocks(blocks)),
  updated_at timestamptz not null default now()
);
insert into public.homepage_content (id, blocks) values (1, null);
alter table public.homepage_content enable row level security;
grant select on public.homepage_content to anon;
create policy "Public can view homepage" on public.homepage_content for select using (true);
create policy "Homepage editors can update homepage" on public.homepage_content
  for update using (public.can_edit_homepage()) with check (public.can_edit_homepage());

create or replace function public.audit_homepage_publication()
returns trigger language plpgsql security definer set search_path = public
as $$
declare v_actor_name text;
begin
  new.updated_at := now();
  select full_name into v_actor_name from public.profiles where id = auth.uid();
  insert into public.security_events (event_type, actor_id, actor_name)
  values ('homepage_published', auth.uid(), v_actor_name);
  return new;
end;
$$;
create trigger trigger_audit_homepage_publication before update on public.homepage_content
for each row execute function public.audit_homepage_publication();
