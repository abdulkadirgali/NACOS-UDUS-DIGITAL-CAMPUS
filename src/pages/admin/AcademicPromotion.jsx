import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const PAGE_SIZE = 25;

export default function AcademicPromotion() {
  const [preview, setPreview] = useState(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: fetchError } = await supabase.rpc('preview_academic_promotion', { p_offset: page * PAGE_SIZE });
    if (fetchError) setError(fetchError.message);
    else setPreview(data);
    setLoading(false);
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const run = async () => {
    const confirmed = window.confirm(
      `Promote the eligible students for ${preview.academic_year}/${preview.academic_year + 1}? ` +
      'This graduates eligible 400L students and clears all class-rep and delegate assignments. This cannot be repeated this year.'
    );
    if (!confirmed) return;
    setRunning(true);
    setError('');
    setNotice('');
    const { data, error: runError } = await supabase.rpc('run_academic_promotion', {
      p_academic_year: preview.academic_year,
      p_revision: preview.revision,
    });
    setRunning(false);
    if (runError) {
      setError(runError.message);
      return;
    }
    setNotice(`Promoted ${data.promoted} students and marked ${data.graduated} as graduated.`);
    setPage(0);
    await load();
  };

  const total = preview ? preview.to_200 + preview.to_300 + preview.to_400 + preview.graduating : 0;
  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl font-bold">Academic promotion</h1>
      <p className="text-sm text-dark-600 dark:text-dark-300">
        Review eligible active, pending and suspended accounts. New intake and accounts created in the
        current academic year are excluded because their level is calculated at registration. Rejected
        accounts and accounts without an entry year are excluded.
      </p>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>
      {loading && !preview ? <p>Loading preview...</p> : preview && (
        <>
          <div className="card space-y-3">
            <h2 className="font-semibold">{preview.academic_year}/{preview.academic_year + 1} academic year</h2>
            {!preview.already_run && <p className="text-sm">
              100L → 200L: {preview.to_200} · 200L → 300L: {preview.to_300} ·
              300L → 400L: {preview.to_400} · 400L → graduated: {preview.graduating}
            </p>}
            {!preview.already_run && <p className="text-sm">
              {preview.representatives_to_clear} class-rep and {preview.delegates_to_clear} delegate assignments
              will be cleared. Graduated students keep portal access.
            </p>}
            {preview.already_run ? <p className="text-sm font-semibold">Promotion has already run for this academic year.</p> : (
              <button className="btn-primary disabled:opacity-50" onClick={run} disabled={running || total === 0 || loading || !!error}>
                {running ? 'Promoting...' : 'Confirm annual promotion'}
              </button>
            )}
          </div>
          {!preview.already_run && <div className="card overflow-x-auto">
            <h2 className="font-semibold mb-3">Eligible students ({total})</h2>
            <table className="w-full text-left text-sm min-w-[35rem]">
              <thead><tr>{['Name', 'Admission number', 'Department', 'Current', 'Account'].map((title) => <th key={title} className="p-2">{title}</th>)}</tr></thead>
              <tbody>
                {preview.candidates.map((student) => (
                  <tr key={student.id} className="border-t border-dark-100 dark:border-dark-700">
                    <td className="p-2">{student.full_name}</td><td className="p-2">{student.admission_number || 'Pending'}</td>
                    <td className="p-2">{student.department || '—'}</td><td className="p-2">{student.level}</td><td className="p-2">{student.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-3 mt-4">
              <button className="btn-secondary !py-1" disabled={page === 0 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <span className="text-sm self-center">Page {page + 1}</span>
              <button className="btn-secondary !py-1" disabled={(page + 1) * PAGE_SIZE >= total || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>}
        </>
      )}
    </div>
  );
}
