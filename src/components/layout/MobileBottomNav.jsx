import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  Users,
  Calendar,
  FileText,
  GraduationCap,
  ShieldCheck,
  Laptop,
  MessageCircle,
} from 'lucide-react';

const navItems = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/timetable', label: 'Timetable', icon: Calendar },
  { path: '/cgpa', label: 'CGPA', icon: FileText },
  { path: '/academy/courses', label: 'Academy', icon: GraduationCap },
  { path: '/cbt', label: 'CBT', icon: Laptop },
  { path: '/complaints', label: 'Support', icon: MessageCircle },
];

export default function MobileBottomNav() {
  const location = useLocation();
  const [showMore, setShowMore] = useState(false);

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-dark-100 dark:border-dark-700 bg-white/95 dark:bg-dark-900/95 backdrop-blur">
      <div className="flex justify-around items-center h-16 px-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-colors ${
                isActive(item.path)
                  ? 'bg-nacos-emerald/10 text-nacos-emerald'
                  : 'text-dark-500 dark:text-dark-400 hover:text-nacos-emerald hover:bg-nacos-emerald/5'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </div>

      {showMore && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-white dark:bg-dark-800 p-4 rounded-2xl shadow-xl border border-dark-100 dark:border-dark-700 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex flex-col gap-2">
            <Link
              to="/departments"
              className="px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg"
            >
              Departments
            </Link>
            <Link
              to="/events"
              className="px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg"
            >
              Events
            </Link>
            <Link
              to="/executives"
              className="px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg"
            >
              Executives
            </Link>
            <Link
              to="/verify"
              className="px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg"
            >
              Verify Certificate
            </Link>
            <button
              onClick={() => setShowMore(false)}
              className="px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}