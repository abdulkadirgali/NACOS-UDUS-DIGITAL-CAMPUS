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

async function createDatabase(lastMigration = '0006') {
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
    for (const file of [
      '0001_initial_schema.sql',
      '0002_security_and_features.sql',
      '0003_staff_tools.sql',
      '0004_cohort_tools.sql',
      '0005_staff_and_material_access.sql',
      '0006_student_roster.sql',
      ...(lastMigration === '0007' ? ['0007_student_verification.sql'] : []),
    ]) {
      const source = await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8');
      // PGlite lacks pgcrypto; PostgreSQL's built-in gen_random_uuid supplies the fixture.
      await db.exec(source.replace('create extension if not exists pgcrypto;', ''));
    }
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

test('migrations restrict staff and material access at the database boundary', async () => {
  const db = await createDatabase('0006');
  try {
    // Fixture users are created without invoking the signup trigger.
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const [name, id] of Object.entries(ids)) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${name}@example.test`]);
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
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

test('student verification, limited access and cohort review are enforced by the database', async () => {
  const db = await createDatabase('0007');
  const person = (n) => `10000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const signup = (n, number, name) => db.query(
    'insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)',
    [person(n), `student${n}@example.test`, JSON.stringify({ admission_number: number, full_name: name })]
  );
  const asUser = (id) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  try {
    await db.exec(`
      insert into public.student_roster (admission_number, full_name) values
        ('2512101001', 'ABDULKADIR GALI NAUZO'),
        ('2512101002', 'MARYAM YUSUF');
    `);
    await signup(1, '2512101001', 'Abdulqadir Gali Nauzo');
    await signup(2, '2512101002', 'Different Person');
    await signup(3, '2512101003', 'Unknown Student');
    await signup(4, '2512101001', 'Gali');
    await signup(5, '2512106001', 'Other Department');
    const profiles = await rows('select id, full_name, status, verification_status, admission_number, level from public.profiles order by id');
    assert.deepEqual(profiles[0], {
      id: person(1), full_name: 'ABDULKADIR GALI NAUZO', status: 'active',
      verification_status: 'verified', admission_number: '2512101001', level: profiles[0].level,
    });
    for (const profile of profiles.slice(1)) {
      assert.equal(profile.status, 'pending');
      assert.equal(profile.verification_status, 'pending_verification');
      assert.equal(profile.admission_number, null);
    }
    assert.equal((await rows("select claimed_by from public.student_roster where admission_number = '2512101001'"))[0].claimed_by, person(1));
    assert.deepEqual((await rows('select submitted_name, roster_name from public.student_verifications where user_id = $1', [person(2)]))[0],
      { submitted_name: 'Different Person', roster_name: 'MARYAM YUSUF' });

    for (const [actual, expected, match] of [
      ['Abdulqadir', 'Abdulkadir', true], ['  GALI,  ', 'Gali', true],
      ['abcde', 'abcdf', true], ['abcd', 'abce', false],
      ['Al Bo', 'Al Bo', false], ['Different Person', 'Maryam Yusuf', false],
    ]) {
      assert.equal((await rows('select public.student_names_match($1, $2) as match', [actual, expected]))[0].match, match);
    }
    await assert.rejects(signup(6, 'invalid', 'Someone'), /valid UDUS admission/);
    await assert.rejects(signup(6, '2512101004', '  !! '), /valid full name/);

    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const [n, name] of [[10, 'rep'], [11, 'other-rep'], [12, 'admin']]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [person(n), `${name}@example.test`]);
      await db.query(
        'insert into public.profiles (id, full_name, email, role_type, status, department, level) values ($1, $2, $3, $4, $5, $6, $7)',
        [person(n), name, `${name}@example.test`, 'student', 'active', n === 11 ? '12106' : '12101', profiles[0].level]
      );
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query('insert into public.cohort_moderators (user_id, department, level) values ($1, $2, $3), ($4, $5, $3)',
      [person(10), '12101', profiles[0].level, person(11), '12106']);
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'admin', 'admin@example.test', 'test')", [person(12)]);
    await db.query(`insert into public.resources (title, course_code, department, level, file_path) values
      ('own', 'CSC', '12101', $1, $2), ('other', 'CSC', '12106', $1, $3)`,
      [profiles[0].level, `12101/${profiles[0].level}/own.pdf`, `12106/${profiles[0].level}/other.pdf`]);
    await db.query("insert into storage.objects (bucket_id, name) values ('materials', $1), ('materials', $2)",
      [`12101/${profiles[0].level}/own.pdf`, `12106/${profiles[0].level}/other.pdf`]);
    await db.exec(`
      insert into public.cbt_exams (id, title, duration_minutes) values ('${person(20)}', 'Practice', 10);
      insert into public.cbt_questions (id, exam_id, question_text, option_a, option_b, option_c, option_d, order_index)
        values ('${person(21)}', '${person(20)}', 'Question', 'a', 'b', 'c', 'd', 1);
      insert into public.cbt_answers (question_id, correct_option) values ('${person(21)}', 'A');
      set role authenticated;
    `);

    await asUser(person(2));
    assert.deepEqual((await rows('select title from public.resources')).map((r) => r.title), ['own']);
    assert.deepEqual((await rows('select name from storage.objects')).map((r) => r.name), [`12101/${profiles[0].level}/own.pdf`]);
    assert.equal((await rows('select id from public.cbt_questions')).length, 1);
    assert.equal((await rows('select public.submit_cbt_attempt($1, $2::jsonb) as result', [person(20), JSON.stringify({ [person(21)]: 'A' })]))[0].result.percentage, 100);
    await db.query("insert into public.complaints (user_id, subject, message) values ($1, 'Help', 'Question')", [person(2)]);
    assert.equal((await rows('select id from public.complaints')).length, 1);
    await assert.rejects(db.query('select * from public.student_verifications'), /permission denied/);
    await assert.rejects(db.query('select * from public.list_student_verifications()'), /Not authorized/);

    await asUser(person(11));
    assert.deepEqual((await rows('select id from public.list_student_verifications()')).map((r) => r.id), [person(5)]);
    await assert.rejects(db.query('select public.review_student_verification($1, true)', [person(2)]), /Not authorized/);
    await asUser(person(10));
    const queue = await rows('select id, admission_number, submitted_name, roster_name from public.list_student_verifications()');
    assert.equal(queue.length, 3);
    assert.deepEqual(queue.find((r) => r.id === person(2)), {
      id: person(2), admission_number: '2512101002', submitted_name: 'Different Person', roster_name: 'MARYAM YUSUF',
    });
    await db.query('select public.review_student_verification($1, false)', [person(2)]);
    await asUser(person(2));
    assert.deepEqual(await rows('select title from public.resources'), []);
    assert.deepEqual(await rows('select id from public.complaints'), []);
    await assert.rejects(db.query('select public.submit_cbt_attempt($1, $2::jsonb)', [person(20), '{}']), /account required/);

    await asUser(person(12));
    await assert.rejects(db.query(
      "insert into public.student_roster (admission_number, full_name, claimed_by) values ('2512101009', 'Test Student', $1)",
      [person(12)]
    ), /permission denied/);
    await db.query("insert into public.student_roster (admission_number, full_name) values ('2512101009', 'Test Student')");
    await assert.rejects(db.query("update public.profiles set status = 'active' where id = $1", [person(2)]), /verification queue/);
    await assert.rejects(db.query("update public.profiles set status = 'suspended' where id = $1", [person(4)]), /Reject an unverified/);
    await assert.rejects(db.query("update public.profiles set admission_number = '2512101001' where id = $1", [person(4)]), /do not reserve/);
    await db.query('select public.review_student_verification($1, true)', [person(2)]);
    assert.deepEqual((await rows('select status, full_name, admission_number from public.profiles where id = $1', [person(2)]))[0],
      { status: 'active', full_name: 'MARYAM YUSUF', admission_number: '2512101002' });
    await assert.rejects(db.query('select public.review_student_verification($1, true)', [person(4)]), /already claimed/);
    await asUser(person(10));
    await db.query('select public.review_student_verification($1, true)', [person(3)]);
    await asUser(person(12));
    assert.deepEqual((await rows('select status, full_name, admission_number from public.profiles where id = $1', [person(3)]))[0],
      { status: 'active', full_name: 'Unknown Student', admission_number: '2512101003' });
    await asUser(person(2));
    await assert.rejects(db.query("update public.profiles set full_name = 'Changed Name' where id = $1", [person(2)]), /managed by the student roster/);
    await asUser(person(12));
    await db.query("update public.profiles set admission_number = '2512101009' where id = $1", [person(2)]);
    await db.query("update public.profiles set status = 'rejected' where id = $1", [person(2)]);
    await db.query('select public.review_student_verification($1, true)', [person(2)]);
    assert.deepEqual((await rows('select status, full_name, admission_number from public.profiles where id = $1', [person(2)]))[0],
      { status: 'active', full_name: 'Test Student', admission_number: '2512101009' });

    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)");
    await signup(9, '2512101005', 'Mariyam');
    await db.exec("insert into public.student_roster (admission_number, full_name) values ('2512101005', 'MARIYAM YUSUF')");
    assert.deepEqual((await rows('select status, full_name from public.profiles where id = $1', [person(9)]))[0],
      { status: 'active', full_name: 'MARIYAM YUSUF' });
    await signup(7, '2512101004', 'Zainab');
    await signup(8, '2512101004', 'Rose');
    await db.exec("insert into public.student_roster (admission_number, full_name) values ('2512101004', 'ZAINAB ROSE')");
    assert.deepEqual((await rows('select status from public.profiles where id in ($1, $2) order by id', [person(7), person(8)])).map((r) => r.status), ['pending', 'pending']);
    await db.exec('set role authenticated');
    await asUser(person(10));
    await db.query('select public.review_student_verification($1, true)', [person(7)]);
    await assert.rejects(db.query('select public.review_student_verification($1, true)', [person(8)]), /already claimed/);
    await asUser(person(12));
    await db.query("update public.profiles set status = 'suspended' where id = $1", [person(7)]);
    await assert.rejects(db.query('select public.review_student_verification($1, true)', [person(8)]), /already claimed/);
    await asUser(person(7));
    assert.deepEqual(await rows('select title from public.resources'), []);
    assert.deepEqual(await rows('select name from storage.objects'), []);
    await asUser(person(12));
    await db.query('select public.delete_user_account($1)', [person(7)]);
    assert.equal((await rows("select claimed_by from public.student_roster where admission_number = '2512101004'"))[0].claimed_by, null);
    await db.query('select public.review_student_verification($1, true)', [person(8)]);
  } finally {
    await db.close();
  }
});

