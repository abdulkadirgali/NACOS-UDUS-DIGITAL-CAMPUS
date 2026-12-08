import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import Alert from '../../components/common/Alert';

const DEPARTMENTS = { '12101': 'Computer Science', '12106': 'Software Engineering', '12107': 'Cybersecurity' };
const LEVELS = ['100L', '200L', '300L', '400L'];
const HOSTS = {
  whatsapp: ['whatsapp.com'],
  telegram: ['t.me', 'telegram.me', 'telegram.org'],
};

// Accept only https invite links on the platform's own domains.
function validateInvite(platform, url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return 'Enter a full link starting with https://';
  }
  if (parsed.protocol !== 'https:') return 'The link must start with https://';
  const ok = HOSTS[platform].some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
  return ok ? null : `That is not a ${platform} link (expected ${HOSTS[platform].join(' / ')}).`;
}

export default function ClassLinksManager() {
  const { user } = useAuth();
  const { isSuperAdmin, moderatorCohort } = useRBAC();
  const locked = !isSuperAdmin && !!moderatorCohort;

  const [cohort, setCohort] = useState({
    department: moderatorCohort?.department || '12101',
    level: moderatorCohort?.level || '100L',
  });
  const [form, setForm] = useState({ platform: 'whatsapp', invite_url: '' });
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('class_links')
      .select('*')
      .order('department')
      .order('level');
    if (fetchError) setError(fetchError.message);
    setLinks(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const problem = validateInvite(form.platform, form.invite_url.trim());
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    const { error: upsertError } = await supabase.from('class_links').upsert(
      {
        department: cohort.department,
        level: cohort.level,
        platform: form.platform,
        invite_url: form.invite_url.trim(),
        is_active: true,
        created_by: user.id,
      },
      { onConflict: 'department,level,platform' }
    );
    setSaving(false);
    if (upsertError) {
      setError(upsertError.message);
      return;
    }
    setForm({ ...form, invite_url: '' });
    setNotice('Class link saved.');
    load();
  };

  const toggleActive = async (link) => {
    setError('');
    const { error: updateError } = await supabase.from('class_links').update({ is_active: !link.is_active }).eq('id', link.id);
    if (updateError) setError(updateError.message);
    else load();
  };

  const remove = async (link) => {
    if (!window.confirm('Delete this class link?')) return;
    setError('');
    const { error: deleteError } = await supabase.from('class_links').delete().eq('id', link.id);
    if (deleteError) setError(deleteError.message);
    else load();
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Manage Class Links</h1>
      <p className="text-dark-600 dark:text-dark-300">
        {locked
          ? `You manage the links for ${DEPARTMENTS[cohort.department]} ${cohort.level}. Students in that cohort see them on their Class Links page.`
          : 'Set the WhatsApp / Telegram invite for each cohort.'}
      </p>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <form onSubmit={submit} className="card space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label htmlFor="cl-dept" className={label}>Department</label>
            <select id="cl-dept" disabled={locked} className="input-field" value={cohort.department} onChange={(e) => setCohort({ ...cohort, department: e.target.value })}>
              {Object.entries(DEPARTMENTS).map(([code, name]) => (
                <option key={code} value={code}>{code} — {name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="cl-level" className={label}>Level</label>
            <select id="cl-level" disabled={locked} className="input-field" value={cohort.level} onChange={(e) => setCohort({ ...cohort, level: e.target.value })}>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="cl-platform" className={label}>Platform</label>
            <select id="cl-platform" className="input-field" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
              <option value="whatsapp">WhatsApp</option>
              <option value="telegram">Telegram</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="cl-url" className={label}>Invite link</label>
          <input
            id="cl-url"
            required
            type="url"
            className="input-field"
            placeholder={form.platform === 'whatsapp' ? 'https://chat.whatsapp.com/...' : 'https://t.me/...'}
            value={form.invite_url}
            onChange={(e) => setForm({ ...form, invite_url: e.target.value })}
          />
        </div>
        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? 'Saving...' : 'Save link'}
        </button>
        <p className="text-xs text-dark-400">Saving replaces any existing link for the same cohort and platform.</p>
      </form>

      <div className="space-y-3">
        {loading ? (
          <div className="flex justify-center py-8"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : links.length === 0 ? (
          <div className="card p-6 text-center text-dark-500 dark:text-dark-400">No class links yet.</div>
        ) : (
          links.map((l) => (
            <div key={l.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-dark-900 dark:text-white capitalize">
                  {l.platform} • {l.department} {l.level}
                </p>
                <p className="text-xs text-dark-500 dark:text-dark-400 truncate max-w-xs">{l.invite_url}</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toggleActive(l)}
                  className={`px-3 py-1 rounded text-xs font-semibold ${
                    l.is_active ? 'bg-nacos-emerald/10 text-nacos-emerald' : 'bg-dark-100 dark:bg-dark-700 text-dark-500'
                  }`}
                >
                  {l.is_active ? 'Active' : 'Hidden'}
                </button>
                <button onClick={() => remove(l)} aria-label="Delete link" className="p-2 text-dark-500 hover:text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
