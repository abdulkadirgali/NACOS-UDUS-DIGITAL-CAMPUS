import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import Alert from '../../components/common/Alert';

export default function Login() {
  const location = useLocation();
  const { signIn, user } = useAuth();
  const { homePath } = useRBAC();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Already signed in (or just signed in): go back where the user came from, else their home.
  if (user) {
    const from = location.state?.from?.pathname;
    return <Navigate to={from && from !== '/login' ? from : homePath} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { error: signInError } = await signIn(form.email.trim(), form.password);
      if (signInError) setError(signInError.message);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <User className="w-6 h-6 text-nacos-emerald" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Welcome Back</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Sign in to access your portal. Open to verified Students, Executives,
            Academy learners, and Super Admins.
          </p>
          <Alert type="error" className="mb-6">{error}</Alert>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-dark-400 shrink-0" />
                <label htmlFor="login-email" className="block text-sm font-medium text-dark-700 dark:text-dark-300">
                  Email address
                </label>
              </div>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                className="input-field w-full"
                placeholder="student@udus.edu.ng"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-dark-400 shrink-0" />
                <label htmlFor="login-password" className="block text-sm font-medium text-dark-700 dark:text-dark-300">
                  Password
                </label>
                <Link to="/forgot-password" className="ml-auto text-xs text-nacos-emerald hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                className="input-field w-full"
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
          <div className="mt-6 text-center space-y-2 text-sm text-dark-600 dark:text-dark-300">
            <p>
              New NACOS student?{' '}
              <Link to="/student/register" className="text-nacos-emerald hover:underline font-medium">
                Register here
              </Link>
            </p>
            <p>
              Approved Academy learner?{' '}
              <Link to="/academy/signup" className="text-nacos-gold hover:underline font-medium">
                Create your account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
