import { ALL_COHORTS, sameCohort } from './constants.js';

export const OFFICES = {
  PRESIDENT: 'President',
  GENERAL_SECRETARY: 'General Secretary',
  SOFTWARE_DIRECTOR: 'Software Director',
  ACADEMIC_DIRECTOR: 'Academic Director',
  PRO: 'Public Relations Officer (PRO)',
  WELFARE_DIRECTOR: 'Welfare Director',
};

// Mirrors the server-side checks (active profile and exact office title).
export function getPermissions({
  profile,
  isSuperAdmin = false,
  officeTitles = [],
  moderatorCohort = null,
  delegateCohorts = [],
  homepageEditor = false,
}) {
  const isActive = profile?.status === 'active';
  const activeSuperAdmin = isActive && isSuperAdmin;
  const hasOffice = (title) =>
    isActive && officeTitles.some((t) => t.toLowerCase() === title.toLowerCase());
  const activeModeratorCohort = isActive ? moderatorCohort : null;
  const role = profile?.role_type;

  const canManageAcademics =
    activeSuperAdmin || hasOffice(OFFICES.SOFTWARE_DIRECTOR) || hasOffice(OFFICES.ACADEMIC_DIRECTOR);
  const canManageAnnouncements = activeSuperAdmin || (isActive && officeTitles.length > 0);
  const canManageEvents = activeSuperAdmin || hasOffice(OFFICES.PRO);
  const canEditHomepage = isActive && (activeSuperAdmin || homepageEditor);
  const canViewComplaints =
    activeSuperAdmin ||
    hasOffice(OFFICES.WELFARE_DIRECTOR) ||
    hasOffice(OFFICES.PRESIDENT) ||
    hasOffice(OFFICES.GENERAL_SECRETARY);
  const canManageClassLinks = activeSuperAdmin || !!activeModeratorCohort;
  const canManageModerators = activeSuperAdmin || hasOffice(OFFICES.ACADEMIC_DIRECTOR);
  const canReviewStudentVerifications = canManageAcademics || !!activeModeratorCohort;

  // Cohorts whose timetable/materials the user may edit: super admin → all;
  // otherwise their own class-rep cohort plus any cohort they were delegated.
  const editableCohorts = activeSuperAdmin
    ? ALL_COHORTS
    : [activeModeratorCohort, ...(isActive ? delegateCohorts : [])].filter(Boolean).reduce(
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
    canAccessStudentPortal: isActive && ((!!role && role !== 'outsider') || activeSuperAdmin),
    canUseStudentTools: (isActive && ((!!role && role !== 'outsider') || activeSuperAdmin)) ||
      (profile?.status === 'pending' && role === 'student'),
    canAccessAcademy: isActive && (!!role || activeSuperAdmin),
    canVerifyStudents: canManageAcademics,
    canReviewStudentVerifications,
    canReviewOutsiders: canManageAcademics,
    canManageExecutives: activeSuperAdmin,
    canManageFeatureFlags: activeSuperAdmin,
    canViewAuditLogs: activeSuperAdmin,
    canManageAnnouncements,
    canManageEvents,
    canEditHomepage,
    canViewComplaints,
    canManageClassLinks,
    canManageModerators,
    moderatorCohort: activeModeratorCohort,
    editableCohorts,
    materialCohorts,
    canEditTimetable: editableCohorts.length > 0,
    canManageMaterials: materialCohorts.length > 0,
    canManageCohortTeam: canManageModerators || !!activeModeratorCohort,
    canViewUsers: canManageAcademics,
    canAccessAdminSuite:
      canManageAcademics || canManageAnnouncements || canViewComplaints || canManageClassLinks || canEditHomepage,
  };
}

export function getHomePath(account) {
  const { profile, isSuperAdmin } = account;
  if (!profile && !isSuperAdmin) return '/student/pending-verification';

  const perms = getPermissions(account);
  if (perms.isActive) {
    if (isSuperAdmin) return '/admin/executives';
    if (perms.canVerifyStudents) return '/admin/verify-students';
    if (perms.canManageAnnouncements) return '/admin/announcements';
    if (perms.canEditHomepage) return '/admin/homepage';
    if (perms.canViewComplaints) return '/admin/complaints';
    if (perms.canManageClassLinks) return '/admin/class-links';
  }
  if (!perms.isActive) {
    return profile?.role_type === 'outsider' ? '/' : '/student/pending-verification';
  }
  return profile?.role_type === 'outsider' ? '/academy/courses' : '/dashboard';
}
