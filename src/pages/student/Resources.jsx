import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Video, Link as LinkIcon, Image, Search, Paperclip, Download } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { LEVELS, DEPARTMENTS } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const TYPE_ICONS = { pdf: FileText, document: FileText, slides: FileText, video: Video, link: LinkIcon, image: Image };
const TYPE_FILTERS = [
  { id: 'all', label: 'All Types' },
  { id: 'docs', label: 'PDF & Docs' },
  { id: 'slides', label: 'Slides' },
  { id: 'video', label: 'Videos' },
  { id: 'link', label: 'Links' },
];

const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : null);

export default function Resources() {
  const { profile } = useAuth();
  const [resources, setResources] = useState([]);
  const [level, setLevel] = useState('all');
  const [semester, setSemester] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile?.level) setLevel(profile.level);
  }, [profile?.level]);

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
    return resources.filter((r) => {
      const matchLevel = level === 'all' || !r.level || r.level === level;
      const matchSem = semester === 'all' || String(r.semester || '') === semester;
      const matchType =
        typeFilter === 'all' ||
        (typeFilter === 'docs' && (r.file_path || ['pdf', 'document'].includes(r.resource_type))) ||
        r.resource_type === typeFilter;
      const matchQuery =
        !q || [r.title, r.course_code, r.description, r.file_name].some((v) => (v || '').toLowerCase().includes(q));
      return matchLevel && matchSem && matchType && matchQuery;
    });
  }, [resources, level, semester, typeFilter, query]);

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
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
          Resource Centre
        </h1>
        <p className="text-dark-600 dark:text-dark-300 mt-1">
          Lecture handouts, slides, and past questions shared by your class representatives and academic team
          {profile?.department ? ` for ${DEPARTMENTS[profile.department] || profile.department}` : ''}.
        </p>
      </div>

      <Alert type="error">{error}</Alert>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[12rem]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" />
            <input
              className="input-field !pl-9 !py-2 text-sm"
              placeholder="Search course code, title, or topic..."
              aria-label="Search resources"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            className="input-field !w-auto !py-2 text-sm"
            aria-label="Level"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="all">All Levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select
            className="input-field !w-auto !py-2 text-sm"
            aria-label="Semester"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          >
            <option value="all">All Semesters</option>
            <option value="1">Semester 1</option>
            <option value="2">Semester 2</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                typeFilter === t.id
                  ? 'bg-nacos-emerald text-white'
                  : 'bg-dark-100 dark:bg-dark-800 text-dark-600 dark:text-dark-300 hover:bg-dark-200 dark:hover:bg-dark-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        </div>
      ) : grouped.length === 0 ? (
        <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
          No study materials match your current filters.
        </div>
      ) : (
        grouped.map(([code, items]) => (
          <section key={code} className="space-y-3">
            <h2 className="font-mono text-sm font-bold text-nacos-emerald">{code}</h2>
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
                      className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {openingId === r.id ? 'Opening...' : 'Download'}
                    </button>
                  ) : (
                    href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-nacos-emeraldDark inline-flex items-center gap-1.5 shrink-0"
                      >
                        Open <ExternalLink className="w-3.5 h-3.5" />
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
