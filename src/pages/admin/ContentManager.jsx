import { useCallback, useEffect, useState } from 'react';
import { Pin, Trash2, Pencil } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import Alert from '../../components/common/Alert';

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const toIso = (local) => (local ? new Date(local).toISOString() : null);

const EMPTY_ANN = { title: '', content: '', is_pinned: false, expires_at: '', on_behalf_of_office_id: '' };
const EMPTY_EVENT = { title: '', description: '', start_date: '', end_date: '', location: '' };

function useCrud(table, orderBy, ascending) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from(table)
      .select('*')
      .order(orderBy, { ascending });
    if (fetchError) setError(fetchError.message);
    setRows(data || []);
    setLoading(false);
  }, [table, orderBy, ascending]);

  useEffect(() => {
    load();
  }, [load]);

  return { rows, loading, error, setError, load };
}

export default function ContentManager() {
  const { user } = useAuth();
  const { canManageEvents } = useRBAC();
  const [principals, setPrincipals] = useState([]);
  const [principalError, setPrincipalError] = useState('');
  const [tab, setTab] = useState('announcements');
  const announcements = useCrud('announcements', 'created_at', false);
  const events = useCrud('events', 'start_date', true);

  const [annForm, setAnnForm] = useState(EMPTY_ANN);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const current = tab === 'announcements' ? announcements : events;

  useEffect(() => {
    let cancelled = false;
    supabase.rpc('announcement_principals').then(({ data, error }) => {
      if (cancelled) return;
      if (error) setPrincipalError(error.message);
      else setPrincipals(data || []);
    });
    return () => { cancelled = true; };
  }, []);

  const resetForms = () => {
    setEditingId(null);
    setAnnForm(EMPTY_ANN);
    setEventForm(EMPTY_EVENT);
  };

  const switchTab = (next) => {
    setTab(next);
    resetForms();
    setNotice('');
    current.setError('');
  };

  const run = async (action, successMessage) => {
    setSaving(true);
    current.setError('');
    setNotice('');
    const { error } = await action();
    setSaving(false);
    if (error) {
      current.setError(error.message);
      return false;
    }
    setNotice(successMessage);
    await current.load();
    return true;
  };

  const submitAnnouncement = async (e) => {
    e.preventDefault();
    const payload = {
      title: annForm.title.trim(),
      content: annForm.content.trim(),
      is_pinned: annForm.is_pinned,
      expires_at: toIso(annForm.expires_at),
    };
    const ok = await run(
      () =>
        editingId
          ? supabase.from('announcements').update(payload).eq('id', editingId)
          : supabase.from('announcements').insert({
            ...payload, created_by: user.id, on_behalf_of_office_id: annForm.on_behalf_of_office_id || null,
          }),
      editingId ? 'Announcement updated.' : 'Announcement published.'
    );
    if (ok) resetForms();
  };

  const submitEvent = async (e) => {
    e.preventDefault();
    if (eventForm.end_date && new Date(eventForm.end_date) < new Date(eventForm.start_date)) {
      events.setError('The end time must be after the start time.');
      return;
    }
    const payload = {
      title: eventForm.title.trim(),
      description: eventForm.description.trim() || null,
      start_date: toIso(eventForm.start_date),
      end_date: toIso(eventForm.end_date),
      location: eventForm.location.trim() || null,
    };
    const ok = await run(
      () =>
        editingId
          ? supabase.from('events').update(payload).eq('id', editingId)
          : supabase.from('events').insert({ ...payload, created_by: user.id }),
      editingId ? 'Event updated.' : 'Event published.'
    );
    if (ok) resetForms();
  };

  const remove = async (table, id) => {
    if (!window.confirm('Delete this item permanently?')) return;
    await run(() => supabase.from(table).delete().eq('id', id), 'Deleted.');
    if (editingId === id) resetForms();
  };

  const togglePin = (a) =>
    run(() => supabase.from('announcements').update({ is_pinned: !a.is_pinned }).eq('id', a.id), a.is_pinned ? 'Unpinned.' : 'Pinned.');

  const editAnnouncement = (a) => {
    setEditingId(a.id);
    setAnnForm({ title: a.title, content: a.content, is_pinned: a.is_pinned, expires_at: toLocalInput(a.expires_at) });
  };

  const editEvent = (ev) => {
    setEditingId(ev.id);
    setEventForm({
      title: ev.title,
      description: ev.description || '',
      start_date: toLocalInput(ev.start_date),
      end_date: toLocalInput(ev.end_date),
      location: ev.location || '',
    });
  };

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Announcements &amp; Events
      </h1>

      <div className="flex gap-2" role="tablist">
        {[['announcements', 'Announcements'], ...(canManageEvents ? [['events', 'Events']] : [])].map(([key, text]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => switchTab(key)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              tab === key ? 'bg-nacos-emerald text-white' : 'bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-dark-300'
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      <Alert type="error">{current.error}</Alert>
      <Alert type="error">{principalError}</Alert>
      <Alert type="success">{notice}</Alert>

      {tab === 'announcements' ? (
        <form onSubmit={submitAnnouncement} className="card space-y-4">
          <h2 className="font-bold text-dark-900 dark:text-white">{editingId ? 'Edit announcement' : 'New announcement'}</h2>
          <div className="space-y-2">
            <label htmlFor="an-title" className={label}>Title</label>
            <input id="an-title" required maxLength={200} className="input-field" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="an-content" className={label}>Content</label>
            <textarea id="an-content" required maxLength={10000} className="input-field min-h-[120px]" value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} />
          </div>
          {!editingId && principals.length > 0 && (
            <label className={label}>Post as
              <select className="input-field mt-1" value={annForm.on_behalf_of_office_id} onChange={(e) => setAnnForm({ ...annForm, on_behalf_of_office_id: e.target.value })}>
                <option value="">Myself</option>
                {principals.map((principal) => (
                  <option key={principal.office_id} value={principal.office_id}>
                    On behalf of {principal.holder_name}, {principal.office_title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="an-exp" className={label}>Expires (optional)</label>
              <input id="an-exp" type="datetime-local" className="input-field" value={annForm.expires_at} onChange={(e) => setAnnForm({ ...annForm, expires_at: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm text-dark-700 dark:text-dark-300 sm:mt-8">
              <input type="checkbox" checked={annForm.is_pinned} onChange={(e) => setAnnForm({ ...annForm, is_pinned: e.target.checked })} />
              Pin to the top
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{editingId ? 'Save changes' : 'Publish'}</button>
            {editingId && <button type="button" onClick={resetForms} className="btn-secondary">Cancel</button>}
          </div>
        </form>
      ) : (
        <form onSubmit={submitEvent} className="card space-y-4">
          <h2 className="font-bold text-dark-900 dark:text-white">{editingId ? 'Edit event' : 'New event'}</h2>
          <div className="space-y-2">
            <label htmlFor="ev-title" className={label}>Title</label>
            <input id="ev-title" required className="input-field" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} />
          </div>
          <div className="space-y-2">
            <label htmlFor="ev-desc" className={label}>Description</label>
            <textarea id="ev-desc" className="input-field min-h-[90px]" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="ev-start" className={label}>Starts</label>
              <input id="ev-start" type="datetime-local" required className="input-field" value={eventForm.start_date} onChange={(e) => setEventForm({ ...eventForm, start_date: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="ev-end" className={label}>Ends (optional)</label>
              <input id="ev-end" type="datetime-local" className="input-field" value={eventForm.end_date} onChange={(e) => setEventForm({ ...eventForm, end_date: e.target.value })} />
            </div>
          </div>
          <div className="space-y-2">
            <label htmlFor="ev-loc" className={label}>Location</label>
            <input id="ev-loc" className="input-field" value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{editingId ? 'Save changes' : 'Publish'}</button>
            {editingId && <button type="button" onClick={resetForms} className="btn-secondary">Cancel</button>}
          </div>
        </form>
      )}

      <div className="space-y-3">
        {current.loading ? (
          <div className="flex justify-center py-8"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : current.rows.length === 0 ? (
          <div className="card p-6 text-center text-dark-500 dark:text-dark-400">Nothing published yet.</div>
        ) : tab === 'announcements' ? (
          announcements.rows.map((a) => (
            <div key={a.id} className="card p-4 flex justify-between items-start gap-4">
              <div className="min-w-0">
                <h3 className="font-bold text-dark-900 dark:text-white">
                  {a.is_pinned && <Pin className="w-4 h-4 inline mr-1 text-nacos-emerald" />}
                  {a.title}
                </h3>
                <p className="text-sm text-dark-600 dark:text-dark-300 line-clamp-2 whitespace-pre-line">{a.content}</p>
                {a.posted_by_name && <p className="text-xs text-dark-500 mt-1">
                  Posted by {a.posted_by_name}{a.posted_by_title && `, ${a.posted_by_title}`}
                  {a.on_behalf_of_name && ` on behalf of ${a.on_behalf_of_name}, ${a.on_behalf_of_title}`}
                </p>}
                <p className="text-xs text-dark-400 mt-1">
                  {new Date(a.created_at).toLocaleDateString()}
                  {a.expires_at && ` • expires ${new Date(a.expires_at).toLocaleDateString()}`}
                  {a.expires_at && new Date(a.expires_at) < new Date() && ' (expired)'}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => togglePin(a)} aria-label={a.is_pinned ? 'Unpin' : 'Pin'} className="p-2 text-dark-500 hover:text-nacos-emerald"><Pin className="w-4 h-4" /></button>
                <button onClick={() => editAnnouncement(a)} aria-label="Edit" className="p-2 text-dark-500 hover:text-nacos-emerald"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => remove('announcements', a.id)} aria-label="Delete" className="p-2 text-dark-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))
        ) : (
          events.rows.map((ev) => (
            <div key={ev.id} className="card p-4 flex justify-between items-start gap-4">
              <div className="min-w-0">
                <h3 className="font-bold text-dark-900 dark:text-white">{ev.title}</h3>
                <p className="text-xs text-dark-500 dark:text-dark-400">
                  {new Date(ev.start_date).toLocaleString()}
                  {ev.location && ` • ${ev.location}`}
                  {new Date(ev.start_date) < new Date() && ' (past)'}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => editEvent(ev)} aria-label="Edit" className="p-2 text-dark-500 hover:text-nacos-emerald"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => remove('events', ev.id)} aria-label="Delete" className="p-2 text-dark-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
