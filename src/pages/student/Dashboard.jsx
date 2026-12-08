import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { GraduationCap, Calendar, FileText, Users, Laptop, ShieldCheck } from 'lucide-react';

const statCards = [
  { label: 'Courses Enrolled', value: '0', icon: GraduationCap, color: 'text-nacos-emerald' },
  { label: 'Weekly CBT Exams', value: '0', icon: Laptop, color: 'text-dark-600 dark:text-dark-300' },
  { label: 'Class Links', value: '0', icon: Users, color: 'text-nacos-gold' },
  { label: 'Pending Complaints', value: '0', icon: ShieldCheck, color: 'text-dark-600 dark:text-dark-300' },
];

export default function Dashboard() {
  const { profile } = useAuth();
  const { canAccessStudentPortal } = useRBAC();

  if (!canAccessStudentPortal) return null;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
            Student Dashboard
          </h1>
          <p className="text-dark-600 dark:text-dark-300">
            Welcome back, {profile?.full_name} ({profile?.admission_number})
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, i) => (
          <div key={i} className="card p-5">
            <div className={`w-10 h-10 rounded-xl bg-${stat.color.replace('text-', 'bg-')}/10 flex items-center justify-center mb-3 ${stat.color}`}>
              {stat.icon}
            </div>
            <div className="text-2xl font-bold text-dark-900 dark:text-white">{stat.value}</div>
            <div className="text-sm text-dark-600 dark:text-dark-300">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Quick Actions</h3>
          <div className="space-y-2">
            <button className="w-full py-3 text-left bg-dark-50 dark:bg-dark-800 rounded-xl text-dark-600 dark:text-dark-300 hover:bg-dark-100 dark:hover:bg-dark-700 transition-colors flex items-center justify-between">
              <span>Build Timetable</span>
              <span>→</span>
            </button>
            <button className="w-full py-3 text-left bg-dark-50 dark:bg-dark-800 rounded-xl text-dark-600 dark:text-dark-300 hover:bg-dark-100 dark:hover:bg-dark-700 transition-colors flex items-center justify-between">
              <span>Calculate CGPA</span>
              <span>→</span>
            </button>
            <button className="w-full py-3 text-left bg-dark-50 dark:bg-dark-800 rounded-xl text-dark-600 dark:text-dark-300 hover:bg-dark-100 dark:hover:bg-dark-700 transition-colors flex items-center justify-between">
              <span>View Class Links</span>
              <span>→</span>
            </button>
            <button className="w-full py-3 text-left bg-dark-50 dark:bg-dark-800 rounded-xl text-dark-600 dark:text-dark-300 hover:bg-dark-100 dark:hover:bg-dark-700 transition-colors flex items-center justify-between">
              <span>CBT Practice</span>
              <span>→</span>
            </button>
          </div>
        </div>
        <div className="card">
          <h3 className="font-bold text-dark-900 dark:text-white mb-4">Your Cohort</h3>
          <p className="text-dark-600 dark:text-dark-300">
            Department: <span className="font-mono font-semibold">{profile?.department}</span><br />
            Level: <span className="font-mono font-semibold">{profile?.level}</span><br />
            Status: <span className={`font-semibold ${profile?.status === 'active' ? 'text-nacos-emerald' : 'text-nacos-gold'}`}>
              {profile?.status}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}