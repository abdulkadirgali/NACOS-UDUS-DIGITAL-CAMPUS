import { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Clock, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';

const POLL_MS = 15000;

export default function PendingVerification() {
  const { profile, refreshProfile } = useAuth();
  const { canAccessStudentPortal, homePath, isActive } = useRBAC();

  // Re-check periodically so approval is picked up without a manual reload.
  useEffect(() => {
    if (isActive) return undefined;
    const id = setInterval(() => {
      refreshProfile();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [isActive, refreshProfile]);

  if (canAccessStudentPortal) return <Navigate to={homePath} replace />;
  if (isActive) return <Navigate to={homePath} replace />;

  const blocked = profile?.status === 'rejected' || profile?.status === 'suspended';

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-10rem)] text-center p-6">
      <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
        blocked ? 'bg-red-100 dark:bg-red-900/30 text-red-600' : 'bg-nacos-gold/10 text-nacos-gold'
      }`}>
        {blocked ? <XCircle className="w-8 h-8" /> : profile ? <Clock className="w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
      </div>

      {!profile ? (
        <>
          <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">No profile found</h2>
          <p className="text-dark-600 dark:text-dark-300 max-w-md">
            We could not find a profile for your account. Please contact the NACOS Software Director.
          </p>
        </>
      ) : blocked ? (
        <>
          <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">
            Account {profile.status}
          </h2>
          <p className="text-dark-600 dark:text-dark-300 max-w-md">
            Your account ({profile.full_name}) is currently {profile.status}. Contact a NACOS
            executive if you believe this is a mistake.
          </p>
        </>
      ) : (
        <>
          <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Verification Pending</h2>
          <p className="text-dark-600 dark:text-dark-300 mb-6 max-w-md">
            Your account ({profile.full_name}) is awaiting verification by an administrator or your
            class representative. This page updates automatically once you are approved.
          </p>
          <div className="card p-6 w-full max-w-md text-left">
            <h3 className="font-semibold text-dark-900 dark:text-white mb-4">What happens next?</h3>
            <ul className="space-y-2 text-sm text-dark-600 dark:text-dark-300">
              <li className="flex items-center gap-2">
                <span className="text-nacos-emerald">✓</span> Your admission details are reviewed
              </li>
              <li className="flex items-center gap-2">
                <span className="text-nacos-emerald">✓</span> Account status changes to active
              </li>
              <li className="flex items-center gap-2">
                <span className="text-nacos-emerald">✓</span> Full portal access unlocked
              </li>
            </ul>
          </div>
          <p className="mt-6 text-sm text-dark-600 dark:text-dark-300">
            While you wait, you can use{' '}
            <Link className="text-nacos-emerald underline" to="/resources">materials</Link>,{' '}
            <Link className="text-nacos-emerald underline" to="/cbt">CBT practice</Link> and{' '}
            <Link className="text-nacos-emerald underline" to="/complaints">complaints</Link>.
          </p>
        </>
      )}
    </div>
  );
}
