import { useAuth } from '../contexts/AuthContext';

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  EXECUTIVE: 'executive',
  MODERATOR: 'moderator',
  STUDENT: 'student',
  OUTSIDER: 'outsider',
};

export const STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REJECTED: 'rejected',
};

export function useRBAC() {
  const { user, profile, isSuperAdmin } = useAuth();

  const isAuthenticated = !!user;
  const isStudent = profile?.role_type === 'student';
  const isOutsider = profile?.role_type === 'outsider';
  const isExecutive = profile?.role_type === 'executive';
  const isModerator = profile?.role_type === 'moderator';
  const isPending = profile?.status === 'pending';
  const isActive = profile?.status === 'active';

  const canAccessStudentPortal = isAuthenticated && isStudent && isActive;
  const canAccessAcademy = isAuthenticated && (isStudent || isOutsider) && isActive;
  const canAccessAdminSuite = isSuperAdmin || isExecutive || isModerator;
  const canVerifyStudents = isSuperAdmin;
  const canReviewOutsiders =
    isSuperAdmin ||
    (isExecutive &&
      (profile?.office_title?.includes('Software Director') ||
        profile?.office_title?.includes('Academic Director')));
  const canManageAnnouncements =
    isSuperAdmin ||
    (isExecutive && profile?.office_title?.includes('PRO'));
  const canViewComplaints =
    isSuperAdmin ||
    (isExecutive &&
      (profile?.office_title?.includes('Welfare') ||
        profile?.office_title?.includes('President') ||
        profile?.office_title?.includes('General Secretary')));

  return {
    user,
    profile,
    isSuperAdmin,
    isAuthenticated,
    isStudent,
    isOutsider,
    isExecutive,
    isModerator,
    isPending,
    isActive,
    canAccessStudentPortal,
    canAccessAcademy,
    canAccessAdminSuite,
    canVerifyStudents,
    canReviewOutsiders,
    canManageAnnouncements,
    canViewComplaints,
    role: profile?.role_type,
    status: profile?.status,
    department: profile?.department,
    level: profile?.level,
  };
}

