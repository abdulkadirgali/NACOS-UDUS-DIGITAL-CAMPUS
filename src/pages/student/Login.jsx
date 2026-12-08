import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { User, Mail, Lock, ArrowRight } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: form.email,
      password: form.password,
    });

    setLoading(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }

    const user = data.user;
    if (!user) {
      setError('Unable to sign in. Please try again.');
      return;
    }

    // Role-based redirect after login
    const { data: profile } = await supabase
      .from('profiles')
      .select('role_type, status')
      .eq('id', user.id)
      .single();

    const role = profile?.role_type;
    const status = profile?.status;

    let to = '/';
    if (role === 'super_admin' || role === 'executive' || role === 'moderator') {
      to = '/admin/executives';
    } else if (role === 'student') {
      to = status === 'active' ? '/dashboard' : '/student/pending-verification';
    } else if (role === 'outsider') {
      to = status === 'active' ? '/academy/courses' : '/';
    }
    navigate(to, { replace: true });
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
            Outsiders, and Super Admins.
          </p>
          {error && (
            <div className="mb-6 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-dark-400 shrink-0" />
                <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Email address</label>
              </div>
              <input
                type="email"
                className="input-field w-full"
                placeholder="student@udus.edu.ng"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-dark-400 shrink-0" />
                <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Password</label>
              </div>
              <input
                type="password"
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
          <div className="mt-6 text-center">
            <p className="text-sm text-dark-600 dark:text-dark-300">
              Don't have an account?{' '}
              <Link
                to="/student/register"
                className="text-nacos-emerald hover:underline font-medium"
              >
                Register here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}