import { useState, useEffect } from 'react';
import { ExternalLink, Send, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function ProjectSubmissionBox({ enrollmentId, moduleId, onApproved }) {
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submission, setSubmission] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('project_submissions')
        .select('*')
        .eq('enrollment_id', enrollmentId)
        .eq('module_id', moduleId)
        .maybeSingle();

      if (cancelled || !data) return;
      setSubmission(data);
      setUrl(data.repo_or_live_url);
      setNotes(data.notes || '');
      if (data.status === 'approved' && onApproved) {
        onApproved(moduleId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enrollmentId, moduleId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const { data, error: upsertError } = await supabase
      .from('project_submissions')
      .upsert(
        {
          enrollment_id: enrollmentId,
          module_id: moduleId,
          repo_or_live_url: url.trim(),
          notes: notes.trim(),
          status: 'pending',
          reviewer_feedback: null,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: 'enrollment_id,module_id' }
      )
      .select()
      .single();

    setSubmitting(false);
    if (upsertError) {
      setError(upsertError.message);
      return;
    }
    setSubmission(data);
  };

  return (
    <div className="pt-4 border-t border-dark-100 dark:border-dark-700 space-y-3">
      <div>
        <h5 className="font-semibold text-sm text-dark-900 dark:text-white">
          Capstone Project Required
        </h5>
        <p className="text-xs text-dark-500 dark:text-dark-400">
          Submit a public GitHub repo, Figma link, or live URL for mentor approval.
        </p>
      </div>

      {submission && (
        <div className="p-3 rounded-lg bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-700 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            {submission.status === 'approved' && (
              <span className="inline-flex items-center gap-1.5 font-medium text-nacos-emerald">
                <CheckCircle className="w-4 h-4" /> Approved
              </span>
            )}
            {submission.status === 'pending' && (
              <span className="inline-flex items-center gap-1.5 font-medium text-nacos-gold">
                <Clock className="w-4 h-4" /> Pending Review
              </span>
            )}
            {submission.status === 'rejected' && (
              <span className="inline-flex items-center gap-1.5 font-medium text-red-500">
                <AlertCircle className="w-4 h-4" /> Needs Revision
              </span>
            )}

            <a
              href={submission.repo_or_live_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-nacos-emerald hover:underline inline-flex items-center gap-1"
            >
              Link <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {submission.status === 'rejected' && submission.reviewer_feedback && (
            <p className="text-red-500">{submission.reviewer_feedback}</p>
          )}
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      {submission?.status !== 'approved' && (
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input
            type="url"
            required
            placeholder="https://github.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="input w-full text-xs"
          />
          <textarea
            rows={2}
            placeholder="Brief note about your project (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input w-full text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full !py-2 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Submitting...' : submission ? 'Resubmit Project' : 'Submit Capstone'}
          </button>
        </form>
      )}
    </div>
  );
}
