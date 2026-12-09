import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const DEPARTMENTS = { '12101': 'Computer Science', '12106': 'Software Engineering', '12107': 'Cybersecurity' };

export default function Profile() {
  const { user, profile, officeTitles, updateProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    phone: profile?.phone || '',
  });
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);

  const [passwords, setPasswords] = useState({ password: '', confirm: '' });
  const [changing, setChanging] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState(null);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) {
      setProfileMsg({ type: 'error', text: 'Full name is required.' });
      return;
    }
    setSaving(true);
    setProfileMsg(null);
    const { error } = await updateProfile({
      full_name: form.full_name.trim(),
      phone: form.phone.trim() || null,
    });
    setSaving(false);
    setProfileMsg(
      error ? { type: 'error', text: error.message } : { type: 'success', text: 'Profile updated.' }
    );
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (passwords.password.length < 6) {
      setPasswordMsg({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (passwords.password !== passwords.confirm) {
      setPasswordMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setChanging(true);
    setPasswordMsg(null);
    const { error } = await supabase.auth.updateUser({ password: passwords.password });
    setChanging(false);
    if (error) {
      setPasswordMsg({ type: 'error', text: error.message });
      return;
    }
    setPasswords({ password: '', confirm: '' });
    setPasswordMsg({ type: 'success', text: 'Password changed.' });
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';
  const info = [
    ['Email', profile?.email || user?.email],
    ['Role', (profile?.role_type || '').replace('_', ' ')],
    ...(officeTitles.length ? [['Executive position', officeTitles.join(', ')]] : []),
    ['Status', profile?.status],
    ...(profile?.academic_status ? [['Academic status', profile.academic_status]] : []),
    ...(profile?.admission_number
      ? [
          ['Admission number', profile.admission_number],
          ['Department', `${profile.department} — ${DEPARTMENTS[profile.department] || ''}`],
          ['Level', profile.level],
        ]
      : []),
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">My Profile</h1>

      <div className="card">
        <dl className="grid sm:grid-cols-2 gap-4 text-sm">
          {info.map(([k, v]) => (
            <div key={k}>
              <dt className="text-dark-500 dark:text-dark-400">{k}</dt>
              <dd className="font-semibold text-dark-900 dark:text-white capitalize break-all">{v || '—'}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-dark-400 mt-4">
          Email, role, admission number and level are managed by the NACOS administrators.
          Official roster names cannot be changed here.
        </p>
      </div>

      <form onSubmit={saveProfile} className="card space-y-4">
        <h2 className="font-bold text-dark-900 dark:text-white">Personal details</h2>
        {profileMsg && <Alert type={profileMsg.type}>{profileMsg.text}</Alert>}
        <div className="space-y-2">
          <label htmlFor="pf-name" className={label}>Full name</label>
          <input id="pf-name" required autoComplete="name" className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <label htmlFor="pf-phone" className={label}>Phone / WhatsApp</label>
          <input id="pf-phone" type="tel" autoComplete="tel" className="input-field" placeholder="+234 800 000 0000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>

      <form onSubmit={changePassword} className="card space-y-4">
        <h2 className="font-bold text-dark-900 dark:text-white">Change password</h2>
        {passwordMsg && <Alert type={passwordMsg.type}>{passwordMsg.text}</Alert>}
        <div className="space-y-2">
          <label htmlFor="pf-new" className={label}>New password</label>
          <input id="pf-new" type="password" minLength={6} autoComplete="new-password" className="input-field" value={passwords.password} onChange={(e) => setPasswords({ ...passwords, password: e.target.value })} />
        </div>
        <div className="space-y-2">
          <label htmlFor="pf-confirm" className={label}>Confirm new password</label>
          <input id="pf-confirm" type="password" minLength={6} autoComplete="new-password" className="input-field" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
        </div>
        <button type="submit" disabled={changing || !passwords.password} className="btn-secondary disabled:opacity-60">
          {changing ? 'Updating...' : 'Change password'}
        </button>
      </form>
    </div>
  );
}