test('migration reconciles existing pending students against an existing roster', async () => {
  const db = await createDatabase('0006');
  try {
    const id = '20000000-0000-0000-0000-000000000001';
    await db.exec(`
      insert into public.student_roster (admission_number, full_name)
        values ('2512101001', 'ABDULKADIR GALI NAUZO');
      alter table auth.users disable trigger trigger_on_auth_user_created;
      insert into auth.users (id, email) values ('${id}', 'legacy@example.test');
      alter table auth.users enable trigger trigger_on_auth_user_created;
      insert into public.profiles (id, email, full_name, role_type, status, admission_number, department, level)
        values ('${id}', 'legacy@example.test', 'Abdulqadir', 'student', 'pending', '2512101001', '12101', '100L');
    `);
    const source = await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', '0007_student_verification.sql'), 'utf8');
    await db.exec(source);
    assert.deepEqual((await db.query('select status, full_name, admission_number from public.profiles where id = $1', [id])).rows[0],
      { status: 'active', full_name: 'ABDULKADIR GALI NAUZO', admission_number: '2512101001' });
    assert.equal((await db.query("select claimed_by from public.student_roster where admission_number = '2512101001'")).rows[0].claimed_by, id);
  } finally {
    await db.close();
  }
});

test('complaint conversations and notifications remain private', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `30000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (uid) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  try {
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const [n, status, department] of [[1, 'pending', '12101'], [2, 'active', '12101'], [3, 'active', '12106'], [4, 'active', '12101']]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query(
        'insert into public.profiles (id, email, full_name, role_type, status, department, level) values ($1, $2, $3, $4, $5, $6, $7)',
        [id(n), `${n}@example.test`, `User ${n}`, 'student', status, department, '100L']
      );
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '4@example.test', 'test')", [id(4)]);
    await db.query("insert into public.complaints (id, user_id, subject, message, response, responded_by) values ($1, $2, 'Old', 'Initial', 'Previous response', $3)", [id(10), id(2), id(4)]);
    const source = await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', '0008_notifications_and_complaints.sql'), 'utf8');
    await db.exec(source);
    assert.deepEqual((await rows('select message from public.complaint_messages where complaint_id = $1 order by created_at', [id(10)])).map((r) => r.message), ['Initial', 'Previous response']);

    await db.exec('set role authenticated');
    await asUser(id(1));
    await db.query("insert into public.complaints (id, user_id, subject, message) values ($1, $2, 'Help', 'Original')", [id(11), id(1)]);
    await db.query("insert into public.complaint_messages (complaint_id, author_id, message) values ($1, $2, 'Follow-up')", [id(11), id(1)]);
    assert.deepEqual((await rows('select message from public.complaint_messages where complaint_id = $1 order by created_at', [id(11)])).map((r) => r.message), ['Original', 'Follow-up']);
    await assert.rejects(db.query("insert into public.complaint_messages (complaint_id, author_id, message) values ($1, $2, 'Forged')", [id(11), id(4)]), /row-level security/);
    await asUser(id(3));
    assert.deepEqual(await rows('select message from public.complaint_messages where complaint_id = $1', [id(11)]), []);
    await asUser(id(4));
    assert.ok((await rows("select id from public.notifications where title = 'Complaint update'")).length >= 1);
    await db.query("insert into public.complaint_messages (complaint_id, author_id, message) values ($1, $2, 'Staff reply')", [id(11), id(4)]);
    await db.query("update public.complaints set status = 'closed' where id = $1", [id(11)]);
    await db.query("insert into public.resources (title, course_code, department, level, url) values ('Notes', 'CSC', '12101', '100L', 'https://example.test')");
    await db.query("insert into public.timetable_entries (department, level, day, time_slot, course_code) values ('12101', '100L', 'Monday', '8:00 AM', 'CSC')");
    await asUser(id(1));
    assert.ok((await rows("select id from public.notifications where title = 'Complaint reply'")).length === 1);
    assert.ok((await rows("select id from public.notifications where title = 'New material'")).length === 1);
    assert.deepEqual(await rows("select id from public.notifications where title = 'Timetable updated'"), []);
    await assert.rejects(db.query("insert into public.complaint_messages (complaint_id, author_id, message) values ($1, $2, 'Closed reply')", [id(11), id(1)]), /row-level security/);
    await assert.rejects(db.query("insert into public.notifications (user_id, title, body, path) values ($1, 'Forged', 'Fake', '/')", [id(1)]), /permission denied/);
    await asUser(id(3));
    assert.deepEqual(await rows("select id from public.notifications where title = 'New material'"), []);
    await asUser(id(2));
    assert.equal((await rows("select id from public.notifications where title = 'Timetable updated'")).length, 1);
  } finally {
    await db.close();
  }
});

test('annual promotion is reviewed, scoped, one-time and clears cohort permissions', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `40000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (uid) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    const year = (await rows('select public.current_academic_year() as year'))[0].year;
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    const fixtures = [
      [1, 'active', '100L', 'moderator', year - 2001, `${year - 1}-08-01`],
      [2, 'pending', '200L', 'student', year - 2002, `${year - 1}-08-01`],
      [3, 'suspended', '300L', 'student', year - 2003, `${year - 1}-08-01`],
      [4, 'active', '400L', 'student', year - 2004, `${year - 1}-08-01`],
      [5, 'active', '100L', 'student', year - 2000, `${year - 1}-08-01`],
      [6, 'rejected', '200L', 'student', year - 2002, `${year - 1}-08-01`],
      [7, 'active', '200L', 'student', year - 2002, `${year}-10-01`],
      [8, 'active', '100L', 'student', null, `${year - 1}-08-01`],
      [9, 'active', '100L', 'executive', null, `${year - 1}-08-01`],
    ];
    for (const [n, status, level, role, entryYear, created] of fixtures) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query(
        'insert into public.profiles (id, email, full_name, role_type, status, department, level, entry_year, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [id(n), `${n}@example.test`, `User ${n}`, role, status, '12101', level, entryYear, created]
      );
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '8@example.test', 'test')", [id(8)]);
    await db.query("insert into public.executive_offices (office_rank, office_title, holder_user_id) values (1, 'Academic Director', $1)", [id(9)]);
    await db.query("insert into public.cohort_moderators (user_id, department, level) values ($1, '12101', '100L')", [id(1)]);
    await db.query("insert into public.cohort_delegates (user_id, department, level) values ($1, '12101', '100L')", [id(4)]);
    await db.exec('set role authenticated');
    await asUser(id(1));
    await assert.rejects(db.query('select public.preview_academic_promotion(0)'), /Not authorized/);
    await assert.rejects(db.query("update public.profiles set academic_status = 'graduated' where id = $1", [id(1)]), /only be changed/);
    await asUser(id(9));
    let preview = (await rows('select public.preview_academic_promotion(0) as value'))[0].value;
    assert.deepEqual([preview.to_200, preview.to_300, preview.to_400, preview.graduating], [1, 1, 1, 1]);
    assert.equal(preview.candidates.length, 4);
    await db.query("update public.profiles set full_name = 'Changed' where id = $1", [id(1)]);
    await assert.rejects(db.query('select public.run_academic_promotion($1, $2)', [year, preview.revision]), /preview has changed/);
    preview = (await rows('select public.preview_academic_promotion(0) as value'))[0].value;
    assert.deepEqual((await rows('select public.run_academic_promotion($1, $2) as value', [year, preview.revision]))[0].value, { promoted: 3, graduated: 1 });
    const after = await rows('select id, level, status, role_type, academic_status from public.profiles where id not in ($1, $2) order by id', [id(8), id(9)]);
    assert.deepEqual(after.slice(0, 4).map((p) => [p.level, p.status, p.academic_status]), [
      ['200L', 'active', 'enrolled'], ['300L', 'pending', 'enrolled'],
      ['400L', 'suspended', 'enrolled'], ['400L', 'active', 'graduated'],
    ]);
    assert.equal(after[0].role_type, 'student');
    assert.deepEqual(after.slice(4).map((p) => p.level), ['100L', '200L', '200L']);
    await asUser(id(8));
    assert.equal((await rows('select count(*)::int as count from public.cohort_moderators'))[0].count, 0);
    assert.equal((await rows('select count(*)::int as count from public.cohort_delegates'))[0].count, 0);
    await assert.rejects(db.query('select public.run_academic_promotion($1, $2)', [year, preview.revision]), /already been promoted/);
  } finally {
    await db.close();
  }
});

