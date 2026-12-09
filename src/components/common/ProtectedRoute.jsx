import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';

export function Spinner({ label = 'Loading...', fullScreen = false }) {
  return (
    <div className={`flex items-center justify-center ${fullScreen ? 'h-screen' : 'py-24'}`}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="text-dark-600 dark:text-dark-300">{label}</p>
      </div>
    </div>
  );
}

// Every guard works both as a wrapper (<Guard>child</Guard>) and as a layout route.
function render(children) {
  return <>{children ?? <Outlet />}</>;
}

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return render(children);
}

export function StudentOnly({ children }) {
  const { user, loading } = useAuth();
  const { canAccessStudentPortal, isOutsider } = useRBAC();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (canAccessStudentPortal) return render(children);
  if (isOutsider) return <Navigate to="/academy/courses" replace />;
  return <Navigate to="/student/pending-verification" replace />;
}

export function StudentToolsAccess({ children }) {
  const { user, loading } = useAuth();
  const { canUseStudentTools, homePath } = useRBAC();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!canUseStudentTools) return <Navigate to={homePath} replace />;
  return render(children);
}

export function AcademyAccess({ children }) {
  const { user, loading } = useAuth();
  const { canAccessAcademy, profile } = useRBAC();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (canAccessAcademy) return render(children);
  if (profile?.role_type === 'student') {
    return <Navigate to="/student/pending-verification" replace />;
  }
  return <Navigate to="/academy/apply" replace />;
}

const ADMIN_PERMISSIONS = {
  academics: 'canVerifyStudents',
  verification: 'canReviewStudentVerifications',
  superAdmin: 'canManageExecutives',
  announcements: 'canManageAnnouncements',
  homepage: 'canEditHomepage',
  complaints: 'canViewComplaints',
  classLinks: 'canManageClassLinks',
  moderators: 'canManageModerators',
  users: 'canViewUsers',
  materials: 'canManageMaterials',
  cohortTeam: 'canManageCohortTeam',
};

export function AdminOnly({ children, permission = 'academics' }) {
  const { user, loading } = useAuth();
  const rbac = useRBAC();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  const allowed =
    rbac[ADMIN_PERMISSIONS[permission]] && (rbac.isSuperAdmin || rbac.isActive);
  if (!allowed) return <Navigate to={rbac.homePath} replace />;
  return render(children);
}

export function SuperAdminOnly({ children }) {
  return <AdminOnly permission="superAdmin">{children}</AdminOnly>;
}

export function FeatureGate({ flag, children }) {
  const { loading, isEnabled } = useFeatureFlags();

  if (loading) return <Spinner />;
  if (!isEnabled(flag)) {
    return (
      <div className="max-w-md mx-auto card p-8 text-center">
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Feature unavailable</h2>
        <p className="text-dark-600 dark:text-dark-300 text-sm">
          This feature has been temporarily disabled by the platform administrators.
        </p>
      </div>
    );
  }
  return render(children);
}
