import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import Alert from '../../components/common/Alert';

export default function ResetPassword() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { homePath } = useRBAC();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // The emailed link signs the user in with a recovery session; without one the link is invalid/expired.
  if (!user) {
    return (
      <div className="px-4 py-12 max-w-lg mx-auto">
        <div className="card p-8 text-center">
          <h2 className="font-bold text-dark-900 dark:text-white text-xl mb-2">Link invalid or expired</h2>
          <p className="text-dark-600 dark:text-dark-300 text-sm mb-6">
            Password reset links can only be used once and expire quickly. Request a new one.
          </p>
          <Link to="/forgot-password" className="btn-primary inline-block">Request a new link</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setLoading(true);
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({ type: 'success', text: 'Password updated. Redirecting...' });
    setTimeout(() => navigate(homePath, { replace: true }), 1500);
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <KeyRound className="w-6 h-6 text-nacos-emerald" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Choose a new password</h2>
          </div>
          {message && <Alert type={message.type} className="mb-6">{message.text}</Alert>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="rp-pass" className="block text-sm font-medium text-dark-700 dark:text-dark-300">New password</label>
              <input id="rp-pass" type="password" required minLength={6} autoComplete="new-password" className="input-field w-full" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <label htmlFor="rp-confirm" className="block text-sm font-medium text-dark-700 dark:text-dark-300">Confirm password</label>
              <input id="rp-confirm" type="password" required minLength={6} autoComplete="new-password" className="input-field w-full" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
              {loading ? 'Saving...' : 'Update password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
