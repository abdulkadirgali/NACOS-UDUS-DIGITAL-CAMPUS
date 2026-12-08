import { useState } from 'react';

const GRADE_POINTS = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };

export default function CGPACalculator() {
  const [courses, setCourses] = useState([
    { code: '', title: '', units: 3, grade: 'A' },
  ]);

  const addCourse = () => {
    setCourses([...courses, { code: '', title: '', units: 3, grade: 'A' }]);
  };

  const removeCourse = (idx) => {
    setCourses(courses.filter((_, i) => i !== idx));
  };

  const calculate = () => {
    let totalPoints = 0;
    let totalUnits = 0;
    courses.forEach((c) => {
      const units = parseInt(c.units) || 0;
      const points = GRADE_POINTS[c.grade] || 0;
      totalPoints += units * points;
      totalUnits += units;
    });
    return totalUnits > 0 ? (totalPoints / totalUnits).toFixed(2) : '0.00';
  };

  const cgpa = calculate();

  const unitOptions = [1, 2, 3, 4, 5, 6].map((u) => (
    <option key={u} value={u}>
      {u} Unit{u === 1 ? '' : 's'}
    </option>
  ));

  const gradeOptions = Object.entries(GRADE_POINTS).map(([g, p]) => (
    <option key={g} value={g}>
      {g} ({p} pt{p === 1 ? '' : 's'})
    </option>
  ));

  return (
    <div className="space-y-8 max-w-xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        CGPA Calculator (5.0 Scale)
      </h1>
      <div className="card p-6">
        <div className="space-y-4">
          {courses.map((course, idx) => (
            <div key={idx} className="flex gap-3">
              <input
                className="flex-1 px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald"
                placeholder="Course Code"
                value={course.code}
                onChange={(e) => {
                  const nc = [...courses];
                  nc[idx].code = e.target.value;
                  setCourses(nc);
                }}
              />
              <input
                className="flex-2 px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald"
                placeholder="Course Title"
                value={course.title}
                onChange={(e) => {
                  const nc = [...courses];
                  nc[idx].title = e.target.value;
                  setCourses(nc);
                }}
              />
              <select
                className="px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald"
                value={course.units}
                onChange={(e) => {
                  const nc = [...courses];
                  nc[idx].units = e.target.value;
                  setCourses(nc);
                }}>
                {unitOptions}
              </select>
              <select
                className="px-3 py-2 bg-dark-50 dark:bg-dark-800 border border-dark-200 dark:border-dark-600 rounded-lg text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-nacos-emerald"
                value={course.grade}
                onChange={(e) => {
                  const nc = [...courses];
                  nc[idx].grade = e.target.value;
                  setCourses(nc);
                }}>
                {gradeOptions}
              </select>
              <button
                onClick={() => removeCourse(idx)}
                className="p-2 text-red-500 hover:text-red-700 dark:hover:text-red-400">
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addCourse}
            className="w-full py-3 border-2 border-dashed border-dark-300 dark:border-dark-600 rounded-lg text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800 transition-colors text-sm"
          >
            + Add Course
          </button>
        </div>
      </div>
      <div className="card p-6 text-center">
        <div className="text-4xl md:text-6xl font-bold text-nacos-emerald mb-2">
          {cgpa}
        </div>
        <div className="text-dark-600 dark:text-dark-300">Your CGPA (5.0 Scale)</div>
      </div>
    </div>
  );
}