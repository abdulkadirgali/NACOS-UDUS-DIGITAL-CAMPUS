import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="text-dark-600 dark:text-dark-300">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/student/register" replace />;
  }

  return <>{children}</>;
}

export function StudentOnly({ children }) {
  const { user, profile, loading } = useAuth();

  if (loading || !user) return null;

  const isStudentPortal =
    profile?.role_type === 'student' && profile?.status === 'active';

  if (!isStudentPortal) {
    return <Navigate to="/student/pending-verification" replace />;
  }

  return <>{children}</>;
}

export function AcademyAccess({ children }) {
  const { user, profile, loading } = useAuth();

  if (loading || !user) return null;

  const hasAccess =
    (profile?.role_type === 'student' || profile?.role_type === 'outsider') &&
    profile?.status === 'active';

  if (!hasAccess) {
    return <Navigate to="/academy/apply" replace />;
  }

  return <>{children}</>;
}

export function AdminOnly({ children }) {
  const { user, profile, isSuperAdmin, loading } = useAuth();

  if (loading || !user) return null;

  const isAdmin =
    isSuperAdmin ||
    profile?.role_type === 'executive' ||
    profile?.role_type === 'moderator';

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function SuperAdminOnly({ children }) {
  const { isSuperAdmin } = useAuth();

  if (!isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}