import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const ADMISSION_REGEX = /^\d{2}(12101|12106|12107)\d{3}$/;

export function friendlySignupError(message) {
  if (/rate limit|too many requests|over_request_rate_limit|over_email_send_rate_limit/i.test(message)) {
    return 'Too many registration attempts. Please wait before trying again.';
  }
  if (/admission number is already registered/i.test(message)) {
    return 'This admission number is already registered.';
  }
  if (/student details do not match the roster/i.test(message)) {
    return 'Your details could not be verified. Check your admission number and name, or contact an administrator.';
  }
  if (/valid UDUS admission number/i.test(message)) {
    return 'Invalid UDUS admission number (e.g., 2512106001).';
  }
  if (/already registered|already been registered/i.test(message)) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (/database error saving new user/i.test(message)) {
    return 'We could not create your account. Check your admission number and name, or contact an administrator.';
  }
  return message;
}

export default function StudentRegister() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    admission_number: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (!form.email.trim()) e.email = 'Email is required';
    if (!form.password || form.password.length < 6) e.password = 'Password must be at least 6 characters';
    if (!ADMISSION_REGEX.test(form.admission_number)) {
      e.admission_number = 'Invalid UDUS admission number (e.g., 2512106001)';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setMessage(null);

    // Department, entry year and level are derived server-side from the admission number.
    try {
      const { data, error } = await signUp(form.email.trim(), form.password, form.full_name.trim(), {
        admission_number: form.admission_number,
      });
      if (error) {
        setMessage({ type: 'error', text: friendlySignupError(error.message) });
        return;
      }
      if (data?.session) {
        navigate('/student/pending-verification', { replace: true });
      } else {
        setMessage({
          type: 'success',
          text: 'Account created! Check your email to confirm your address, then sign in.',
        });
      }
    } catch {
      setMessage({ type: 'error', text: 'Could not reach the server. Check your connection and try again.' });
    } finally {
      setLoading(false);
    }
  };

  const field = (id, label, props, error) => (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-dark-700 dark:text-dark-300">{label}</label>
      <input
        id={id}
        className={`input-field ${error ? 'border-red-500' : ''}`}
        aria-invalid={!!error}
        {...props}
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <User className="w-6 h-6 text-nacos-emerald" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Student Registration</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Enter your admission number and full name. If your details need review, you can use
            materials, CBT and complaints while you wait.
          </p>
          {message && <Alert type={message.type} className="mb-6">{message.text}</Alert>}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {field('reg-name', 'Full Name', {
              type: 'text',
              autoComplete: 'name',
              placeholder: 'John Doe',
              value: form.full_name,
              onChange: (e) => setForm({ ...form, full_name: e.target.value }),
            }, errors.full_name)}
            {field('reg-email', 'Email', {
              type: 'email',
              autoComplete: 'email',
              placeholder: 'student@udus.edu.ng',
              value: form.email,
              onChange: (e) => setForm({ ...form, email: e.target.value }),
            }, errors.email)}
            {field('reg-password', 'Password', {
              type: 'password',
              autoComplete: 'new-password',
              placeholder: '••••••••',
              value: form.password,
              onChange: (e) => setForm({ ...form, password: e.target.value }),
            }, errors.password)}
            <div>
              {field('reg-admission', 'UDUS Admission Number', {
                type: 'text',
                inputMode: 'numeric',
                placeholder: 'e.g., 2512106001',
                maxLength: 10,
                value: form.admission_number,
                onChange: (e) => setForm({ ...form, admission_number: e.target.value.replace(/\D/g, '') }),
              }, errors.admission_number)}
              <p className="text-xs text-dark-400 mt-1">
                Format: 2 digits + dept (12101/12106/12107) + 3 digits
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>
          <div className="mt-6 text-center text-sm text-dark-600 dark:text-dark-300">
            Already have an account?{' '}
            <Link to="/login" className="text-nacos-emerald hover:underline font-medium">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
