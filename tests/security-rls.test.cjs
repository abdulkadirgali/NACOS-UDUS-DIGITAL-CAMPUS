const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

const ids = {
  student: '00000000-0000-0000-0000-000000000001',
  otherLevel: '00000000-0000-0000-0000-000000000002',
  otherDept: '00000000-0000-0000-0000-000000000003',
  rep: '00000000-0000-0000-0000-000000000004',
  suspendedRep: '00000000-0000-0000-0000-000000000005',
  director: '00000000-0000-0000-0000-000000000006',
  suspendedDirector: '00000000-0000-0000-0000-000000000007',
  admin: '00000000-0000-0000-0000-000000000008',
  suspendedAdmin: '00000000-0000-0000-0000-000000000009',
  delegate: '00000000-0000-0000-0000-000000000010',
};

test('migrations restrict staff and material access at the database boundary', async () => {
  const db = new PGlite();
  try {
    // Supabase auth and storage API stand-ins; the real storage service still needs integration testing.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
      create schema storage;
      create table storage.buckets (
        id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid references auth.users, owner_id text
      );
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as $$
        select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1]
      $$;
      grant usage on schema auth, storage to authenticated, anon;
      grant execute on all functions in schema auth, storage to authenticated, anon;
      grant select, insert, update, delete on storage.objects to authenticated;
    `);
    for (const [name, id] of Object.entries(ids)) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${name}@example.test`]);
    }
    for (const file of [
      '0001_initial_schema.sql',
      '0002_security_and_features.sql',
      '0003_staff_tools.sql',
      '0004_cohort_tools.sql',
      '0005_staff_and_material_access.sql',
      '0006_student_roster.sql',
    ]) {
      const source = await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8');
      // PGlite lacks pgcrypto; PostgreSQL's built-in gen_random_uuid supplies the fixture.
      await db.exec(source.replace('create extension if not exists pgcrypto;', ''));
    }
    for (const [name, id] of Object.entries(ids)) {
      const status = name.startsWith('suspended') ? 'suspended' : 'active';
      const department = name === 'otherDept' ? '12106' : '12101';
      const level = ['otherLevel', 'suspendedRep'].includes(name) ? '200L' : '100L';
      await db.query(
        'insert into public.profiles (id, full_name, email, status, role_type, department, level) values ($1, $2, $3, $4, $5, $6, $7)',
        [id, name, `${name}@example.test`, status, 'student', department, level]
      );
    }
    await db.exec(`
      insert into public.super_admins (user_id, full_name, email, builder_role) values
        ('${ids.admin}', 'admin', 'admin@example.test', 'test'),
        ('${ids.suspendedAdmin}', 'suspended', 'suspendedAdmin@example.test', 'test');
      insert into public.executive_offices (office_rank, office_title, holder_user_id) values
        (1, 'Academic Director', '${ids.director}'),
        (2, 'Software Director', '${ids.suspendedDirector}');
      insert into public.cohort_moderators (user_id, department, level) values
        ('${ids.rep}', '12101', '100L'), ('${ids.suspendedRep}', '12101', '200L');
      insert into public.cohort_delegates (user_id, department, level) values
        ('${ids.delegate}', '12101', '100L');
      insert into public.class_links (department, level, platform, invite_url) values
        ('12101', '100L', 'whatsapp', 'https://example.test/one'),
        ('12101', '200L', 'whatsapp', 'https://example.test/two');
      insert into public.resources (title, course_code, department, level, file_path) values
        ('same', 'CSC', '12101', '100L', '12101/100L/same.pdf'),
        ('other-level', 'CSC', '12101', '200L', '12101/200L/other.pdf'),
        ('other-dept', 'CSC', '12106', '100L', '12106/100L/other.pdf'),
        ('all-levels', 'CSC', '12101', null, '12101/200L/shared.pdf'),
        ('mismatched-path', 'CSC', '12101', '100L', '12101/200L/mismatch.pdf');
      insert into storage.objects (bucket_id, name) values
        ('materials', '12101/100L/same.pdf'), ('materials', '12101/200L/other.pdf'),
        ('materials', '12106/100L/other.pdf'), ('materials', '12101/200L/shared.pdf'),
        ('materials', '12101/200L/mismatch.pdf'), ('materials', '12101/100L/orphan.pdf');
      set role authenticated;
    `);
    const asUser = (name) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [ids[name]]);
    const list = async (sql) => (await db.query(sql)).rows.map((row) => Object.values(row)[0]);
    const allowed = async (sql) => (await db.query(sql)).rows[0].allowed;

    await asUser('student');
    assert.deepEqual(await list('select title from public.resources order by title'), ['all-levels', 'mismatched-path', 'same']);
    assert.deepEqual(await list('select name from storage.objects order by name'), ['12101/100L/same.pdf', '12101/200L/shared.pdf']);
    await asUser('otherLevel');
    assert.deepEqual(await list('select name from storage.objects order by name'), ['12101/200L/other.pdf', '12101/200L/shared.pdf']);
    await asUser('otherDept');
    assert.deepEqual(await list('select name from storage.objects order by name'), ['12106/100L/other.pdf']);
    await asUser('rep');
    assert.equal(await allowed("select public.can_manage_cohort_team('12101','100L') as allowed"), true);
    assert.equal(await allowed("select public.can_edit_cohort('12101','200L') as allowed"), false);
    assert.deepEqual(await list('select name from storage.objects order by name'), ['12101/100L/orphan.pdf', '12101/100L/same.pdf', '12101/200L/shared.pdf']);
    await assert.rejects(db.query("insert into storage.objects (bucket_id, name) values ('materials', '12101/200L/forged.pdf')"), /row-level security/);
    await asUser('delegate');
    assert.equal(await allowed("select public.can_edit_cohort('12101','100L') as allowed"), true);
    await asUser('suspendedRep');
    assert.equal(await allowed("select public.can_manage_cohort_team('12101','200L') as allowed"), false);
    await assert.rejects(db.query("select public.list_cohort_delegates('12101', '200L')"), /Not authorized/);
    assert.deepEqual(await list('select invite_url from public.class_links'), []);
    assert.equal((await db.query("update public.cohort_moderators set class_link_url = 'https://example.test' returning id")).rows.length, 0);
    assert.equal((await db.query("update public.class_links set invite_url = 'https://example.test' returning id")).rows.length, 0);
    await asUser('suspendedDirector');
    assert.equal(await allowed('select public.can_manage_academics() as allowed'), false);
    assert.deepEqual(await list('select name from storage.objects'), []);
    await asUser('director');
    assert.equal(await allowed('select public.can_manage_academics() as allowed'), true);
    assert.equal((await db.query('select name from storage.objects')).rows.length, 6);
    await asUser('admin');
    assert.equal(await allowed('select public.is_super_admin() as allowed'), true);
    await asUser('suspendedAdmin');
    assert.equal(await allowed('select public.is_super_admin() as allowed'), false);
    assert.deepEqual(await list('select name from storage.objects'), []);
    await db.exec("reset role; insert into public.feature_flags (flag_name, is_enabled) values ('resource_centre', false); set role authenticated");
    await asUser('student');
    assert.deepEqual(await list('select title from public.resources'), []);
    assert.deepEqual(await list('select name from storage.objects'), []);

    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
    await db.query(
      "update public.profiles set full_name = 'Maryam Yusuf', admission_number = '2512101002', status = 'pending' where id = $1",
      [ids.otherLevel]
    );
    await db.exec('set role authenticated');
    await asUser('admin');
    await db.exec(`
      insert into public.student_roster (admission_number, full_name) values
        ('2512101001', 'Amina Usman Bello'), ('2512101002', 'Maryam Yusuff');
    `);
    const pending = (await db.query('select full_name, status from public.profiles where id = $1', [ids.otherLevel])).rows[0];
    assert.deepEqual(pending, { full_name: 'Maryam Yusuff', status: 'active' });
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
    const newId = '00000000-0000-0000-0000-000000000011';
    const signup = (id, number, name) => db.query(
      'insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)',
      [id, `${id}@example.test`, JSON.stringify({ admission_number: number, full_name: name })]
    );
    await signup(newId, '2512101001', 'Amina Usmaan Bello');
    const created = (await db.query('select full_name, status from public.profiles where id = $1', [newId])).rows[0];
    assert.deepEqual(created, { full_name: 'Amina Usman Bello', status: 'active' });
    await assert.rejects(signup('00000000-0000-0000-0000-000000000012', '2512101003', 'Amina Usman Bello'), /do not match/);
    await assert.rejects(signup('00000000-0000-0000-0000-000000000013', '2512101001', 'Different Person'), /do not match/);
    await assert.rejects(signup('00000000-0000-0000-0000-000000000014', '2512101001', 'Amina Usman Bello'), /already registered/);
    assert.equal(await allowed("select public.student_names_match('Amina Usman Bello', 'amina usman bello') as allowed"), true);
    assert.equal(await allowed("select public.student_names_match('Amina Usman Bello', 'Different Person') as allowed"), false);
    assert.equal(await allowed("select public.student_names_match('Abc', 'Abd') as allowed"), false);
    assert.equal(await allowed("select public.student_names_match('Abcdefg', 'Abcdefh') as allowed"), true);
    assert.equal(await allowed("select public.student_names_match('Abcdefgh', 'AbcdeXYZ') as allowed"), false);
    assert.equal(await allowed("select public.student_names_match(repeat(' ', 121), 'Abc') as allowed"), false);
    await db.exec(`
      insert into public.academy_applications (full_name, email, phone, track_slug, learning_goal, status)
      values ('Outside Learner', 'learner@example.test', '000', 'web', 'Learn', 'approved');
      insert into auth.users (id, email, raw_user_meta_data)
      values ('00000000-0000-0000-0000-000000000015', 'learner@example.test', '{}');
    `);
    assert.deepEqual(
      (await db.query("select role_type, status from public.profiles where email = 'learner@example.test'")).rows[0],
      { role_type: 'outsider', status: 'active' }
    );
    await db.exec(`
      insert into public.courses (id, title, track)
      values ('00000000-0000-0000-0000-000000000101', 'Test course', 'web');
      insert into public.enrollments (user_id, course_id)
      values ('${ids.otherLevel}', '00000000-0000-0000-0000-000000000101');
    `);

    await db.exec('set role authenticated');
    await asUser('student');
    assert.deepEqual(await list('select admission_number from public.student_roster'), []);
    await assert.rejects(db.query("insert into public.student_roster (admission_number, full_name) values ('2512101009', 'Other Student')"), /row-level security/);
    await assert.rejects(db.query('select public.delete_user_account($1)', [newId]), /Only an active super admin/);
    await asUser('director');
    await assert.rejects(db.query('select public.delete_user_account($1)', [newId]), /Only an active super admin/);
    await asUser('admin');
    await db.query("delete from public.student_roster where admission_number = '2512101002'");
    assert.equal((await db.query('select status from public.profiles where id = $1', [ids.otherLevel])).rows[0].status, 'suspended');
    await asUser('otherLevel');
    assert.deepEqual(await list('select id from public.enrollments'), []);
    await asUser('admin');
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
    await db.query("insert into public.announcements (title, content, created_by) values ('Shared', 'Content', $1)", [newId]);
    await db.query("insert into storage.objects (bucket_id, name, owner) values ('materials', '12101/100L/owned.pdf', $1)", [newId]);
    await db.exec('set role authenticated');
    await asUser('admin');
    await assert.rejects(db.query('select public.delete_user_account($1)', [newId]), /owns storage files/);
    assert.equal((await db.query('select id from public.profiles where id = $1', [newId])).rows.length, 1);
    await db.exec("reset role; delete from storage.objects where name = '12101/100L/owned.pdf'; set role authenticated");
    await asUser('admin');
    await db.query('select public.delete_user_account($1)', [newId]);
    assert.equal((await db.query('select id from public.profiles where id = $1', [newId])).rows.length, 0);
    assert.deepEqual(await list("select admission_number from public.student_roster where admission_number = '2512101001'"), ['2512101001']);
    assert.equal((await db.query("select created_by from public.announcements where title = 'Shared'")).rows[0].created_by, null);
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
    assert.equal((await db.query('select id from auth.users where id = $1', [newId])).rows.length, 0);
    await signup('00000000-0000-0000-0000-000000000016', '2512101001', 'Amina Usman Bello');
  } finally {
    await db.close();
  }
});
