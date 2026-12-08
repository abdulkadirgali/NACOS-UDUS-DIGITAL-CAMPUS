import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { User, Mail, Lock } from 'lucide-react';

const ADMISSION_REGEX = /^\d{2}(12101|12106|12107)\d{3}$/;

export default function StudentRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    admission_number: '',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const DEPT_MAP = { '12101': 'Computer Science', '12106': 'Software Engineering', '12107': 'Cybersecurity' };

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (!form.email.trim()) e.email = 'Email is required';
    if (!form.password || form.password.length < 6) e.password = 'Password must be at least 6 characters';
    if (!ADMISSION_REGEX.test(form.admission_number)) e.admission_number = 'Invalid UDUS admission number (e.g., 2512106001)';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setMessage('');

    const entryYear = parseInt(form.admission_number.slice(0, 2), 10);
    const deptCode = form.admission_number.slice(2, 5);

    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          full_name: form.full_name,
          admission_number: form.admission_number,
          entry_year: entryYear,
          department: deptCode,
          level: '100L',
        },
      },
    });

    setLoading(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage('Account created! Awaiting admin verification. Redirecting...');
    setTimeout(() => navigate('/student/pending-verification'), 2000);
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-lg mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <User className="w-6 h-6 text-nacos-emerald" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Student Registration</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            NACOS UDUS students only. Valid admission numbers: 12101, 12106, 12107.
          </p>
          {message && (
            <div className={`mb-6 p-3 rounded-lg text-sm ${
              message.includes('error') || message.includes('Invalid') || message.includes('already')
                ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                : 'bg-nacos-emerald/10 text-nacos-emeraldDark'
            }`}>
              {message}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Full Name</label>
              <input
                type="text"
                className={`input-field ${errors.full_name ? 'border-red-500' : ''}`}
                placeholder="John Doe"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
              {errors.full_name && <p className="text-xs text-red-600 mt-1">{errors.full_name}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Email</label>
              <input
                type="email"
                className={`input-field ${errors.email ? 'border-red-500' : ''}`}
                placeholder="student@udus.edu.ng"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Password</label>
              <input
                type="password"
                className={`input-field ${errors.password ? 'border-red-500' : ''}`}
                placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">UDUS Admission Number</label>
              <input
                type="text"
                className={`input-field ${errors.admission_number ? 'border-red-500' : ''}`}
                placeholder="e.g., 2512106001"
                maxLength="10"
                value={form.admission_number}
                onChange={(e) => setForm({ ...form, admission_number: e.target.value.toUpperCase() })}
              />
              {errors.admission_number && <p className="text-xs text-red-600 mt-1">{errors.admission_number}</p>}
              <p className="text-xs text-dark-400 mt-1">
                Format: 2 digits + dept (12101/12106/12107) + 3 digits
              </p>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Register & Await Verification'}
            </button>
          </form>
          <div className="mt-6 text-center text-sm">
            Already have an account?{' '}
            <Link to="/login" className="text-nacos-emerald hover:underline font-medium">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}