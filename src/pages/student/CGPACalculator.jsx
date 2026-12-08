import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

const GRADE_POINTS = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
const UNITS = [1, 2, 3, 4, 5, 6];

const inputClass =
  'px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald';

let nextId = 1;
const newCourse = () => ({ id: nextId++, code: '', title: '', units: 3, grade: 'A' });

export default function CGPACalculator() {
  const [courses, setCourses] = useState([newCourse()]);

  const update = (id, patch) =>
    setCourses((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id) => setCourses((list) => list.filter((c) => c.id !== id));

  const totalUnits = courses.reduce((sum, c) => sum + Number(c.units), 0);
  const totalPoints = courses.reduce((sum, c) => sum + Number(c.units) * GRADE_POINTS[c.grade], 0);
  const cgpa = totalUnits > 0 ? (totalPoints / totalUnits).toFixed(2) : '0.00';

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        CGPA Calculator (5.0 Scale)
      </h1>
      <div className="card p-6">
        <div className="space-y-4">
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
                className="p-2 text-red-500 hover:text-red-700 dark:hover:text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setCourses((list) => [...list, newCourse()])}
            className="w-full py-3 border-2 border-dashed border-dark-300 dark:border-dark-600 rounded-lg text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800 transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Course
          </button>
        </div>
      </div>
      <div className="card p-6 text-center">
        <div className="text-4xl md:text-6xl font-bold text-nacos-emerald mb-2">{cgpa}</div>
        <div className="text-dark-600 dark:text-dark-300">
          Your CGPA (5.0 Scale) • {totalUnits} total unit{totalUnits === 1 ? '' : 's'}
        </div>
      </div>
    </div>
  );
}
