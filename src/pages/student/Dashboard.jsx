import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, FileText, Users, Laptop, BookOpen, Sparkles, Clock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { DEPARTMENTS } from '../../lib/constants';
import Alert from '../../components/common/Alert';

const quickActions = [
  { to: '/timetable', label: 'Class Timetable', icon: Calendar },
  { to: '/cgpa', label: 'Calculate CGPA', icon: FileText },
  { to: '/cbt', label: 'CBT Practice', icon: Laptop },
  { to: '/resources', label: 'Resource Centre', icon: BookOpen },
  { to: '/class-links', label: 'View Class Links', icon: Users },
  { to: '/showcase', label: 'Student Showcase', icon: Sparkles },
];

const count = (query) =>
  query.then(({ count: value, error }) => {
    if (error) throw error;
    return value ?? 0;
  });

export default function Dashboard() {
  const { profile, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [todayClasses, setTodayClasses] = useState([]);
  const [error, setError] = useState('');

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;

    const todayQuery =
      profile?.department && profile?.level
        ? supabase
            .from('timetable_entries')
            .select('id, time_slot, course_code, venue, lecturer')
            .eq('department', profile.department)
            .eq('level', profile.level)
            .eq('day', today)
        : Promise.resolve({ data: [], error: null });

    Promise.all([
      todayQuery,
      count(supabase.from('cbt_exams').select('id', { count: 'exact', head: true }).eq('is_active', true)),
      count(supabase.from('class_links').select('id', { count: 'exact', head: true }).eq('is_active', true)),
      count(
        supabase
          .from('complaints')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .in('status', ['open', 'in_progress'])
      ),
    ])
      .then(([classesRes, exams, links, tickets]) => {
        if (cancelled) return;
        const sorted = (classesRes.data || []).sort((a, b) =>
          a.time_slot.localeCompare(b.time_slot)
        );
        setTodayClasses(sorted);
        setStats({ classesToday: sorted.length, exams, links, tickets });
      })
      .catch(() => {
        if (!cancelled) setError('Dashboard data could not be loaded. Please try again later.');
      });

    return () => {
      cancelled = true;
    };
  }, [user, profile?.department, profile?.level, today]);
  const statCards = [
    { label: `Classes (${today})`, value: stats?.classesToday },
    { label: 'Practice exams', value: stats?.exams },
    { label: 'Class links', value: stats?.links },
    { label: 'Open complaints', value: stats?.tickets },
  ];

  return (
    <div className="space-y-10 max-w-6xl mx-auto">
      <div className="border-b border-dark-200 dark:border-dark-700 pb-8">
        <p className="text-xs uppercase tracking-[0.16em] font-bold text-nacos-emerald mb-3">Student portal</p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight text-dark-900 dark:text-white">
          Your dashboard
        </h1>
        <p className="text-dark-600 dark:text-dark-300 mt-3">
          Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}
          {profile?.admission_number ? ` (${profile.admission_number})` : ''}
        </p>
      </div>

      <Alert type="error">{error}</Alert>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
        {statCards.map((stat) => (
          <div key={stat.label} className="border-t-2 border-nacos-emerald pt-4">
            <div className="font-display text-3xl text-dark-900 dark:text-white">{stat.value ?? '—'}</div>
            <div className="text-sm text-dark-600 dark:text-dark-300 mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-[1.4fr_1fr] gap-10 md:gap-16">
        <section>
          <h2 className="font-display text-2xl text-dark-900 dark:text-white mb-4">Get to work</h2>
          <div>
            {quickActions.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="w-full py-4 border-b border-dark-200 dark:border-dark-700 text-dark-700 dark:text-dark-300 hover:text-nacos-emerald transition-colors duration-200 flex items-center justify-between"
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" /> {label}
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>

        <div className="space-y-8">
          <section className="border-t border-dark-200 dark:border-dark-700 pt-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl text-dark-900 dark:text-white">Today&apos;s schedule</h2>
              <Link to="/timetable" className="text-xs font-semibold text-nacos-emerald hover:underline">
                Full week →
              </Link>
            </div>
            {todayClasses.length === 0 ? (
              <p className="text-sm text-dark-500 dark:text-dark-400">
                No classes scheduled for {today}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {todayClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="p-3 rounded-xl bg-dark-100/70 dark:bg-dark-800/70 border border-dark-200 dark:border-dark-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-sm text-dark-900 dark:text-white">{cls.course_code}</p>
                      <p className="text-xs text-dark-500 dark:text-dark-400">
                        {[cls.venue, cls.lecturer].filter(Boolean).join(' • ') || 'Venue TBA'}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-nacos-emerald shrink-0">
                      <Clock className="w-3.5 h-3.5" /> {cls.time_slot}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="border-t border-dark-200 dark:border-dark-700 pt-5">
            <h2 className="font-display text-2xl text-dark-900 dark:text-white mb-4">Your cohort</h2>
            <p className="text-dark-600 dark:text-dark-300 leading-relaxed text-sm">
              Department:{' '}
              <span className="font-semibold text-dark-900 dark:text-white">
                {DEPARTMENTS[profile?.department] || profile?.department || '—'}
              </span>
              <br />
              Level: <span className="font-mono font-semibold">{profile?.level || '—'}</span>
              <br />
              Status:{' '}
              <span className={`font-semibold ${profile?.status === 'active' ? 'text-nacos-emerald' : 'text-nacos-gold'}`}>
                {profile?.status}
              </span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
