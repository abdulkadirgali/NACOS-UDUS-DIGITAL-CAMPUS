import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRBAC } from '../../hooks/useRBAC';
import { ALL_COHORTS, DEPARTMENTS, cohortLabel, sameCohort } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS = ['8:00 AM', '10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM'];
const EMPTY = { course_code: '', venue: '', lecturer: '' };

export default function Timetable() {
  const { profile, isSuperAdmin, editableCohorts } = useRBAC();

  const ownDepartment = profile?.department;
  const ownLevel = profile?.level;
  const ownCohort = useMemo(
    () => (ownDepartment && ownLevel ? { department: ownDepartment, level: ownLevel } : null),
    [ownDepartment, ownLevel]
  );

  // Everyone sees their own cohort; editors can also switch to cohorts they manage.
  const options = useMemo(() => {
    const list = isSuperAdmin ? ALL_COHORTS : [...(ownCohort ? [ownCohort] : []), ...editableCohorts];
    return list.filter((c, i) => list.findIndex((x) => sameCohort(x, c)) === i);
  }, [isSuperAdmin, ownCohort, editableCohorts]);

  const [cohort, setCohort] = useState(ownCohort || options[0] || null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(!!cohort);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // { day, slot }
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
      .eq('level', cohort.level);
    if (fetchError) setError(fetchError.message);
    setEntries(data || []);
    setLoading(false);
  }, [cohort]);

  useEffect(() => {
    setLoading(!!cohort);
    load();
  }, [cohort, load]);

  const entryAt = (day, slot) => entries.find((e) => e.day === day && e.time_slot === slot);

  const openCell = (day, slot) => {
    if (!canEdit) return;
    const existing = entryAt(day, slot);
    setForm(existing ? { course_code: existing.course_code, venue: existing.venue || '', lecturer: existing.lecturer || '' } : EMPTY);
    setEditing({ day, slot, existing });
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const { error: upsertError } = await supabase.from('timetable_entries').upsert(
      {
        department: cohort.department,
        level: cohort.level,
        day: editing.day,
        time_slot: editing.slot,
        course_code: form.course_code.trim().toUpperCase(),
        venue: form.venue.trim() || null,
        lecturer: form.lecturer.trim() || null,
      },
      { onConflict: 'department,level,day,time_slot' }
    );
    setSaving(false);
    if (upsertError) {
      setError(upsertError.message);
      return;
    }
    setEditing(null);
    load();
  };

  const clearCell = async () => {
    setSaving(true);
    setError('');
    const { error: deleteError } = await supabase.from('timetable_entries').delete().eq('id', editing.existing.id);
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

  const label = 'block text-sm font-medium text-dark-700 dark:text-dark-300';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Class Timetable</h1>
          <p className="text-dark-600 dark:text-dark-300">
            {DEPARTMENTS[cohort.department]} • {cohort.level}
            {canEdit ? ' — click a slot to edit it.' : ' — maintained by your class representative.'}
          </p>
        </div>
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
      </div>

      <Alert type="error">{error}</Alert>

      <div className="card overflow-x-auto !p-0">
        {loading ? (
          <div className="flex justify-center py-16"><div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" /></div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[40rem]">
            <thead>
              <tr>
                <th className="px-4 py-3 bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300 text-sm font-semibold border-b border-dark-100 dark:border-dark-700">Time</th>
                {DAYS.map((day) => (
                  <th
                    key={day}
                    className={`px-4 py-3 text-sm font-semibold border-b border-dark-100 dark:border-dark-700 text-center ${
                      day === today
                        ? 'bg-nacos-emerald/10 text-nacos-emerald'
                        : 'bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300'
                    }`}
                  >
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SLOTS.map((slot) => (
                <tr key={slot}>
                  <td className="px-4 py-3 text-dark-600 dark:text-dark-300 font-mono text-sm border-b border-dark-100 dark:border-dark-700 whitespace-nowrap">{slot}</td>
                  {DAYS.map((day) => {
                    const entry = entryAt(day, slot);
                    const details = entry && (
                      <span className="block bg-nacos-emerald/10 text-nacos-emerald rounded-lg p-2 text-xs font-medium border border-nacos-emerald/20">
                        <span className="font-bold">{entry.course_code}</span>
                        {entry.venue && <span className="block text-[10px] opacity-80">{entry.venue}</span>}
                        {entry.lecturer && <span className="block text-[10px] opacity-70">{entry.lecturer}</span>}
                      </span>
                    );
                    return (
                      <td key={day} className="px-2 py-2 border-b border-dark-100 dark:border-dark-700 text-center h-24">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => openCell(day, slot)}
                            aria-label={`${entry ? 'Edit' : 'Add'} ${day} ${slot}${entry ? `, ${entry.course_code}` : ''}`}
                            className="w-full min-h-20 rounded-lg hover:bg-dark-100 dark:hover:bg-dark-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-nacos-emerald transition-colors duration-200"
                          >
                            {details || <span className="text-xs text-dark-500 dark:text-dark-300">+ add</span>}
                          </button>
                        ) : details}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={() => setEditing(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card w-full max-w-sm space-y-4">
            <h2 className="font-bold text-dark-900 dark:text-white">{editing.day} • {editing.slot}</h2>
            <div className="space-y-2">
              <label htmlFor="tt-code" className={label}>Course code</label>
              <input id="tt-code" required autoFocus className="input-field" placeholder="CSC 301" value={form.course_code} onChange={(e) => setForm({ ...form, course_code: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="tt-venue" className={label}>Venue</label>
              <input id="tt-venue" className="input-field" placeholder="LT1" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="tt-lect" className={label}>Lecturer (optional)</label>
              <input id="tt-lect" className="input-field" value={form.lecturer} onChange={(e) => setForm({ ...form, lecturer: e.target.value })} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className="btn-primary !px-4 !py-2 disabled:opacity-60">Save</button>
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary !px-4 !py-2">Cancel</button>
              {editing.existing && (
                <button type="button" onClick={clearCell} disabled={saving} className="ml-auto px-3 py-2 text-sm font-semibold text-red-600 hover:underline">
                  Clear slot
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
