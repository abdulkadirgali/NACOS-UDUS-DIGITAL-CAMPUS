import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Clock, MapPin, User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRBAC } from '../../hooks/useRBAC';
import { ALL_COHORTS, DEPARTMENTS, cohortLabel, sameCohort } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EMPTY = { day: 'Monday', time_slot: '', course_code: '', venue: '', lecturer: '' };

export default function Timetable() {
  const { profile, isSuperAdmin, editableCohorts } = useRBAC();

  const ownDepartment = profile?.department;
  const ownLevel = profile?.level;
  const ownCohort = useMemo(
    () => (ownDepartment && ownLevel ? { department: ownDepartment, level: ownLevel } : null),
    [ownDepartment, ownLevel]
  );

  const options = useMemo(() => {
    const list = isSuperAdmin ? ALL_COHORTS : [...(ownCohort ? [ownCohort] : []), ...editableCohorts];
    return list.filter((c, i) => list.findIndex((x) => sameCohort(x, c)) === i);
  }, [isSuperAdmin, ownCohort, editableCohorts]);

  const [cohort, setCohort] = useState(ownCohort || options[0] || null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(!!cohort);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const canEdit = !!cohort && (isSuperAdmin || editableCohorts.some((c) => sameCohort(c, cohort)));
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const load = useCallback(async () => {
    if (!cohort) return;
    const { data, error: fetchError } = await supabase
      .from('timetable_entries')
      .select('*')
      .eq('department', cohort.department)
      .eq('level', cohort.level)
      .order('time_slot');
    if (fetchError) setError(fetchError.message);
    setEntries(data || []);
    setLoading(false);
  }, [cohort]);

  useEffect(() => {
    setLoading(!!cohort);
    load();
  }, [cohort, load]);

  const openAdd = (day = 'Monday') => {
    if (!canEdit) return;
    setForm({ ...EMPTY, day });
    setEditing({});
    setError('');
  };

  const openEdit = (entry) => {
    if (!canEdit) return;
    setForm({
      day: entry.day,
      time_slot: entry.time_slot,
      course_code: entry.course_code,
      venue: entry.venue || '',
      lecturer: entry.lecturer || '',
    });
    setEditing({ existing: entry });
    setError('');
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      department: cohort.department,
      level: cohort.level,
      day: form.day,
      time_slot: form.time_slot.trim(),
      course_code: form.course_code.trim().toUpperCase(),
      venue: form.venue.trim() || null,
      lecturer: form.lecturer.trim() || null,
    };

    const { error: saveError } = editing.existing
      ? await supabase.from('timetable_entries').update(payload).eq('id', editing.existing.id)
      : await supabase.from('timetable_entries').insert(payload);

    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setEditing(null);
    load();
  };

  const clearCell = async () => {
    if (!editing?.existing) return;
    setSaving(true);
    setError('');
    const { error: deleteError } = await supabase
      .from('timetable_entries')
      .delete()
      .eq('id', editing.existing.id);
    setSaving(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setEditing(null);
    load();
  };

  if (!cohort) {
    return (
      <div className="card max-w-md mx-auto p-8 text-center text-dark-600 dark:text-dark-300">
        Your department and level are not set yet, so there is no timetable to show.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
            Class Timetable
          </h1>
          <p className="text-dark-600 dark:text-dark-300">
            {DEPARTMENTS[cohort.department]} • {cohort.level}
            {canEdit ? ' — add or edit any lecture time.' : ' — maintained by your class representative.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {options.length > 1 && (
            <select
              aria-label="Cohort"
              className="input-field !w-auto !py-2 text-sm"
              value={options.findIndex((c) => sameCohort(c, cohort))}
              onChange={(e) => setCohort(options[Number(e.target.value)])}
            >
              {options.map((c, i) => (
                <option key={cohortLabel(c)} value={i}>{cohortLabel(c)}</option>
              ))}
            </select>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => openAdd(DAYS.includes(today) ? today : 'Monday')}
              className="btn-primary !py-2 !px-4 text-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add Lecture
            </button>
          )}
        </div>
      </div>

      <Alert type="error">{error}</Alert>
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {DAYS.map((day) => {
            const dayEntries = entries.filter((e) => e.day === day);
            const isToday = day === today;
            return (
              <div
                key={day}
                className={`card p-5 space-y-3 ${isToday ? 'ring-2 ring-nacos-emerald' : ''}`}
              >
                <div className="flex items-center justify-between border-b border-dark-100 dark:border-dark-700 pb-2.5">
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-dark-900 dark:text-white">{day}</h2>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded-full bg-nacos-emerald/15 text-nacos-emerald text-[11px] font-semibold">
                        Today
                      </span>
                    )}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openAdd(day)}
                      className="text-xs font-medium text-nacos-emerald hover:underline inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  )}
                </div>

                {dayEntries.length === 0 ? (
                  <p className="text-xs text-dark-500 dark:text-dark-400 py-4 text-center">
                    No lectures scheduled.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dayEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-xl bg-nacos-emerald/10 border border-nacos-emerald/20 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-sm text-nacos-emerald">
                            {entry.course_code}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(entry)}
                              className="p-1 rounded hover:bg-nacos-emerald/20 text-nacos-emerald"
                              title="Edit lecture"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs font-mono font-semibold text-dark-800 dark:text-dark-200 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-nacos-emerald shrink-0" />
                          {entry.time_slot}
                        </p>
                        {entry.venue && (
                          <p className="text-xs text-dark-600 dark:text-dark-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                            {entry.venue}
                          </p>
                        )}
                        {entry.lecturer && (
                          <p className="text-xs text-dark-500 dark:text-dark-400 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 shrink-0 opacity-75" />
                            {entry.lecturer}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="card max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-lg text-dark-900 dark:text-white">
              {editing.existing ? 'Edit Lecture' : 'Add Lecture'}
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-dark-600 dark:text-dark-300 mb-1">Day</label>
                <select
                  className="input-field text-sm"
                  value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })}
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-dark-600 dark:text-dark-300 mb-1">
                  Time (Editable)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 9:00 AM - 11:00 AM"
                  value={form.time_slot}
                  onChange={(e) => setForm({ ...form, time_slot: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-600 dark:text-dark-300 mb-1">Course Code</label>
              <input
                type="text"
                required
                placeholder="e.g. CSC 201"
                value={form.course_code}
                onChange={(e) => setForm({ ...form, course_code: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-dark-600 dark:text-dark-300 mb-1">Venue (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. ETF Hall / Lab 2"
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-dark-600 dark:text-dark-300 mb-1">Lecturer (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Musa"
                  value={form.lecturer}
                  onChange={(e) => setForm({ ...form, lecturer: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-2">
              {editing.existing ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={clearCell}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-500/10 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="btn-secondary !px-4 !py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary !px-4 !py-2 text-xs disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Lecture'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
