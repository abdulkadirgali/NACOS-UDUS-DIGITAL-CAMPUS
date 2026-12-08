import { ALL_COHORTS, sameCohort } from './constants';

export const OFFICES = {
  PRESIDENT: 'President',
  GENERAL_SECRETARY: 'General Secretary',
  SOFTWARE_DIRECTOR: 'Software Director',
  ACADEMIC_DIRECTOR: 'Academic Director',
  PRO: 'Public Relations Officer (PRO)',
  WELFARE_DIRECTOR: 'Welfare Director',
};

// Mirrors the server-side checks in supabase/migrations/0002 (exact title match).
export function getPermissions({
  profile,
  isSuperAdmin = false,
  officeTitles = [],
  moderatorCohort = null,
  delegateCohorts = [],
}) {
  const hasOffice = (title) =>
    officeTitles.some((t) => t.toLowerCase() === title.toLowerCase());

  const isActive = profile?.status === 'active';
  const role = profile?.role_type;

  const canManageAcademics =
    isSuperAdmin || hasOffice(OFFICES.SOFTWARE_DIRECTOR) || hasOffice(OFFICES.ACADEMIC_DIRECTOR);
  const canManageAnnouncements = isSuperAdmin || hasOffice(OFFICES.PRO);
  const canViewComplaints =
    isSuperAdmin ||
    hasOffice(OFFICES.WELFARE_DIRECTOR) ||
    hasOffice(OFFICES.PRESIDENT) ||
    hasOffice(OFFICES.GENERAL_SECRETARY);
  const canManageClassLinks = isSuperAdmin || !!moderatorCohort;
  const canManageModerators = isSuperAdmin || hasOffice(OFFICES.ACADEMIC_DIRECTOR);

  // Cohorts whose timetable/materials the user may edit: super admin → all;
  // otherwise their own class-rep cohort plus any cohort they were delegated.
  const editableCohorts = isSuperAdmin
    ? ALL_COHORTS
    : [moderatorCohort, ...delegateCohorts].filter(Boolean).reduce(
        (acc, c) => (acc.some((x) => sameCohort(x, c)) ? acc : [...acc, c]),
        []
      );
  // Directors can post materials for any cohort (matches the resources RLS policy).
  const materialCohorts = canManageAcademics ? ALL_COHORTS : editableCohorts;

  return {
    hasOffice,
    isActive,
    // Students, executives, moderators and super admins use the student portal;
    // outsiders are Academy-only.
    canAccessStudentPortal: (isActive && !!role && role !== 'outsider') || (isSuperAdmin && !!profile),
    canAccessAcademy: (isActive && !!role) || (isSuperAdmin && !!profile),
    canVerifyStudents: canManageAcademics,
    canReviewOutsiders: canManageAcademics,
    canManageExecutives: isSuperAdmin,
    canManageFeatureFlags: isSuperAdmin,
    canViewAuditLogs: isSuperAdmin,
    canManageAnnouncements,
    canViewComplaints,
    canManageClassLinks,
    canManageModerators,
    moderatorCohort,
    editableCohorts,
    materialCohorts,
    canEditTimetable: editableCohorts.length > 0,
    canManageMaterials: materialCohorts.length > 0,
    canManageCohortTeam: canManageModerators || !!moderatorCohort,
    canViewUsers: canManageAcademics,
    canAccessAdminSuite:
      canManageAcademics || canManageAnnouncements || canViewComplaints || canManageClassLinks,
  };
}

export function getHomePath(account) {
  const { profile, isSuperAdmin } = account;
  if (!profile && !isSuperAdmin) return '/student/pending-verification';

  const perms = getPermissions(account);
  const activeOrSuper = isSuperAdmin || profile?.status === 'active';
  if (activeOrSuper) {
    if (isSuperAdmin) return '/admin/executives';
    if (perms.canVerifyStudents) return '/admin/verify-students';
    if (perms.canManageAnnouncements) return '/admin/announcements';
    if (perms.canViewComplaints) return '/admin/complaints';
    if (perms.canManageClassLinks) return '/admin/class-links';
  }
  if (!perms.isActive) {
    return profile?.role_type === 'outsider' ? '/' : '/student/pending-verification';
  }
  return profile?.role_type === 'outsider' ? '/academy/courses' : '/dashboard';
}
