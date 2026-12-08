import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRBAC } from '../../hooks/useRBAC';
import { ALL_COHORTS, cohortLabel, sameCohort } from '../../lib/constants';
import Alert from '../../components/common/Alert';

export default function CohortTeam() {
  const { isSuperAdmin, canManageModerators, moderatorCohort } = useRBAC();

  // Super admins and the Academic Director manage every cohort; a class rep only their own.
  const cohorts = useMemo(
    () => (isSuperAdmin || canManageModerators ? ALL_COHORTS : moderatorCohort ? [moderatorCohort] : []),
    [isSuperAdmin, canManageModerators, moderatorCohort]
  );
  const [cohort, setCohort] = useState(
    cohorts.find((c) => sameCohort(c, moderatorCohort)) || cohorts[0]
  );
  const [delegates, setDelegates] = useState([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error: rpcError } = await supabase.rpc('list_cohort_delegates', {
      p_department: cohort.department,
      p_level: cohort.level,
    });
    if (rpcError) setError(rpcError.message);
    setDelegates(data || []);
    setLoading(false);
  }, [cohort]);

  useEffect(() => {
    setLoading(true);
    setError('');
    setNotice('');
    load();
  }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const { error: rpcError } = await supabase.rpc('assign_cohort_delegate', {
      p_email: email,
      p_department: cohort.department,
      p_level: cohort.level,
    });
    setSaving(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setEmail('');
    setNotice('Editor added.');
    load();
  };

  const remove = async (d) => {
    if (!window.confirm(`Remove ${d.full_name}'s editing access?`)) return;
    setError('');
    setNotice('');
    const { error: rpcError } = await supabase.rpc('remove_cohort_delegate', {
      p_user_id: d.user_id,
      p_department: cohort.department,
      p_level: cohort.level,
    });
    if (rpcError) setError(rpcError.message);
    else load();
  };

  if (!cohort) return null;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Cohort Team</h1>
      <p className="text-dark-600 dark:text-dark-300">
        People you add here can edit this cohort&apos;s <strong>timetable</strong> and upload <strong>materials</strong>.
        They cannot change class links or add other editors.
      </p>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <form onSubmit={add} className="card space-y-4">
        {cohorts.length > 1 && (
          <div className="space-y-2">
            <label htmlFor="ct-cohort" className="block text-sm font-medium text-dark-700 dark:text-dark-300">Cohort</label>
            <select
              id="ct-cohort"
              className="input-field"
              value={cohorts.findIndex((c) => sameCohort(c, cohort))}
              onChange={(e) => setCohort(cohorts[Number(e.target.value)])}
            >
              {cohorts.map((c, i) => (
                <option key={cohortLabel(c)} value={i}>{cohortLabel(c)}</option>
              ))}
            </select>
          </div>
        )}
        <div className="space-y-2">
          <label htmlFor="ct-email" className="block text-sm font-medium text-dark-700 dark:text-dark-300">
            Member email (active account) for {cohortLabel(cohort)}
          </label>
          <input id="ct-email" type="email" required className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? 'Adding...' : 'Add editor'}
        </button>
      </form>

      <div className="space-y-3">
        {loading ? (
          <div className="flex justify-center py-8"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : delegates.length === 0 ? (
          <div className="card p-6 text-center text-dark-500 dark:text-dark-400">No extra editors for this cohort.</div>
        ) : (
          delegates.map((d) => (
            <div key={d.user_id} className="card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-dark-900 dark:text-white">{d.full_name}</p>
                <p className="text-xs text-dark-500 dark:text-dark-400">{d.email}</p>
              </div>
              <button onClick={() => remove(d)} aria-label={`Remove ${d.full_name}`} className="p-2 text-dark-500 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
