import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Sparkles, FolderGit2, GraduationCap, Layers } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

export default function Showcase() {
  const [projects, setProjects] = useState([]);
  const [selectedTrack, setSelectedTrack] = useState('All');
  const [loading, setLoading] = useState(true);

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
          NACOS UDUS Digital Academy
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-dark-900 dark:text-white">
          Student Project Showcase
        </h1>
        <p className="text-dark-600 dark:text-dark-300 text-sm sm:text-base">
          Explore real-world web apps, designs, and software solutions built by UDUS students during their Academy capstone tracks.
        </p>
      </div>

      {tracks.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {tracks.map((track) => (
            <button
              key={track}
              type="button"
              onClick={() => setSelectedTrack(track)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${
                selectedTrack === track
                  ? 'bg-nacos-emerald text-white shadow-sm'
                  : 'bg-dark-100 dark:bg-dark-800 text-dark-600 dark:text-dark-300 hover:bg-dark-200 dark:hover:bg-dark-700'
              }`}
            >
              {track}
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
          <h2 className="font-semibold text-dark-900 dark:text-white">No Featured Projects Yet</h2>
          <p className="text-sm text-dark-500 dark:text-dark-400">
            Capstone projects from the current cohort will appear here once reviewed and featured by Academy mentors.
          </p>
          <Link to="/academy/apply" className="btn-primary inline-block text-sm mt-2">
            Join the Academy
          </Link>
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
                    {item.project_notes || 'Completed capstone project for the NACOS UDUS Digital Academy.'}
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
