import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Calendar, FileText, Users, Laptop, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

const quickActions = [
  { to: '/timetable', label: 'Build Timetable', icon: Calendar },
  { to: '/cgpa', label: 'Calculate CGPA', icon: FileText },
  { to: '/class-links', label: 'View Class Links', icon: Users },
  { to: '/cbt', label: 'CBT Practice', icon: Laptop },
];

const count = (query) => query.then(({ count: c }) => c ?? 0);

export default function Dashboard() {
  const { profile, user } = useAuth();
  const [stats, setStats] = useState({ courses: 0, exams: 0, links: 0, tickets: 0 });

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    Promise.all([
      count(supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('user_id', user.id)),
      count(supabase.from('cbt_exams').select('id', { count: 'exact', head: true }).eq('is_active', true)),
      count(supabase.from('class_links').select('id', { count: 'exact', head: true }).eq('is_active', true)),
      count(
        supabase
          .from('complaints')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .in('status', ['open', 'in_progress'])
      ),
    ]).then(([courses, exams, links, tickets]) => {
      if (!cancelled) setStats({ courses, exams, links, tickets });
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const statCards = [
    { label: 'Courses Enrolled', value: stats.courses, icon: GraduationCap, tone: 'text-nacos-emerald bg-nacos-emerald/10' },
    { label: 'Active CBT Exams', value: stats.exams, icon: Laptop, tone: 'text-dark-600 dark:text-dark-300 bg-dark-100 dark:bg-dark-700' },
    { label: 'Class Links', value: stats.links, icon: Users, tone: 'text-nacos-gold bg-nacos-gold/10' },
    { label: 'Open Complaints', value: stats.tickets, icon: ShieldCheck, tone: 'text-dark-600 dark:text-dark-300 bg-dark-100 dark:bg-dark-700' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
          Student Dashboard
        </h1>
        <p className="text-dark-600 dark:text-dark-300">
          Welcome back, {profile?.full_name}
          {profile?.admission_number ? ` (${profile.admission_number})` : ''}
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="card p-5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${stat.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="text-2xl font-bold text-dark-900 dark:text-white">{stat.value}</div>
              <div className="text-sm text-dark-600 dark:text-dark-300">{stat.label}</div>
            </div>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {quickActions.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="w-full py-3 px-4 bg-dark-50 dark:bg-dark-800 rounded-xl text-dark-600 dark:text-dark-300 hover:bg-dark-100 dark:hover:bg-dark-700 transition-colors flex items-center justify-between"
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" /> {label}
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="card">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Your Cohort</h3>
          <p className="text-dark-600 dark:text-dark-300 leading-relaxed">
            Department: <span className="font-mono font-semibold">{profile?.department || '—'}</span><br />
            Level: <span className="font-mono font-semibold">{profile?.level || '—'}</span><br />
            Status:{' '}
            <span className={`font-semibold ${profile?.status === 'active' ? 'text-nacos-emerald' : 'text-nacos-gold'}`}>
              {profile?.status}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
