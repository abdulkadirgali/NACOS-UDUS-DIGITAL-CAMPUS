import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Video, Link as LinkIcon } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const TYPE_ICONS = { pdf: FileText, document: FileText, video: Video, link: LinkIcon };

// Only http(s) links are rendered as clickable anchors.
const safeUrl = (url) => (/^https?:\/\//i.test(url) ? url : null);

export default function Resources() {
  const { profile } = useAuth();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let query = supabase.from('resources').select('*').order('course_code');
    if (profile?.department) query = query.eq('department', profile.department);
    query.then(({ data, error: fetchError }) => {
      if (fetchError) setError(fetchError.message);
      setResources(data || []);
      setLoading(false);
    });
  }, [profile?.department]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Resource Centre
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Study materials for department {profile?.department || '—'}.
      </p>
      <Alert type="error">{error}</Alert>
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        </div>
      ) : resources.length === 0 ? (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
          No resources have been added yet.
        </div>
      ) : (
        <div className="space-y-3">
          {resources.map((r) => {
            const Icon = TYPE_ICONS[r.resource_type] || LinkIcon;
            const href = safeUrl(r.url);
            return (
              <div key={r.id} className="card p-4 flex items-center gap-4">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-nacos-emerald/10 text-nacos-emerald flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-dark-900 dark:text-white truncate">{r.title}</p>
                  <p className="text-xs text-dark-500 dark:text-dark-400">
                    {r.course_code} • {r.level || 'All levels'}
                    {r.semester ? ` • Semester ${r.semester}` : ''}
                  </p>
                  {r.description && (
                    <p className="text-sm text-dark-600 dark:text-dark-300 mt-1">{r.description}</p>
                  )}
                </div>
                {href && (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark flex items-center gap-1"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
