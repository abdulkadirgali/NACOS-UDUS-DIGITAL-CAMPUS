import { useCallback, useEffect, useState } from 'react';
import { Search, Pencil, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRBAC } from '../../hooks/useRBAC';
import { useAuth } from '../../contexts/AuthContext';
import { DEPARTMENTS, LEVELS } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const PAGE_SIZE = 25;
const ROLES = ['student', 'outsider', 'executive', 'moderator', 'super_admin'];
const STATUSES = ['pending', 'active', 'suspended', 'rejected'];
const STATUS_BADGE = {
  active: 'bg-nacos-emerald/10 text-nacos-emerald',
  pending: 'bg-nacos-gold/10 text-nacos-goldDark',
  suspended: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
  rejected: 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300',
};
const pretty = (s) => (s || '').replace('_', ' ');

function EditDialog({ user, isSuperAdmin, onClose, onSaved }) {
  const [form, setForm] = useState({
    full_name: user.full_name || '',
    phone: user.phone || '',
    role_type: user.role_type,
    status: user.status,
    department: user.department || '',
    level: user.level || '',
    admission_number: user.admission_number || '',
    entry_year: user.entry_year ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Directors can only switch students <-> outsiders; super admins can assign any role
  // except super_admin. Executive/moderator roles are normally granted through their own pages.
  const roleLocked = !isSuperAdmin && !['student', 'outsider'].includes(user.role_type);
  const roleOptions = isSuperAdmin
    ? ROLES.filter((r) => r !== 'super_admin' || user.role_type === 'super_admin')
    : ['student', 'outsider'];
  const isSuperAdminTarget = user.role_type === 'super_admin';
  const awaitingReview = user.role_type === 'student' && ['pending', 'rejected'].includes(user.status);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const adm = form.admission_number.trim();
    if (adm && !/^\d{2}(12101|12106|12107)\d{3}$/.test(adm)) {
      setError('Admission number must look like 2512106001 (year + 12101/12106/12107 + 3 digits).');
      return;
    }
    setSaving(true);
    const patch = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim() || null,
      role_type: form.role_type,
      status: form.status,
      department: form.department || null,
      level: form.level || null,
      admission_number: adm || null,
      entry_year: form.entry_year === '' ? null : Number(form.entry_year),
    };
    const { data, error: updateError } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select()
      .single();
    setSaving(false);
    if (updateError) {
      setError(updateError.message.includes('profiles_admission_number_key') ? 'That admission number is already registered.' : updateError.message);
      return;
    }
    const roleBlocked = data.role_type !== patch.role_type;
    onSaved(data, roleBlocked ? 'Saved, but the role change was not permitted for your account.' : 'User updated.');
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="edit-user-title" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card w-full max-w-lg space-y-4 my-auto">
        <div>
          <h2 id="edit-user-title" className="font-bold text-dark-900 dark:text-white">Edit user</h2>
          <p className="text-xs text-dark-500 dark:text-dark-400 font-mono">{user.email}</p>
        </div>
        <Alert type="error">{error}</Alert>
        {isSuperAdminTarget && (
          <Alert type="info">Super Admin accounts can only be edited by their owner.</Alert>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="eu-name" className={label}>Full name</label>
            <input id="eu-name" required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-phone" className={label}>Phone</label>
            <input id="eu-phone" type="tel" className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-role" className={label}>Role</label>
            <select id="eu-role" disabled={roleLocked || isSuperAdminTarget} className="input-field capitalize" value={form.role_type} onChange={(e) => setForm({ ...form, role_type: e.target.value })}>
              {(roleLocked || isSuperAdminTarget ? [user.role_type] : roleOptions).map((r) => (
                <option key={r} value={r}>{pretty(r)}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-status" className={label}>Status</label>
            <select id="eu-status" disabled={isSuperAdminTarget || awaitingReview} className="input-field capitalize" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-dept" className={label}>Department</label>
            <select id="eu-dept" className="input-field" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="">—</option>
              {Object.entries(DEPARTMENTS).map(([code, name]) => (
                <option key={code} value={code}>{code} — {name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-level" className={label}>Level</label>
            <select id="eu-level" className="input-field" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
              <option value="">—</option>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-adm" className={label}>Admission number</label>
            <input id="eu-adm" disabled={awaitingReview} inputMode="numeric" maxLength={10} className="input-field font-mono" value={form.admission_number} onChange={(e) => setForm({ ...form, admission_number: e.target.value.replace(/\D/g, '') })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="eu-year" className={label}>Entry year (YY)</label>
            <input id="eu-year" type="number" min="0" max="99" className="input-field" value={form.entry_year} onChange={(e) => setForm({ ...form, entry_year: e.target.value })} />
          </div>
        </div>
        <p className="text-xs text-dark-400">
          The email address can&apos;t be changed here — it is tied to the user&apos;s login. Changes to role and status are recorded in the audit log.
          {awaitingReview && ' Use the verification queue to review this application.'}
        </p>
        <div className="flex gap-2">
          <button type="submit" disabled={saving || isSuperAdminTarget} className="btn-primary !px-5 !py-2 disabled:opacity-60">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
          <button type="button" onClick={onClose} className="btn-secondary !px-5 !py-2">Cancel</button>
        </div>
      </form>
    </div>
  );
}

export default function Users() {
  const { isSuperAdmin } = useRBAC();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filters, setFilters] = useState({ role: '', status: '', department: '', level: '' });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('profiles').select('*', { count: 'exact' });
    if (filters.role) query = query.eq('role_type', filters.role);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.department) query = query.eq('department', filters.department);
    if (filters.level) query = query.eq('level', filters.level);
    if (debounced) {
      // Strip characters that have meaning in PostgREST filter syntax
      const term = debounced.replace(/[%,()*\\]/g, ' ');
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,admission_number.ilike.%${term}%`);
    }
    const { data, count, error: fetchError } = await query
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (fetchError) setError(fetchError.message);
    setUsers(data || []);
    setTotal(count || 0);
    setLoading(false);
  }, [filters, debounced, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key) => (e) => {
    setFilters({ ...filters, [key]: e.target.value });
    setPage(0);
  };

  const onSaved = (row, message) => {
    setUsers((prev) => prev.map((u) => (u.id === row.id ? row : u)));
    setEditing(null);
    setNotice(message);
  };

  const toggleSuspension = async (target) => {
    const restoring = target.status === 'suspended';
    const action = restoring ? 'restore' : 'suspend';
    if (!window.confirm(`${restoring ? 'Restore' : 'Suspend'} ${target.full_name}'s account?`)) return;
    setError('');
    setNotice('');
    setBusyId(target.id);
    const { data, error: updateError } = await supabase.from('profiles')
      .update({ status: restoring ? 'active' : 'suspended' })
      .eq('id', target.id)
      .select()
      .maybeSingle();
    setBusyId(null);
    if (updateError || !data || data.status !== (restoring ? 'active' : 'suspended')) {
      setError(updateError?.message || `Could not ${action} this account.`);
      return;
    }
    setNotice(`Account ${restoring ? 'restored' : 'suspended'}.`);
    load();
  };

  const deleteAccount = async (target) => {
    if (!window.confirm(`Permanently delete ${target.full_name}'s login and private account records? Shared content remains without attribution. Their roster entry will remain.`)) return;
    if (window.prompt('Type DELETE to permanently delete this account.') !== 'DELETE') return;
    setError('');
    setNotice('');
    setBusyId(target.id);
    const { error: deleteError } = await supabase.rpc('delete_user_account', { p_user_id: target.id });
    setBusyId(null);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setNotice('Account permanently deleted. The student can register again if their roster entry remains.');
    if (users.length === 1 && page > 0) setPage(page - 1);
    else load();
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const select = 'input-field !w-auto !py-2 text-sm capitalize';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">All Users</h1>
        <p className="text-dark-600 dark:text-dark-300">
          Every registered student, executive and Academy learner. {total} match{total === 1 ? '' : 'es'}.
        </p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[14rem]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" />
          <input
            className="input-field !pl-9 !py-2 text-sm"
            placeholder="Search name, email or admission number"
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className={select} aria-label="Role" value={filters.role} onChange={setFilter('role')}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{pretty(r)}</option>)}
        </select>
        <select className={select} aria-label="Status" value={filters.status} onChange={setFilter('status')}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className={select} aria-label="Department" value={filters.department} onChange={setFilter('department')}>
          <option value="">All departments</option>
          {Object.entries(DEPARTMENTS).map(([code, name]) => <option key={code} value={code}>{code} {name}</option>)}
        </select>
        <select className={select} aria-label="Level" value={filters.level} onChange={setFilter('level')}>
          <option value="">All levels</option>
          {LEVELS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>

      <div className="card !p-0 overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[48rem]">
          <thead>
            <tr className="border-b border-dark-100 dark:border-dark-700 text-dark-500 dark:text-dark-400">
              {['Name', 'Admission no.', 'Dept / Level', 'Role', 'Status', ''].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-dark-500">Loading...</td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-dark-500 dark:text-dark-400">No users match.</td></tr>
            )}
            {!loading && users.map((u) => (
              <tr key={u.id} className="border-b border-dark-100 dark:border-dark-700">
                <td className="px-4 py-3">
                  <p className="font-semibold text-dark-900 dark:text-white">{u.full_name}</p>
                  <p className="text-xs text-dark-500 dark:text-dark-400 font-mono">{u.email}</p>
                </td>
                <td className="px-4 py-3 font-mono text-dark-600 dark:text-dark-300">{u.admission_number || '—'}</td>
                <td className="px-4 py-3 text-dark-600 dark:text-dark-300 whitespace-nowrap">{u.department ? `${u.department} • ${u.level || '—'}` : '—'}</td>
                <td className="px-4 py-3 text-dark-600 dark:text-dark-300 capitalize">{pretty(u.role_type)}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs font-semibold capitalize ${STATUS_BADGE[u.status]}`}>{u.status}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => { setNotice(''); setEditing(u); }}
                    aria-label={`Edit ${u.full_name}`}
                    className="p-2 text-dark-500 hover:text-nacos-emerald"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {u.id !== currentUser?.id && u.role_type !== 'super_admin' && (
                    <>
                      {['active', 'suspended'].includes(u.status) && (
                        <button type="button" disabled={busyId === u.id} onClick={() => toggleSuspension(u)}
                          className="px-2 py-2 text-sm text-dark-600 dark:text-dark-300 hover:text-nacos-emerald disabled:opacity-50">
                          {u.status === 'suspended' ? 'Restore' : 'Suspend'}
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button type="button" disabled={busyId === u.id} onClick={() => deleteAccount(u)}
                          className="px-2 py-2 text-sm text-red-600 dark:text-red-400 hover:underline disabled:opacity-50">
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-dark-600 dark:text-dark-300">
        <span>Page {page + 1} of {pages}</span>
        <div className="flex gap-2">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="btn-secondary !px-3 !py-2 disabled:opacity-40" aria-label="Previous page">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} className="btn-secondary !px-3 !py-2 disabled:opacity-40" aria-label="Next page">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {editing && (
        <EditDialog user={editing} isSuperAdmin={isSuperAdmin} onClose={() => setEditing(null)} onSaved={onSaved} />
      )}
    </div>
  );
}
