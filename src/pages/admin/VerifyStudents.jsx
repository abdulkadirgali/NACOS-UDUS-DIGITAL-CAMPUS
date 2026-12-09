import { useEffect, useMemo, useState } from 'react';
import { User, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';
import Alert from '../../components/common/Alert';

const TABS = [
  { status: 'pending', label: 'Pending' },
  { status: 'rejected', label: 'Rejected' },
];

export default function VerifyStudents() {
  const { isEnabled, loading: flagsLoading } = useFeatureFlags();
  const [students, setStudents] = useState([]);
  const [tab, setTab] = useState('pending');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .rpc('list_student_verifications')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setStudents(data || []);
        setLoading(false);
      });
  }, []);

  const verify = async (id, approve) => {
    setBusyId(id);
    setError('');
    const status = approve ? 'active' : 'rejected';
    const { error: updateError } = await supabase.rpc('review_student_verification', {
      p_user_id: id,
      p_approve: approve,
    });
    setBusyId(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    // Approved students leave the queue; rejected ones move to the Rejected tab.
    setStudents((prev) =>
      approve ? prev.filter((s) => s.id !== id) : prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
  };

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.status, students.filter((s) => s.status === t.status).length])),
    [students]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter(
      (s) =>
        s.status === tab &&
        (!q ||
          [s.submitted_name, s.roster_name, s.email, s.admission_number].some((v) => (v || '').toLowerCase().includes(q)))
    );
  }, [students, tab, query]);

  if (loading || flagsLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading verification queue...</p>
      </div>
    );
  }

  const verificationOpen = isEnabled('student_verification');

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Student Verification Queue
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Check the submitted details against university records before approving. Class representatives
        can review only their own cohort.
      </p>
      {!verificationOpen && <Alert type="info">Student verification is currently switched off.</Alert>}
      <Alert type="error">{error}</Alert>

      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex gap-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.status}
              role="tab"
              aria-selected={tab === t.status}
              onClick={() => setTab(t.status)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                tab === t.status
                  ? 'bg-nacos-emerald text-white'
                  : 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300'
              }`}
            >
              {t.label} ({counts[t.status]})
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" />
          <input
            className="input-field !pl-9 !py-2 text-sm"
            placeholder="Search name, email or admission no."
            aria-label="Search students"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-dark-500 dark:text-dark-400">
            {query ? 'No students match your search.' : `No ${tab} students.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((student) => (
            <div key={student.id} className="card p-4 flex flex-wrap justify-between items-start gap-3">
              <div className="flex-1 min-w-[14rem]">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-dark-100 dark:bg-dark-700 flex items-center justify-center text-dark-600 dark:text-dark-300">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark-900 dark:text-white">{student.submitted_name}</h3>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">{student.admission_number}</span>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">{student.email}</span>
                  </div>
                  <dl className="grid gap-2 sm:grid-cols-2 text-sm mb-2">
                    <div>
                      <dt className="text-dark-500 dark:text-dark-400">Entered name</dt>
                      <dd className="font-semibold">{student.submitted_name}</dd>
                    </div>
                    <div>
                      <dt className="text-dark-500 dark:text-dark-400">Roster name</dt>
                      <dd className="font-semibold">
                        {student.roster_name || (student.roster_name_at_signup
                          ? `No current entry (previously: ${student.roster_name_at_signup})`
                          : 'No roster entry')}
                      </dd>
                    </div>
                  </dl>
                </div>
                <p className="text-dark-600 dark:text-dark-300 text-sm">
                  Dept: {student.department} • Level: {student.level} • Entry: 20{student.entry_year} • Registered{' '}
                  {new Date(student.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => verify(student.id, true)}
                  disabled={busyId === student.id || !verificationOpen}
                  className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark disabled:opacity-60"
                >
                  Approve
                </button>
                {student.status === 'pending' && (
                  <button
                    onClick={() => verify(student.id, false)}
                    disabled={busyId === student.id || !verificationOpen}
                    className="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm font-semibold hover:bg-red-200 dark:hover:bg-red-800 disabled:opacity-60"
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
