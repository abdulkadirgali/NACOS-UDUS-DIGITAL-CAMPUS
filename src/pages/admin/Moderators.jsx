import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const DEPARTMENTS = { '12101': 'Computer Science', '12106': 'Software Engineering', '12107': 'Cybersecurity' };
const LEVELS = ['100L', '200L', '300L', '400L'];

export default function Moderators() {
  const [moderators, setModerators] = useState([]);
  const [form, setForm] = useState({ email: '', department: '12101', level: '100L' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc('list_cohort_moderators');
    if (rpcError) setError(rpcError.message);
    setModerators(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assign = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const { error: rpcError } = await supabase.rpc('assign_cohort_moderator', {
      p_email: form.email,
      p_department: form.department,
      p_level: form.level,
    });
    setSaving(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice('Class representative assigned. Any previous representative for that cohort was replaced.');
    setForm({ ...form, email: '' });
    load();
  };

  const remove = async (m) => {
    if (!window.confirm(`Remove ${m.full_name} as class representative?`)) return;
    setError('');
    setNotice('');
    const { error: rpcError } = await supabase.rpc('remove_cohort_moderator', { p_user_id: m.user_id });
    if (rpcError) setError(rpcError.message);
    else load();
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Class Representatives</h1>
      <p className="text-dark-600 dark:text-dark-300">
        Each cohort (department + level) has one representative who manages that cohort&apos;s WhatsApp / Telegram links.
      </p>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <form onSubmit={assign} className="card space-y-4">
        <div className="space-y-2">
          <label htmlFor="mod-email" className={label}>Member email (must be an active account)</label>
          <input id="mod-email" type="email" required className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="mod-dept" className={label}>Department</label>
            <select id="mod-dept" className="input-field" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              {Object.entries(DEPARTMENTS).map(([code, name]) => (
                <option key={code} value={code}>{code} — {name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="mod-level" className={label}>Level</label>
            <select id="mod-level" className="input-field" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? 'Assigning...' : 'Assign representative'}
        </button>
      </form>

      <div className="space-y-3">
        {loading ? (
          <div className="flex justify-center py-8"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : moderators.length === 0 ? (
          <div className="card p-6 text-center text-dark-500 dark:text-dark-400">No class representatives yet.</div>
        ) : (
          moderators.map((m) => (
            <div key={m.user_id} className="card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-dark-900 dark:text-white">{m.full_name}</p>
                <p className="text-xs text-dark-500 dark:text-dark-400">
                  {m.email} • {m.department} {DEPARTMENTS[m.department]} • {m.level}
                </p>
              </div>
              <button onClick={() => remove(m)} aria-label={`Remove ${m.full_name}`} className="p-2 text-dark-500 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
