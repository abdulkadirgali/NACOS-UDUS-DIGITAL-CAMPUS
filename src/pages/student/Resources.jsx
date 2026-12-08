import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Video, Link as LinkIcon, Image, Search, Paperclip } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { LEVELS, DEPARTMENTS } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const TYPE_ICONS = { pdf: FileText, document: FileText, slides: FileText, video: Video, link: LinkIcon, image: Image };

// Only http(s) links are rendered as clickable anchors.
const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

export default function Resources() {
  const { profile } = useAuth();
  const { canManageMaterials } = useRBAC();
  const [resources, setResources] = useState([]);
  const [level, setLevel] = useState(profile?.level || 'all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let request = supabase.from('resources').select('*').order('course_code');
    if (profile?.department) request = request.eq('department', profile.department);
    request.then(({ data, error: fetchError }) => {
      if (fetchError) setError(fetchError.message);
      setResources(data || []);
      setLoading(false);
    });
  }, [profile?.department]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter(
      (r) =>
        (level === 'all' || !r.level || r.level === level) &&
        (!q || [r.title, r.course_code, r.description].some((v) => (v || '').toLowerCase().includes(q)))
    );
  }, [resources, level, query]);

  const grouped = useMemo(() => {
    const map = new Map();
    visible.forEach((r) => map.set(r.course_code, [...(map.get(r.course_code) || []), r]));
    return [...map.entries()];
  }, [visible]);

  const openFile = async (r) => {
    setOpeningId(r.id);
    setError('');
    const { data, error: signError } = await supabase.storage.from('materials').createSignedUrl(r.file_path, 600);
    setOpeningId(null);
    if (signError || !data?.signedUrl) {
      setError(signError?.message || 'Could not open this file.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Resource Centre</h1>
      <p className="text-dark-600 dark:text-dark-300">
        Materials for your level and all-level materials, shared by your class representatives and the academic team
        {profile?.department ? ` for ${DEPARTMENTS[profile.department] || profile.department}` : ''}.
      </p>
      <Alert type="error">{error}</Alert>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[12rem]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" />
          <input
            className="input-field !pl-9 !py-2 text-sm"
            placeholder="Search title or course code"
            aria-label="Search resources"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {canManageMaterials && (
          <select className="input-field !w-auto !py-2 text-sm" aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">All levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
      ) : grouped.length === 0 ? (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">No resources match.</div>
      ) : (
        grouped.map(([code, items]) => (
          <section key={code} className="space-y-3">
            <h2 className="font-mono text-sm font-semibold text-dark-500 dark:text-dark-400">{code}</h2>
            {items.map((r) => {
              const Icon = r.file_path ? Paperclip : TYPE_ICONS[r.resource_type] || LinkIcon;
              const href = safeUrl(r.url);
              return (
                <div key={r.id} className="card p-4 flex items-center gap-4">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-nacos-emerald/10 text-nacos-emerald flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-dark-900 dark:text-white truncate">{r.title}</p>
                    <p className="text-xs text-dark-500 dark:text-dark-400">
                      {r.level || 'All levels'}
                      {r.semester ? ` • Semester ${r.semester}` : ''}
                      {r.file_name ? ` • ${r.file_name}` : ''}
                    </p>
                    {r.description && <p className="text-sm text-dark-600 dark:text-dark-300 mt-1">{r.description}</p>}
                  </div>
                  {r.file_path ? (
                    <button
                      onClick={() => openFile(r)}
                      disabled={openingId === r.id}
                      className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark disabled:opacity-60"
                    >
                      {openingId === r.id ? 'Opening...' : 'Download'}
                    </button>
                  ) : (
                    href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    )
                  )}
                </div>
              );
            })}
          </section>
        ))
      )}
    </div>
  );
}
