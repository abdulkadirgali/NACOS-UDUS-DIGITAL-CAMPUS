export const OFFICES = {
  PRESIDENT: 'President',
  GENERAL_SECRETARY: 'General Secretary',
  SOFTWARE_DIRECTOR: 'Software Director',
  ACADEMIC_DIRECTOR: 'Academic Director',
  PRO: 'Public Relations Officer (PRO)',
  WELFARE_DIRECTOR: 'Welfare Director',
};

// Mirrors the server-side checks in supabase/migrations/0002 (exact title match).
export function getPermissions({ profile, isSuperAdmin = false, officeTitles = [] }) {
  const hasOffice = (title) =>
    officeTitles.some((t) => t.toLowerCase() === title.toLowerCase());

  const isActive = profile?.status === 'active';
  const role = profile?.role_type;

  const canManageAcademics =
    isSuperAdmin || hasOffice(OFFICES.SOFTWARE_DIRECTOR) || hasOffice(OFFICES.ACADEMIC_DIRECTOR);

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
    canManageAnnouncements: isSuperAdmin || hasOffice(OFFICES.PRO),
    canViewComplaints:
      isSuperAdmin ||
      hasOffice(OFFICES.WELFARE_DIRECTOR) ||
      hasOffice(OFFICES.PRESIDENT) ||
      hasOffice(OFFICES.GENERAL_SECRETARY),
    canAccessAdminSuite: canManageAcademics,
  };
}

export function getHomePath(account) {
  const { profile, isSuperAdmin } = account;
  if (!profile && !isSuperAdmin) return '/student/pending-verification';

  const perms = getPermissions(account);
  if (perms.canAccessAdminSuite && (isSuperAdmin || profile?.status === 'active')) {
    return isSuperAdmin ? '/admin/executives' : '/admin/verify-students';
  }
  if (!perms.isActive) {
    return profile?.role_type === 'outsider' ? '/' : '/student/pending-verification';
  }
  return profile?.role_type === 'outsider' ? '/academy/courses' : '/dashboard';
}
