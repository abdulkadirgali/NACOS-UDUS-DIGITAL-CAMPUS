import { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useFeatureFlags } from '../../hooks/useFeatureFlags';
import Alert from '../../components/common/Alert';

export default function VerifyStudents() {
  const { isEnabled, loading: flagsLoading } = useFeatureFlags();
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('profiles')
      .select('*')
      .eq('role_type', 'student')
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setPending(data || []);
        setLoading(false);
      });
  }, []);

  const verify = async (id, approve) => {
    setBusyId(id);
    setError('');
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ status: approve ? 'active' : 'rejected' })
      .eq('id', id);
    setBusyId(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setPending((prev) => prev.filter((p) => p.id !== id));
  };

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
        Verify new NACOS UDUS student applications.
      </p>
      {!verificationOpen && <Alert type="info">Student verification is currently switched off.</Alert>}
      <Alert type="error">{error}</Alert>
      {pending.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-dark-500 dark:text-dark-400">No pending verifications.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((student) => (
            <div key={student.id} className="card p-4 flex flex-wrap justify-between items-start gap-3">
              <div className="flex-1 min-w-[14rem]">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-dark-100 dark:bg-dark-700 flex items-center justify-center text-dark-600 dark:text-dark-300">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark-900 dark:text-white">{student.full_name}</h3>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">
                      {student.admission_number}
                    </span>
                    <span className="text-xs font-mono text-dark-600 dark:text-dark-300 block">
                      {student.email}
                    </span>
                  </div>
                </div>
                <p className="text-dark-600 dark:text-dark-300 text-sm">
                  Dept: {student.department} • Level: {student.level} • Entry: 20{student.entry_year}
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
                <button
                  onClick={() => verify(student.id, false)}
                  disabled={busyId === student.id || !verificationOpen}
                  className="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm font-semibold hover:bg-red-200 dark:hover:bg-red-800 disabled:opacity-60"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
