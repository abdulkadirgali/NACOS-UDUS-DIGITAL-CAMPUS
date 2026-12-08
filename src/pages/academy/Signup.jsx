import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

export default function AcademySignup() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    setLoading(true);
    setMessage(null);

    const { data, error } = await signUp(form.email.trim(), form.password, form.full_name.trim());
    setLoading(false);

    if (error) {
      const noApproval = /admission number|database error/i.test(error.message);
      setMessage({
        type: 'error',
        text: noApproval
          ? 'No approved application was found for this email. Apply first and wait for approval.'
          : error.message,
      });
      return;
    }
    if (data?.session) {
      navigate('/academy/courses', { replace: true });
    } else {
      setMessage({
        type: 'success',
        text: 'Account created! Confirm your email address, then sign in.',
      });
    }
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <GraduationCap className="w-6 h-6 text-nacos-gold" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Academy Account</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Use the same email you applied with. Accounts can only be created once your
            application has been approved.
          </p>
          {message && <Alert type={message.type} className="mb-6">{message.text}</Alert>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="as-name" className="block text-sm font-medium text-dark-700 dark:text-dark-300">Full Name</label>
              <input
                id="as-name"
                required
                autoComplete="name"
                className="input-field"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="as-email" className="block text-sm font-medium text-dark-700 dark:text-dark-300">Email</label>
              <input
                id="as-email"
                type="email"
                required
                autoComplete="email"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="as-password" className="block text-sm font-medium text-dark-700 dark:text-dark-300">Password</label>
              <input
                id="as-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className="input-field"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-gold w-full disabled:opacity-60">
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-dark-600 dark:text-dark-300">
            No application yet?{' '}
            <Link to="/academy/apply" className="text-nacos-gold hover:underline font-medium">Apply to the Academy</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
