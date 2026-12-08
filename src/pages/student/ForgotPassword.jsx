import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    // Same message for unknown emails so the form can't be used to discover accounts.
    if (error && !/not found|invalid/i.test(error.message)) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({
      type: 'success',
      text: 'If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.',
    });
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <KeyRound className="w-6 h-6 text-nacos-emerald" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Forgot your password?</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Enter your account email and we will send you a link to choose a new password.
          </p>
          {message && <Alert type={message.type} className="mb-6">{message.text}</Alert>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="fp-email" className="block text-sm font-medium text-dark-700 dark:text-dark-300">
                Email address
              </label>
              <input
                id="fp-email"
                type="email"
                required
                autoComplete="email"
                className="input-field w-full"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-dark-600 dark:text-dark-300">
            <Link to="/login" className="text-nacos-emerald hover:underline font-medium">Back to sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
