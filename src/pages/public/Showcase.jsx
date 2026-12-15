import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Sparkles, FolderGit2, GraduationCap, Layers, Plus, Send, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

export default function Showcase() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedTrack, setSelectedTrack] = useState('All');
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [track, setTrack] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', msg: '' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc('get_featured_projects');
      if (!cancelled) {
        if (!error && data) setProjects(data);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', msg: '' });

    const { error } = await supabase.from('project_submissions').insert({
      user_id: user.id,
      project_title: title.trim(),
      project_track: track.trim(),
      repo_or_live_url: url.trim(),
      notes: notes.trim() || null,
      status: 'pending',
    });

    setSubmitting(false);
    if (error) {
      setFeedback({ type: 'error', msg: error.message });
      return;
    }

    setTitle('');
    setTrack('');
    setUrl('');
    setNotes('');
    setShowForm(false);
    setFeedback({
      type: 'success',
      msg: 'Project submitted! It will appear on the public Showcase once an admin reviews and approves it.',
    });
  };
  const tracks = ['All', ...new Set(projects.map((p) => p.course_track).filter(Boolean))];
  const filtered =
    selectedTrack === 'All'
      ? projects
      : projects.filter((p) => p.course_track === selectedTrack);

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-nacos-emerald/10 text-nacos-emerald text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          NACOS UDUS Digital Campus
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-dark-900 dark:text-white">
          Student Project Showcase
        </h1>
        <p className="text-dark-600 dark:text-dark-300 text-sm sm:text-base">
          Explore real-world web apps, designs, and software solutions built by UDUS students.
        </p>

        <div className="pt-2">
          {user ? (
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="btn-primary inline-flex items-center gap-2 text-sm"
            >
              {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showForm ? 'Close Form' : 'Submit Your Project'}
            </button>
          ) : (
            <Link to="/login" className="btn-primary inline-block text-sm">
              Sign in to Submit a Project
            </Link>
          )}
        </div>
      </div>

      {feedback.msg && <Alert type={feedback.type}>{feedback.msg}</Alert>}

      {showForm && user && (
        <form onSubmit={handleSubmit} className="card p-6 max-w-xl mx-auto space-y-4">
          <h2 className="font-bold text-lg text-dark-900 dark:text-white">
            Submit Project to Showcase
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Project Title (e.g. UDUS CGPA App)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input text-sm"
            />
            <input
              type="text"
              required
              placeholder="Track (e.g. Web Dev, UI/UX, AI)"
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              className="input text-sm"
            />
          </div>
          <input
            type="url"
            required
            placeholder="GitHub Repo, Figma, or Live URL (https://...)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="input w-full text-sm"
          />
          <textarea
            rows={3}
            required
            placeholder="Describe what your project does and the tools you used..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input w-full text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full inline-flex items-center justify-center gap-2 text-sm"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Send for Admin Review'}
          </button>
        </form>
      )}

      {tracks.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {tracks.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedTrack(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${
                selectedTrack === t
                  ? 'bg-nacos-emerald text-white shadow-sm'
                  : 'bg-dark-100 dark:bg-dark-800 text-dark-600 dark:text-dark-300 hover:bg-dark-200 dark:hover:bg-dark-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="card p-6 h-56 animate-pulse bg-dark-100/50 dark:bg-dark-800/50" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center max-w-md mx-auto space-y-3">
          <FolderGit2 className="w-10 h-10 text-nacos-emerald mx-auto opacity-80" />
          <h2 className="font-semibold text-dark-900 dark:text-white">No Approved Projects Yet</h2>
          <p className="text-sm text-dark-500 dark:text-dark-400">
            Be the first to submit a project! Once approved by an admin, it will appear right here.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const validLink = safeUrl(item.project_url);
            return (
              <div
                key={item.submission_id}
                className="card p-6 flex flex-col justify-between hover:border-nacos-emerald/50 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-nacos-emerald/10 text-nacos-emerald text-xs font-medium">
                      <Layers className="w-3 h-3" />
                      {item.course_track}
                    </span>
                    {item.student_level && (
                      <span className="text-xs font-mono text-nacos-gold font-medium">
                        {item.student_level}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-bold text-lg text-dark-900 dark:text-white line-clamp-1">
                      {item.module_title}
                    </h3>
                    <p className="text-xs text-dark-500 dark:text-dark-400">{item.course_title}</p>
                  </div>

                  <p className="text-sm text-dark-600 dark:text-dark-300 line-clamp-3">
                    {item.project_notes || 'Built by a NACOS UDUS student.'}
                  </p>
                </div>

                <div className="pt-4 mt-5 border-t border-dark-100 dark:border-dark-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GraduationCap className="w-4 h-4 text-dark-400 shrink-0" />
                    <span className="text-xs font-medium text-dark-800 dark:text-dark-200 truncate">
                      {item.student_name}
                    </span>
                  </div>

                  {validLink && (
                    <a
                      href={validLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-nacos-emerald hover:underline shrink-0"
                    >
                      View Project <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
