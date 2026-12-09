import { useAuth } from '../contexts/AuthContext';
import { getPermissions, getHomePath } from '../lib/access';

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
  const { user, profile, isSuperAdmin, officeTitles, moderatorCohort, delegateCohorts, homepageEditor } = useAuth();
  const perms = getPermissions({ profile, isSuperAdmin, officeTitles, moderatorCohort, delegateCohorts, homepageEditor });

  return {
    user,
    profile,
    isSuperAdmin,
    officeTitles,
    isAuthenticated: !!user,
    isStudent: profile?.role_type === ROLES.STUDENT,
    isOutsider: profile?.role_type === ROLES.OUTSIDER,
    isExecutive: profile?.role_type === ROLES.EXECUTIVE,
    isModerator: profile?.role_type === ROLES.MODERATOR,
    isPending: profile?.status === STATUS.PENDING,
    ...perms,
    homePath: getHomePath({ profile, isSuperAdmin, officeTitles, moderatorCohort, homepageEditor }),
    role: profile?.role_type,
    status: profile?.status,
    department: profile?.department,
    level: profile?.level,
  };
}