test('academic staff manage CBT drafts with atomic question and answer validation', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `50000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (uid) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql', '0010_cbt_management.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const n of [1, 2]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query("insert into public.profiles (id, email, full_name, role_type, status) values ($1, $2, 'User', 'student', 'active')", [id(n), `${n}@example.test`]);
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '2@example.test', 'test')", [id(2)]);
    await db.exec('set role authenticated');
    await asUser(id(2));
    await db.query("insert into public.cbt_exams (id, title, duration_minutes, is_active) values ($1, 'Draft', 30, false)", [id(10)]);
    await assert.rejects(db.query('update public.cbt_exams set is_active = true where id = $1', [id(10)]), /Add questions/);
    const args = [id(10), null, 'Question?', 'One', 'Two', 'Three', 'Four', 1, 1, 'B'];
    const statement = 'select public.save_cbt_question($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as id';
    await assert.rejects(db.query(statement, [...args.slice(0, 9), 'Z']), /correct answer/);
    assert.equal((await rows('select id from public.cbt_questions where exam_id = $1', [id(10)])).length, 0);
    const questionId = (await rows(statement, args))[0].id;
    await asUser(id(1));
    assert.deepEqual(await rows('select id from public.cbt_questions where exam_id = $1', [id(10)]), []);
    await assert.rejects(db.query(statement, args), /Not authorized/);
    await asUser(id(2));
    await db.query('update public.cbt_exams set is_active = true where id = $1', [id(10)]);
    await asUser(id(1));
    assert.deepEqual((await rows('select id from public.cbt_questions where exam_id = $1', [id(10)])).map((q) => q.id), [questionId]);
    assert.deepEqual(await rows('select correct_option from public.cbt_answers where question_id = $1', [questionId]), []);
    const result = (await rows('select public.submit_cbt_attempt($1, $2::jsonb) as value', [id(10), JSON.stringify({ [questionId]: 'B' })]))[0].value;
    assert.equal(result.percentage, 100);
    await asUser(id(2));
    await assert.rejects(db.query("insert into public.courses (title, track, duration_weeks) values ('Course', 'web', 0)"), /course_input_limits/);
  } finally {
    await db.close();
  }
});

test('profile audit entries identify the actor and affected person without exposing logs to students', async () => {
  const db = await createDatabase('0007');
  const student = '60000000-0000-0000-0000-000000000001';
  const admin = '60000000-0000-0000-0000-000000000002';
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql', '0010_cbt_management.sql', '0011_readable_audit_log.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const [id, name] of [[student, 'Student Name'], [admin, 'Admin Name']]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id}@example.test`]);
      await db.query(
        "insert into public.profiles (id, email, full_name, status) values ($1, $2, $3, 'active')",
        [id, `${id}@example.test`, name]
      );
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query(
      "insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin Name', $2, 'test')",
      [admin, `${admin}@example.test`]
    );
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [admin]);
    await db.query("update public.profiles set full_name = 'Updated Name' where id = $1", [student]);
    const event = (await db.query(
      "select user_id, actor_id, actor_name, subject_name, details from public.security_events where event_type = 'profile_updated' and user_id = $1",
      [student]
    )).rows[0];
    assert.equal(event.actor_id, admin);
    assert.equal(event.actor_name, 'Admin Name');
    assert.equal(event.subject_name, 'Student Name');
    assert.equal(event.details.old_name, 'Student Name');
    assert.equal(event.details.new_name, 'Updated Name');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [student]);
    assert.equal((await db.query('select * from public.security_events')).rows.length, 0);
  } finally {
    await db.close();
  }
});

