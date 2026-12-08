import { useCallback, useEffect, useState } from 'react';
import { Trash2, ExternalLink, Paperclip } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { cohortLabel, sameCohort } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const MAX_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = {
  'application/pdf': 'pdf',
  'image/png': 'image',
  'image/jpeg': 'image',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.ms-powerpoint': 'slides',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'slides',
  'application/vnd.ms-excel': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'text/plain': 'document',
  'application/zip': 'document',
};
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip';
const EMPTY = { title: '', course_code: '', description: '', semester: '', resource_type: 'document', url: '' };

const isHttps = (url) => {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};

export default function Materials() {
  const { user } = useAuth();
  const { materialCohorts, moderatorCohort } = useRBAC();

  const [cohort, setCohort] = useState(
    materialCohorts.find((c) => sameCohort(c, moderatorCohort)) || materialCohorts[0]
  );
  const [mode, setMode] = useState('link');
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('resources')
      .select('*')
      .eq('department', cohort.department)
      .eq('level', cohort.level)
      .order('created_at', { ascending: false });
    if (fetchError) setError(fetchError.message);
    setItems(data || []);
    setLoading(false);
  }, [cohort]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onFile = (e) => {
    const picked = e.target.files?.[0] || null;
    setError('');
    if (picked) {
      if (picked.size > MAX_BYTES) {
        setError('That file is larger than 10 MB. Upload it to Google Drive and add the link instead.');
        e.target.value = '';
        setFile(null);
        return;
      }
      if (!FILE_TYPES[picked.type]) {
        setError('Unsupported file type. Use PDF, Office documents, images, text or zip.');
        e.target.value = '';
        setFile(null);
        return;
      }
      setForm((f) => ({ ...f, resource_type: FILE_TYPES[picked.type], title: f.title || picked.name.replace(/\.[^.]+$/, '') }));
    }
    setFile(picked);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (mode === 'link' && !isHttps(form.url.trim())) {
      setError('Enter a full https:// link (for example a Google Drive share link).');
      return;
    }
    if (mode === 'file' && !file) {
      setError('Choose a file to upload.');
      return;
    }

    setSaving(true);
    const row = {
      title: form.title.trim(),
      course_code: form.course_code.trim().toUpperCase(),
      description: form.description.trim() || null,
      semester: form.semester ? Number(form.semester) : null,
      resource_type: mode === 'link' && form.resource_type === 'document' ? 'link' : form.resource_type,
      department: cohort.department,
      level: cohort.level,
      created_by: user.id,
    };

    let filePath = null;
    if (mode === 'file') {
      const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
      filePath = `${cohort.department}/${cohort.level}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        setSaving(false);
        setError(uploadError.message);
        return;
      }
      Object.assign(row, { file_path: filePath, file_name: file.name, url: null });
    } else {
      row.url = form.url.trim();
    }

    const { error: insertError } = await supabase.from('resources').insert(row);
    if (insertError) {
      // Don't leave an orphaned upload behind
      if (filePath) await supabase.storage.from('materials').remove([filePath]);
      setSaving(false);
      setError(insertError.message);
      return;
    }

    setSaving(false);
    setNotice('Material published.');
    setForm(EMPTY);
    setFile(null);
    e.target.reset?.();
    load();
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    setError('');
    setNotice('');
    const { error: deleteError } = await supabase.from('resources').delete().eq('id', item.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    if (item.file_path) await supabase.storage.from('materials').remove([item.file_path]);
    load();
  };

  if (!cohort) return null;

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Manage Materials</h1>
      <p className="text-dark-600 dark:text-dark-300">
        Share lecture notes, slides and past questions with a cohort. Add a Google Drive / web link, or upload a file (max 10 MB).
      </p>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>

      <form onSubmit={submit} className="card space-y-4">
        {materialCohorts.length > 1 && (
          <div className="space-y-2">
            <label htmlFor="mt-cohort" className={label}>Cohort</label>
            <select
              id="mt-cohort"
              className="input-field"
              value={materialCohorts.findIndex((c) => sameCohort(c, cohort))}
              onChange={(e) => setCohort(materialCohorts[Number(e.target.value)])}
            >
              {materialCohorts.map((c, i) => (
                <option key={cohortLabel(c)} value={i}>{cohortLabel(c)}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex gap-2" role="tablist">
          {[['link', 'Link (Google Drive, YouTube...)'], ['file', 'Upload a file']].map(([key, text]) => (
            <button
              type="button"
              key={key}
              role="tab"
              aria-selected={mode === key}
              onClick={() => setMode(key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${
                mode === key ? 'bg-nacos-emerald text-white' : 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300'
              }`}
            >
              {text}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="mt-title" className={label}>Title</label>
            <input id="mt-title" required className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="mt-code" className={label}>Course code</label>
            <input id="mt-code" required className="input-field" placeholder="CSC 201" value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} />
          </div>
        </div>

        {mode === 'link' ? (
          <div key="link-input" className="space-y-2">
            <label htmlFor="mt-url" className={label}>Link</label>
            <input id="mt-url" required type="url" className="input-field" placeholder="https://drive.google.com/..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            <p className="text-xs text-dark-400">For Google Drive, set sharing to &ldquo;Anyone with the link&rdquo; so students can open it.</p>
          </div>
        ) : (
          <div key="file-input" className="space-y-2">
            <label htmlFor="mt-file" className={label}>File</label>
            <input id="mt-file" type="file" accept={ACCEPT} className="input-field !py-2 text-sm" onChange={onFile} />
            {file && <p className="text-xs text-dark-500">{file.name} — {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="mt-type" className={label}>Type</label>
            <select id="mt-type" className="input-field" value={form.resource_type} onChange={(e) => setForm({ ...form, resource_type: e.target.value })}>
              <option value="document">Document / notes</option>
              <option value="slides">Slides</option>
              <option value="pdf">PDF</option>
              <option value="video">Video</option>
              <option value="image">Image</option>
              <option value="link">Other link</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="mt-sem" className={label}>Semester (optional)</label>
            <select id="mt-sem" className="input-field" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}>
              <option value="">—</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="mt-desc" className={label}>Description (optional)</label>
          <textarea id="mt-desc" className="input-field min-h-[70px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>

        <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">
          {saving ? (mode === 'file' ? 'Uploading...' : 'Saving...') : 'Publish material'}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="font-bold text-dark-900 dark:text-white">Published for {cohortLabel(cohort)}</h2>
        {loading ? (
          <div className="flex justify-center py-8"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : items.length === 0 ? (
          <div className="card p-6 text-center text-dark-500 dark:text-dark-400">Nothing published for this cohort yet.</div>
        ) : (
          items.map((r) => (
            <div key={r.id} className="card p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-dark-900 dark:text-white truncate">{r.title}</p>
                <p className="text-xs text-dark-500 dark:text-dark-400 flex items-center gap-1">
                  {r.file_path ? <Paperclip className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                  {r.course_code} • {r.file_name || r.url}
                </p>
              </div>
              <button onClick={() => remove(r)} aria-label={`Delete ${r.title}`} className="p-2 text-dark-500 hover:text-red-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
