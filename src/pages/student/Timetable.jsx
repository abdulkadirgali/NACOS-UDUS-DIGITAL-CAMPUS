import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const times = ['8:00 AM', '10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM'];

export default function Timetable() {
  const { user } = useAuth();
  const storageKey = `nacos-timetable-${user?.id || 'guest'}`;
  const [timetable, setTimetable] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(timetable));
  }, [storageKey, timetable]);

  const addClass = (day, time) => {
    const key = `${day}-${time}`;
    const existing = timetable[key];
    if (existing && window.confirm(`Remove ${existing.title} from ${day} ${time}?`)) {
      const { [key]: _removed, ...rest } = timetable;
      setTimetable(rest);
      return;
    }
    if (existing) return;
    const title = window.prompt('Enter course code (e.g., CSC 301):')?.trim();
    if (!title) return;
    const venue = window.prompt('Enter venue (e.g., LT1):')?.trim();
    if (!venue) return;
    setTimetable({ ...timetable, [key]: { title, venue } });
  };

  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Smart Timetable
      </h1>
      <div className="card overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr>
              <th className="px-4 py-3 bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300 text-sm font-semibold border-b border-dark-100 dark:border-dark-700">
                Time
              </th>
              {days.map((day) => (
                <th key={day} className="px-4 py-3 bg-dark-50 dark:bg-dark-800 text-dark-600 dark:text-dark-300 text-sm font-semibold border-b border-dark-100 dark:border-dark-700 text-center">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {times.map((time) => (
              <tr key={time}>
                <td className="px-4 py-4 text-dark-600 dark:text-dark-300 font-mono border-b border-dark-100 dark:border-dark-700">
                  {time}
                </td>
                {days.map((day) => (
                  <td
                    key={day}
                    className="px-4 py-4 border-b border-dark-100 dark:border-dark-700 text-center h-24 relative group cursor-pointer"
                    onClick={() => addClass(day, time)}
                  >
                    {timetable[`${day}-${time}`] ? (
                      <div className="bg-nacos-emerald/10 text-nacos-emerald rounded-lg p-2 text-xs font-medium border border-nacos-emerald/20">
                        {timetable[`${day}-${time}`].title}<br />
                        <span className="text-[10px] opacity-70">{timetable[`${day}-${time}`].venue}</span>
                      </div>
                    ) : (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-dark-400">
                        Click to add class
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}