-- Apply after 0004. Restrict staff privileges to active accounts and material
-- reads to the student's cohort, with explicit exceptions for authorized staff.

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.super_admins s
    join public.profiles p on p.id = s.user_id
    where s.user_id = auth.uid() and p.status = 'active'
  );
$$;

create or replace function public.has_executive_office(office_keyword text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.executive_offices o
    join public.profiles p on p.id = o.holder_user_id
    where o.holder_user_id = auth.uid()
      and p.status = 'active'
      and o.is_active
      and lower(o.office_title) = lower(office_keyword)
  );
$$;

create or replace function public.can_manage_cohort_team(p_department text, p_level text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin()
    or public.has_executive_office('Academic Director')
    or (
      public.is_active_member()
      and exists (
        select 1 from public.cohort_moderators
        where user_id = auth.uid() and department = p_department and level = p_level
      )
    );
$$;

drop policy if exists "Moderator can update own record" on public.cohort_moderators;
create policy "Moderator can update own record" on public.cohort_moderators
  for update using (auth.uid() = user_id and public.is_active_member())
  with check (auth.uid() = user_id and public.is_active_member());

drop policy if exists "Students can view own cohort class links" on public.class_links;
create policy "Students can view own cohort class links" on public.class_links
  for select using (
    public.is_super_admin()
    or (
      public.is_active_member()
      and (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid()
            and p.department = class_links.department
            and p.level = class_links.level
        )
        or exists (
          select 1 from public.cohort_moderators cm
          where cm.user_id = auth.uid()
            and cm.department = class_links.department
            and cm.level = class_links.level
        )
      )
    )
  );

drop policy if exists "Moderators and admins manage class links" on public.class_links;
create policy "Moderators and admins manage class links" on public.class_links
  for all using (
    public.is_super_admin()
    or (
      public.is_active_member()
      and exists (
        select 1 from public.cohort_moderators cm
        where cm.user_id = auth.uid()
          and cm.department = class_links.department
          and cm.level = class_links.level
      )
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.is_active_member()
      and exists (
        select 1 from public.cohort_moderators cm
        where cm.user_id = auth.uid()
          and cm.department = class_links.department
          and cm.level = class_links.level
      )
    )
  );

drop policy if exists "Members can view resources" on public.resources;
create policy "Members can view resources" on public.resources
  for select using (
    public.is_active_member()
    and public.feature_enabled('resource_centre')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.department = resources.department
        and (resources.level is null or p.level = resources.level)
    )
  );

drop policy if exists "Members read materials" on storage.objects;
create policy "Members read materials" on storage.objects
  for select to authenticated using (
    bucket_id = 'materials'
    and (
      public.can_manage_academics()
      or public.can_edit_cohort((storage.foldername(name))[1], (storage.foldername(name))[2])
      or exists (
        select 1 from public.resources r
        where r.file_path = storage.objects.name
          and r.department = (storage.foldername(storage.objects.name))[1]
          and (r.level is null or r.level = (storage.foldername(storage.objects.name))[2])
      )
    )
  );
