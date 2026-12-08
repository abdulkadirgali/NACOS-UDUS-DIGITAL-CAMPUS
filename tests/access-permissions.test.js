import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPermissions, OFFICES } from '../src/lib/access.js';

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

  const director = getPermissions({
    profile: { status: 'active', role_type: 'executive' },
    officeTitles: [OFFICES.ACADEMIC_DIRECTOR],
  });
  assert.equal(director.canVerifyStudents, true);
  assert.equal(director.canManageMaterials, true);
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
