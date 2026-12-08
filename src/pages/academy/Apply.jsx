import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { GraduationCap, Mail, Phone, FileText } from 'lucide-react';

export default function AcademyApply() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    track_slug: '',
    learning_goal: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const tracks = [
    { slug: 'web-dev', name: 'Web Development', desc: 'HTML, CSS, JavaScript, React' },
    { slug: 'mobile-dev', name: 'Mobile Development', desc: 'React Native, Flutter' },
    { slug: 'cybersecurity', name: 'Cybersecurity', desc: 'Network security, ethical hacking' },
    { slug: 'data-science', name: 'Data Science', desc: 'Python, ML, data analysis' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const { error } = await supabase.from('academy_applications').insert({
      full_name: form.full_name,
      email: form.email,
      phone: form.phone,
      track_slug: form.track_slug,
      learning_goal: form.learning_goal,
    });

    setLoading(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage('Application submitted! Awaiting approval from NACOS Academy directors.');
  };

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-2xl mx-auto">
      <div className="card">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-6">
            <GraduationCap className="w-6 h-6 text-nacos-gold" />
            <h2 className="font-bold text-dark-900 dark:text-white text-xl">Apply to NACOS Academy</h2>
          </div>
          <p className="text-dark-600 dark:text-dark-300 mb-6 text-sm">
            Open to verified NACOS UDUS students and approved external learners.
          </p>
          {message && (
            <div className={`mb-6 p-3 rounded-lg text-sm ${
              message.includes('error') ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' : 'bg-nacos-emerald/10 text-nacos-emeraldDark'
            }`}>
              {message}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Full Name</label>
              <input
                type="text"
                className="input-field w-full"
                placeholder="John Doe"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Email</label>
              <input
                type="email"
                className="input-field w-full"
                placeholder="john@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Phone / WhatsApp</label>
              <input
                type="tel"
                className="input-field w-full"
                placeholder="+234 800 000 0000"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Choose Track</label>
              <select
                className="input-field w-full"
                value={form.track_slug}
                onChange={(e) => setForm({ ...form, track_slug: e.target.value })}
              >
                <option value="">Select a track</option>
                {tracks.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name} — {t.desc}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-dark-700 dark:text-dark-300">Learning Goal</label>
              <textarea
                className="input-field w-full min-h-[100px]"
                placeholder="What do you hope to achieve?"
                value={form.learning_goal}
                onChange={(e) => setForm({ ...form, learning_goal: e.target.value })}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-gold w-full disabled:opacity-60"
            >
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}