test('executives publish attributed announcements and assistants may act only for their principal', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `70000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (n) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id(n)]);
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql', '0010_cbt_management.sql', '0011_readable_audit_log.sql', '0012_announcement_attribution.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const [n, name] of [[1, 'Assistant'], [2, 'Principal'], [3, 'Other Executive'], [4, 'Student'], [5, 'Admin']]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query(
        "insert into public.profiles (id, email, full_name, status) values ($1, $2, $3, 'active')",
        [id(n), `${n}@example.test`, name]
      );
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '5@example.test', 'test')", [id(5)]);
    await db.query(`
      insert into public.executive_offices (id, office_rank, office_title, holder_user_id) values
        ($1, 1, 'Assistant General Secretary', $2),
        ($3, 2, 'General Secretary', $4),
        ($5, 3, 'President', $6)
    `, [id(11), id(1), id(12), id(2), id(13), id(3)]);
    await db.exec('set role authenticated');
    await asUser(1);
    const principals = (await db.query('select * from public.announcement_principals()')).rows;
    assert.deepEqual(principals.map((p) => p.office_id), [id(12)]);
    const inserted = (await db.query(`
      insert into public.announcements (title, content, created_by, posted_by_name, on_behalf_of_office_id)
      values ('Notice', 'Content', $1, 'Forged', $2)
      returning *
    `, [id(3), id(12)])).rows[0];
    assert.equal(inserted.created_by, id(1));
    assert.equal(inserted.posted_by_name, 'Assistant');
    assert.equal(inserted.posted_by_title, 'Assistant General Secretary');
    assert.equal(inserted.on_behalf_of_name, 'Principal');
    assert.equal(inserted.on_behalf_of_title, 'General Secretary');
    const self = (await db.query(
      "insert into public.announcements (title, content) values ('Personal notice', 'Content') returning *"
    )).rows[0];
    assert.equal(self.posted_by_name, 'Assistant');
    assert.equal(self.on_behalf_of_name, null);
    await assert.rejects(db.query(
      "insert into public.announcements (title, content, on_behalf_of_office_id) values ('Bad', 'Content', $1)",
      [id(13)]
    ), /only post on behalf/);
    await asUser(3);
    const updated = (await db.query(
      "update public.announcements set content = 'Edited', posted_by_name = 'Forged' where id = $1 returning *",
      [inserted.id]
    )).rows[0];
    assert.equal(updated.posted_by_name, 'Assistant');
    assert.equal(updated.on_behalf_of_name, 'Principal');
    const retained = (await db.query(
      'update public.announcements set created_by = null where id = $1 returning created_by, posted_by_name',
      [inserted.id]
    )).rows[0];
    assert.deepEqual(retained, { created_by: id(1), posted_by_name: 'Assistant' });
    await asUser(5);
    const anonymized = (await db.query(
      'update public.announcements set created_by = null where id = $1 returning created_by, posted_by_name',
      [inserted.id]
    )).rows[0];
    assert.deepEqual(anonymized, { created_by: null, posted_by_name: null });
    await asUser(4);
    await assert.rejects(db.query("insert into public.announcements (title, content) values ('No', 'Access')"), /Not authorized|row-level security/);
    await asUser(5);
    await db.query('select public.delete_user_account($1)', [id(1)]);
    const remaining = (await db.query('select created_by, posted_by_name from public.announcements where id = $1', [self.id])).rows[0];
    assert.deepEqual(remaining, { created_by: null, posted_by_name: null });
  } finally {
    await db.close();
  }
});

test('homepage editors can delegate and publish only validated blocks while inactive users cannot edit', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `80000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (n) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id(n)]);
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql', '0010_cbt_management.sql', '0011_readable_audit_log.sql', '0012_announcement_attribution.sql', '0013_homepage_editor.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const n of [1, 2, 3]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query("insert into public.profiles (id, email, full_name, status) values ($1, $2, $3, 'active')", [id(n), `${n}@example.test`, `User ${n}`]);
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '1@example.test', 'test')", [id(1)]);
    await db.exec('set role authenticated');
    await asUser(3);
    await assert.rejects(db.query("select public.assign_homepage_editor('2@example.test')"), /Not authorized/);
    assert.equal((await db.query("update public.homepage_content set blocks = '[]'::jsonb returning id")).rows.length, 0);
    await asUser(1);
    await db.query("select public.assign_homepage_editor('2@example.test')");
    await asUser(2);
    await db.query("select public.assign_homepage_editor('3@example.test')");
    const blocks = [
      { id: 'welcome', type: 'text', visible: true, kicker: 'Hello', title: 'Welcome', text: 'Campus' },
      { id: 'hero', type: 'hero', visible: true, kicker: '', title: '', text: '', primary_label: 'Join', primary_url: '/student/register', secondary_label: '', secondary_url: '/', signin_label: 'Sign in' },
      { id: 'executives', type: 'executives', visible: true, kicker: '', title: 'Executives', text: '', link_label: 'View all' },
      { id: 'announcements', type: 'announcements', visible: true, kicker: '', title: 'Notices', text: '', link_label: 'View all' },
    ];
    await db.query('update public.homepage_content set blocks = $1::jsonb where id = 1', [JSON.stringify(blocks)]);
    await assert.rejects(db.query('update public.homepage_content set blocks = $1::jsonb where id = 1', [
      JSON.stringify([{ ...blocks[0], type: 'link', url: 'javascript:alert(1)' }]),
    ]), /check constraint/);
    await asUser(3);
    assert.equal((await db.query('select blocks from public.homepage_content')).rows[0].blocks[0].title, 'Welcome');
    assert.equal((await db.query('select public.can_edit_homepage() as allowed')).rows[0].allowed, true);
    await asUser(1);
    await db.query("update public.profiles set status = 'suspended' where id = $1", [id(3)]);
    await asUser(3);
    assert.equal((await db.query('select public.can_edit_homepage() as allowed')).rows[0].allowed, false);
    await assert.rejects(db.query("select public.remove_homepage_editor($1)", [id(2)]), /Not authorized/);
  } finally {
    await db.close();
  }
});

