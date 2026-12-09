import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPermissions, OFFICES } from '../src/lib/access.js';
import { getNavSections } from '../src/components/layout/navConfig.js';

const cohort = { department: '12101', level: '100L' };

test('suspended staff and delegates lose their staff permissions', () => {
  const permissions = getPermissions({
    profile: { status: 'suspended', role_type: 'executive' },
    officeTitles: [OFFICES.ACADEMIC_DIRECTOR, OFFICES.PRO],
    moderatorCohort: cohort,
    delegateCohorts: [cohort],
  });
  assert.equal(permissions.canManageMaterials, false);
  assert.equal(permissions.canManageCohortTeam, false);
  assert.equal(permissions.canManageClassLinks, false);
  assert.equal(permissions.canManageAnnouncements, false);
  assert.equal(permissions.canVerifyStudents, false);
});

test('active representatives and directors retain authorized permissions', () => {
  const rep = getPermissions({
    profile: { status: 'active', role_type: 'moderator' },
    moderatorCohort: cohort,
  });
  assert.deepEqual(rep.editableCohorts, [cohort]);
  assert.equal(rep.canManageCohortTeam, true);
  assert.equal(rep.canManageClassLinks, true);
  assert.equal(rep.canReviewStudentVerifications, true);
  assert.equal(rep.canViewUsers, false);
  const repLinks = getNavSections(rep).flatMap((section) => section.items.map((item) => item.path));
  assert.ok(repLinks.includes('/admin/verify-students'));
  assert.ok(!repLinks.includes('/admin/users'));

  const director = getPermissions({
    profile: { status: 'active', role_type: 'executive' },
    officeTitles: [OFFICES.ACADEMIC_DIRECTOR],
  });
  assert.equal(director.canVerifyStudents, true);
  assert.equal(director.canManageMaterials, true);
});

test('only pending students get limited student tools', () => {
  const pending = getPermissions({ profile: { status: 'pending', role_type: 'student' } });
  assert.equal(pending.canUseStudentTools, true);
  assert.equal(pending.canAccessStudentPortal, false);
  assert.equal(pending.canAccessAcademy, false);
  const pendingLinks = getNavSections(pending).flatMap((section) => section.items.map((item) => item.path));
  assert.ok(pendingLinks.includes('/resources'));
  assert.ok(pendingLinks.includes('/cbt'));
  assert.ok(pendingLinks.includes('/complaints'));
  assert.ok(!pendingLinks.includes('/dashboard'));
  for (const profile of [
    { status: 'rejected', role_type: 'student' },
    { status: 'suspended', role_type: 'student' },
    { status: 'pending', role_type: 'outsider' },
  ]) {
    assert.equal(getPermissions({ profile }).canUseStudentTools, false);
  }
});

test('inactive super-admin records do not grant portal or administrative access', () => {
  const permissions = getPermissions({
    profile: { status: 'suspended', role_type: 'super_admin' },
    isSuperAdmin: true,
  });

  assert.equal(permissions.canAccessStudentPortal, false);
  assert.equal(permissions.canManageExecutives, false);
  assert.equal(permissions.canManageMaterials, false);
});

test('active executives manage announcements and delegated editors access the homepage editor', () => {
  const executive = getPermissions({
    profile: { status: 'active', role_type: 'executive' },
    officeTitles: [OFFICES.PRESIDENT],
  });
  assert.equal(executive.canManageAnnouncements, true);
  assert.equal(executive.canManageEvents, false);
  const editor = getPermissions({ profile: { status: 'active', role_type: 'student' }, homepageEditor: true });
  assert.equal(editor.canEditHomepage, true);
  assert.ok(getNavSections(editor).flatMap((section) => section.items.map((item) => item.path)).includes('/admin/homepage'));
  assert.equal(getPermissions({ profile: { status: 'suspended', role_type: 'student' }, homepageEditor: true }).canEditHomepage, false);
});
