import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Save, Award, BookOpen } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

const GRADE_POINTS = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
const UNITS = Array.from({ length: 6 }, (_, i) => i + 1);
const SEMESTERS = [
  '100L - 1st Semester',
  '100L - 2nd Semester',
  '200L - 1st Semester',
  '200L - 2nd Semester',
  '300L - 1st Semester',
  '300L - 2nd Semester',
  '400L - 1st Semester',
  '400L - 2nd Semester',
];

const inputClass =
  'px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald';

let nextId = 1;
const newCourse = () => ({ id: nextId++, code: '', title: '', units: 3, grade: 'A' });

function classifyCGPA(val) {
  const n = Number(val);
  if (n >= 4.5) return 'First Class Honours';
  if (n >= 3.5) return 'Second Class Upper (2:1)';
  if (n >= 2.4) return 'Second Class Lower (2:2)';
  if (n >= 1.5) return 'Third Class Honours';
  if (n >= 1.0) return 'Pass';
  return 'Below Pass Standing';
}

export default function CGPACalculator() {
  const { user } = useAuth();
  const [semester, setSemester] = useState(SEMESTERS[0]);
  const [courses, setCourses] = useState([newCourse()]);
  const [savedRecords, setSavedRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', msg: '' });

  const loadRecords = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('cgpa_records')
      .select('*')
      .eq('user_id', user.id)
      .order('semester_label');

    if (!error && data) {
      setSavedRecords(data);
      const match = data.find((r) => r.semester_label === semester);
      if (match && Array.isArray(match.courses) && match.courses.length > 0) {
        setCourses(match.courses.map((c) => ({ ...c, id: nextId++ })));
      }
    }
  }, [user, semester]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleSemesterChange = (nextSem) => {
    setSemester(nextSem);
    setFeedback({ type: '', msg: '' });
    const existing = savedRecords.find((r) => r.semester_label === nextSem);
    if (existing && Array.isArray(existing.courses) && existing.courses.length > 0) {
      setCourses(existing.courses.map((c) => ({ ...c, id: nextId++ })));
    } else {
      setCourses([newCourse()]);
    }
  };
  const update = (id, patch) =>
    setCourses((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id) => setCourses((list) => list.filter((c) => c.id !== id));

  const totalUnits = courses.reduce((sum, c) => sum + Number(c.units), 0);
  const totalPoints = courses.reduce((sum, c) => sum + Number(c.units) * GRADE_POINTS[c.grade], 0);
  const semesterGpa = totalUnits > 0 ? (totalPoints / totalUnits).toFixed(2) : '0.00';

  const handleSaveSemester = async () => {
    if (!user || totalUnits === 0) return;
    setSaving(true);
    setFeedback({ type: '', msg: '' });

    const cleanCourses = courses.map(({ code, title, units, grade }) => ({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      units: Number(units),
      grade,
    }));

    const { error } = await supabase.from('cgpa_records').upsert(
      {
        user_id: user.id,
        semester_label: semester,
        courses: cleanCourses,
        total_units: totalUnits,
        total_points: totalPoints,
        gpa: Number(semesterGpa),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,semester_label' }
    );

    setSaving(false);
    if (error) {
      setFeedback({ type: 'error', msg: error.message });
      return;
    }
    setFeedback({ type: 'success', msg: `${semester} saved to your academic record.` });
    loadRecords();
  };

  const deleteRecord = async (id) => {
    await supabase.from('cgpa_records').delete().eq('id', id);
    loadRecords();
  };

  // Cumulative CGPA across all saved semesters (replacing current semester live)
  const otherRecords = savedRecords.filter((r) => r.semester_label !== semester);
  const cumUnits = otherRecords.reduce((s, r) => s + r.total_units, 0) + totalUnits;
  const cumPoints = otherRecords.reduce((s, r) => s + r.total_points, 0) + totalPoints;
  const cumulativeCgpa = cumUnits > 0 ? (cumPoints / cumUnits).toFixed(2) : '0.00';

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
            CGPA Calculator (5.0 Scale)
          </h1>
          <p className="text-sm text-dark-600 dark:text-dark-300 mt-1">
            Calculate your semester GPA and save each level to track your cumulative standing.
          </p>
        </div>

        <select
          aria-label="Select Semester"
          className={`${inputClass} font-medium text-sm`}
          value={semester}
          onChange={(e) => handleSemesterChange(e.target.value)}
        >
          {SEMESTERS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {feedback.msg && <Alert type={feedback.type}>{feedback.msg}</Alert>}

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card p-6 text-center">
          <div className="text-xs uppercase tracking-wider font-semibold text-dark-500 mb-1">
            {semester} GPA
          </div>
          <div className="text-4xl font-bold text-dark-900 dark:text-white">{semesterGpa}</div>
          <div className="text-xs text-dark-500 mt-1">{totalUnits} credit units</div>
        </div>

        <div className="card p-6 text-center border-2 border-nacos-emerald/40">
          <div className="text-xs uppercase tracking-wider font-semibold text-nacos-emerald mb-1">
            Cumulative CGPA ({cumUnits} Units)
          </div>
          <div className="text-4xl font-bold text-nacos-emerald">{cumulativeCgpa}</div>
          <div className="text-xs font-medium text-nacos-gold mt-1 inline-flex items-center gap-1">
            <Award className="w-3.5 h-3.5" /> {classifyCGPA(cumulativeCgpa)}
          </div>
        </div>
      </div>

      <div className="card p-6 space-y-4">
        {courses.map((course) => (
          <div key={course.id} className="flex flex-wrap gap-3">
            <input
              className={`${inputClass} flex-1 min-w-[7rem]`}
              placeholder="Course Code"
              aria-label="Course code"
              value={course.code}
              onChange={(e) => update(course.id, { code: e.target.value })}
            />
            <input
              className={`${inputClass} flex-[2] min-w-[10rem]`}
              placeholder="Course Title"
              aria-label="Course title"
              value={course.title}
              onChange={(e) => update(course.id, { title: e.target.value })}
            />
            <select
              className={inputClass}
              aria-label="Units"
              value={course.units}
              onChange={(e) => update(course.id, { units: Number(e.target.value) })}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>{u} Unit{u === 1 ? '' : 's'}</option>
              ))}
            </select>
            <select
              className={inputClass}
              aria-label="Grade"
              value={course.grade}
              onChange={(e) => update(course.id, { grade: e.target.value })}
            >
              {Object.entries(GRADE_POINTS).map(([g, p]) => (
                <option key={g} value={g}>{g} ({p} pt{p === 1 ? '' : 's'})</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => remove(course.id)}
              aria-label="Remove course"
              className="p-2 text-red-500 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => setCourses((list) => [...list, newCourse()])}
            className="flex-1 py-2.5 border-2 border-dashed border-dark-300 dark:border-dark-600 rounded-lg text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800 transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Course
          </button>

          <button
            type="button"
            onClick={handleSaveSemester}
            disabled={saving || totalUnits === 0}
            className="btn-primary !py-2.5 !px-6 text-sm inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Semester'}
          </button>
        </div>
      </div>

      {savedRecords.length > 0 && (
        <div className="card p-6 space-y-3">
          <h2 className="font-bold text-dark-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-nacos-emerald" /> Saved Semesters
          </h2>
          <div className="divide-y divide-dark-100 dark:divide-dark-700">
            {savedRecords.map((rec) => (
              <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleSemesterChange(rec.semester_label)}
                  className="text-left hover:text-nacos-emerald transition"
                >
                  <p className="font-semibold text-sm text-dark-900 dark:text-white">
                    {rec.semester_label}
                  </p>
                  <p className="text-xs text-dark-500">
                    GPA: <span className="font-mono font-bold text-nacos-emerald">{Number(rec.gpa).toFixed(2)}</span> • {rec.total_units} Units
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteRecord(rec.id)}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded"
                  title="Delete saved semester"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
