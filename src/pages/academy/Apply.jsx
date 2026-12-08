import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const tracks = [
  { slug: 'web-development', name: 'Web Development', desc: 'HTML, CSS, JavaScript, React' },
  { slug: 'mobile-development', name: 'Mobile Development', desc: 'React Native, Flutter' },
  { slug: 'cybersecurity', name: 'Cybersecurity', desc: 'Network security, ethical hacking' },
  { slug: 'data-science', name: 'Data Science', desc: 'Python, ML, data analysis' },
];

const EMPTY = { full_name: '', email: '', phone: '', track_slug: '', learning_goal: '' };

export default function AcademyApply() {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const { error } = await supabase.from('academy_applications').insert({
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      track_slug: form.track_slug,
      learning_goal: form.learning_goal.trim(),
    });

    setLoading(false);
    if (error) {
      setMessage({
        type: 'error',
        text:
          error.code === '23505'
            ? 'An application with this email already exists.'
            : error.message,
      });
      return;
    }
    setForm(EMPTY);
    setMessage({
      type: 'success',
      text: 'Application submitted! Once approved by the NACOS Academy directors, create your account with the same email.',
    });
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-2xl mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <GraduationCap className="w-6 h-6 text-nacos-gold" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Apply to NACOS Academy</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Open to external learners. Verified NACOS UDUS students already have Academy access
            from their portal.
          </p>
          {message && <Alert type={message.type} className="mb-6">{message.text}</Alert>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="ap-name" className={label}>Full Name</label>
              <input id="ap-name" required autoComplete="name" className="input-field w-full" placeholder="John Doe" value={form.full_name} onChange={set('full_name')} />
            </div>
            <div className="space-y-2">
              <label htmlFor="ap-email" className={label}>Email</label>
              <input id="ap-email" type="email" required autoComplete="email" className="input-field w-full" placeholder="john@example.com" value={form.email} onChange={set('email')} />
            </div>
            <div className="space-y-2">
              <label htmlFor="ap-phone" className={label}>Phone / WhatsApp</label>
              <input id="ap-phone" type="tel" required autoComplete="tel" className="input-field w-full" placeholder="+234 800 000 0000" value={form.phone} onChange={set('phone')} />
            </div>
            <div className="space-y-2">
              <label htmlFor="ap-track" className={label}>Choose Track</label>
              <select id="ap-track" required className="input-field w-full" value={form.track_slug} onChange={set('track_slug')}>
                <option value="">Select a track</option>
                {tracks.map((t) => (
                  <option key={t.slug} value={t.slug}>{t.name} — {t.desc}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="ap-goal" className={label}>Learning Goal</label>
              <textarea id="ap-goal" required className="input-field w-full min-h-[100px]" placeholder="What do you hope to achieve?" value={form.learning_goal} onChange={set('learning_goal')} />
            </div>
            <button type="submit" disabled={loading} className="btn-gold w-full disabled:opacity-60">
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-dark-600 dark:text-dark-300">
            Already approved?{' '}
            <Link to="/academy/signup" className="text-nacos-gold hover:underline font-medium">Create your account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
