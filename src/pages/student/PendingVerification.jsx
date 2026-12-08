import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Clock, ShieldAlert } from 'lucide-react';

export default function PendingVerification() {
  const { profile, user } = useAuth();
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (profile?.status === 'active') setVerified(true);
  }, [profile]);

  if (verified) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] text-center p-6">
        <div className="w-16 h-16 rounded-full bg-nacos-emerald/10 flex items-center justify-center text-nacos-emerald mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Account Verified!</h2>
        <p className="text-dark-600 dark:text-dark-300 mb-6">
          Your student account is now active. Redirecting to dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] text-center p-6">
      <div className="w-16 h-16 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold mb-4">
        <Clock className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">
        Verification Pending
      </h2>
      <p className="text-dark-600 dark:text-dark-300 mb-6 max-w-md">
        Your account ({(profile?.full_name || 'Student')}) has been created with
        <span className="font-mono">{profile?.admission_number}</span> and is
        awaiting admin verification. You will be redirected automatically once approved.
      </p>
      <div className="card p-6 w-full max-w-md">
        <h3 className="font-semibold text-dark-900 dark:text-white mb-4">What happens next?</h3>
        <ul className="space-y-2 text-sm text-dark-600 dark:text-dark-300">
          <li className="flex items-center gap-2">
            <span className="text-nacos-emerald">✓</span> Admin reviews your admission number
          </li>
          <li className="flex items-center gap-2">
            <span className="text-nacos-emerald">✓</span> Account status changes to active
          </li>
          <li className="flex items-center gap-2">
            <span className="text-nacos-emerald">✓</span> Full portal access unlocked
          </li>
        </ul>
      </div>
    </div>
  );
}