test('only super admins can upload executive photos and replacing a holder clears the portrait', async () => {
  const db = await createDatabase('0007');
  const id = (n) => `90000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
  const asUser = (n) => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id(n)]);
  try {
    for (const file of ['0008_notifications_and_complaints.sql', '0009_academic_promotion.sql', '0010_cbt_management.sql', '0011_readable_audit_log.sql', '0012_announcement_attribution.sql', '0013_homepage_editor.sql', '0014_executive_photos.sql']) {
      await db.exec(await fs.readFile(path.join(__dirname, '..', 'supabase', 'migrations', file), 'utf8'));
    }
    await db.exec('alter table auth.users disable trigger trigger_on_auth_user_created');
    for (const n of [1, 2, 3]) {
      await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${n}@example.test`]);
      await db.query("insert into public.profiles (id, email, full_name, status) values ($1, $2, $3, 'active')", [id(n), `${n}@example.test`, `User ${n}`]);
    }
    await db.exec('alter table auth.users enable trigger trigger_on_auth_user_created');
    await db.query("insert into public.super_admins (user_id, full_name, email, builder_role) values ($1, 'Admin', '1@example.test', 'test')", [id(1)]);
    await db.query(
      "insert into public.executive_offices (id, office_rank, office_title, holder_user_id, photo_url, photo_path) values ($1, 1, 'President', $2, 'https://example.test/old.jpg', $3)",
      [id(10), id(2), `${id(10)}/${id(11)}.jpg`]
    );
    await db.exec('set role authenticated');
    await asUser(2);
    await assert.rejects(db.query("insert into storage.objects (bucket_id, name) values ('executive-photos', $1)", [`${id(10)}/${id(12)}.jpg`]), /row-level security/);
    await asUser(1);
    await db.query("insert into storage.objects (bucket_id, name) values ('executive-photos', $1)", [`${id(10)}/${id(12)}.jpg`]);
    await db.query("select public.assign_executive_office($1, '3@example.test')", [id(10)]);
    const office = (await db.query('select holder_user_id, photo_url, photo_path from public.executive_offices where id = $1', [id(10)])).rows[0];
    assert.deepEqual(office, { holder_user_id: id(3), photo_url: null, photo_path: null });
  } finally {
    await db.close();
  }
});
