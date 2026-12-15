import { useEffect, useState, useCallback } from 'react';
import { CheckCircle, XCircle, ExternalLink, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../common/Alert';

export default function AdminSubmissionReview() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadSubmissions = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('project_submissions')
      .select(`
        *,
        modules ( title, week_number, courses ( title, track ) ),
        enrollments ( user_id )
      `)
      .order('submitted_at', { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      return;
    }

    const rows = data || [];
    const userIds = [
      ...new Set(rows.map((r) => r.user_id || r.enrollments?.user_id).filter(Boolean)),
    ];
    let profileMap = {};

    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email, level')
        .in('id', userIds);

      for (const p of profs || []) {
        profileMap[p.id] = p;
      }
    }

    setSubmissions(
      rows.map((r) => ({
        ...r,
        studentProfile: profileMap[r.user_id || r.enrollments?.user_id] || null,
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const handleReview = async (sub, status) => {
    setError('');
    setSuccess('');
    const feedback = feedbackMap[sub.id] ?? sub.reviewer_feedback ?? '';

    const { error: updateError } = await supabase
      .from('project_submissions')
      .update({
        status,
        reviewer_feedback: feedback.trim() || null,
        reviewed_by: user?.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', sub.id);

    if (updateError) return setError(updateError.message);
    setSuccess(
      status === 'approved'
        ? 'Approved and published to public Showcase!'
        : 'Submission rejected / removed from public Showcase.'
    );
    loadSubmissions();
  };
  const handleDelete = async (id) => {
    setError('');
    setSuccess('');
    const { error: delError } = await supabase
      .from('project_submissions')
      .delete()
      .eq('id', id);

    if (delError) return setError(delError.message);
    setSuccess('Project permanently removed.');
    loadSubmissions();
  };

  if (loading) {
    return <p className="text-sm text-dark-500 py-8 text-center">Loading submissions...</p>;
  }

  return (
    <div className="space-y-4">
      <Alert type="error">{error}</Alert>
      <Alert type="success">{success}</Alert>

      {submissions.length === 0 ? (
        <div className="card p-8 text-center text-dark-500">
          No project submissions yet.
        </div>
      ) : (
        submissions.map((sub) => {
          const student = sub.studentProfile;
          const mod = sub.modules;
          const title = sub.project_title || mod?.title || 'Student Project';
          const subtitle = sub.project_track
            ? `Showcase Submission • ${sub.project_track}`
            : `${mod?.courses?.title} • Week ${mod?.week_number}`;

          const badge =
            sub.status === 'approved'
              ? 'bg-nacos-emerald/15 text-nacos-emerald'
              : sub.status === 'rejected'
              ? 'bg-red-500/15 text-red-500'
              : 'bg-nacos-gold/15 text-nacos-gold';

          return (
            <div key={sub.id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-dark-900 dark:text-white">{title}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${badge}`}>
                      {sub.status}
                    </span>
                  </div>
                  <p className="text-xs text-dark-500 mt-0.5">
                    By {student?.full_name || 'Student'} {student?.level ? `(${student.level})` : ''} • {subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(sub.id)}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded"
                  title="Delete permanently"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <a
                href={sub.repo_or_live_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-nacos-emerald hover:underline inline-flex items-center gap-1 font-medium"
              >
                Open Project <ExternalLink className="w-3.5 h-3.5" />
              </a>

              {sub.notes && (
                <p className="text-xs text-dark-600 dark:text-dark-300 bg-dark-50 dark:bg-dark-800 p-2.5 rounded">
                  {sub.notes}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Optional feedback for student..."
                  value={feedbackMap[sub.id] ?? sub.reviewer_feedback ?? ''}
                  onChange={(e) => setFeedbackMap({ ...feedbackMap, [sub.id]: e.target.value })}
                  className="input flex-1 text-xs"
                />
                {sub.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handleReview(sub, 'approved')}
                    className="px-3 py-2 rounded-lg bg-nacos-emerald text-white text-xs font-medium inline-flex items-center gap-1 hover:opacity-90"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Accept & Publish
                  </button>
                )}
                {sub.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => handleReview(sub, 'rejected')}
                    className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium inline-flex items-center gap-1 hover:opacity-90"
                  >
                    <XCircle className="w-3.5 h-3.5" /> {sub.status === 'approved' ? 'Remove from Showcase' : 'Deny'}
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
