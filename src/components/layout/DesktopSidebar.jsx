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
  Settings,
  ShieldAlert,
  Banknote,
} from 'lucide-react';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: Home },
  { path: '/timetable', label: 'Smart Timetable', icon: Calendar },
  { path: '/cgpa', label: 'CGPA Calculator', icon: FileText },
  { path: '/class-links', label: 'Class Links', icon: Users },
  { path: '/cbt', label: 'CBT Practice', icon: Laptop },
  { path: '/complaints', label: 'Complaints', icon: MessageCircle },
  { path: '/academy/courses', label: 'Academy Courses', icon: GraduationCap },
  { path: '/resources', label: 'Resource Centre', icon: Banknote },
];

const adminItems = [
  { path: '/admin/verify-students', label: 'Verify Students', icon: ShieldCheck },
  { path: '/admin/review-outsiders', label: 'Review Outsiders', icon: ShieldAlert },
  { path: '/admin/executives', label: 'Executive Offices', icon: Users },
  { path: '/admin/feature-flags', label: 'Feature Flags', icon: Settings },
  { path: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
];

export default function DesktopSidebar({ userRole }) {
  const location = useLocation();

  const isActive = (path) => location.pathname === path;
  const isAdminRoute = (path) => path.startsWith('/admin');

  return (
    <aside className="hidden md:flex md:w-72 flex-col fixed left-0 top-0 h-screen border-r border-dark-100 dark:border-dark-700 bg-white dark:bg-dark-900 z-30">
      <div className="p-6 border-b border-dark-100 dark:border-dark-700">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 bg-nacos-emerald rounded-lg flex items-center justify-center">
            <span className="text-white text-xs font-bold">N</span>
          </div>
          <span className="font-display font-bold text-lg tracking-tight">
            NACOS UDUS
          </span>
        </div>
        <p className="text-xs text-dark-500 dark:text-dark-400 uppercase tracking-wider">
          Digital Campus
        </p>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        <h3 className="px-3 text-xs font-semibold text-dark-400 uppercase mb-3">
          Student Portal
        </h3>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-sm font-medium ${
                isActive(item.path)
                  ? 'bg-nacos-emerald/10 text-nacos-emerald border border-nacos-emerald/20'
                  : 'text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}

        {userRole === 'executive' || userRole === 'super_admin' && (
          <>
            <h3 className="px-3 text-xs font-semibold text-dark-400 uppercase mt-6 mb-3">
              Administration
            </h3>
            {adminItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-sm font-medium ${
                    isAdminRoute(location.pathname) && location.pathname.startsWith(item.path.replace('/admin', ''))
                      ? 'bg-nacos-gold/10 text-nacos-goldDark border border-nacos-gold/20'
                      : 'text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className="p-4 border-t border-dark-100 dark:border-dark-700">
        <div className="flex items-center gap-3 p-3 bg-dark-50 dark:bg-dark-800 rounded-xl">
          <div className="w-8 h-8 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold">
            <span className="text-xs font-bold">E</span>
          </div>
          <div>
            <p className="text-sm font-semibold text-dark-900 dark:text-white">
              Executive Office
            </p>
            <p className="text-xs text-dark-500 dark:text-dark-400">
              {userRole || 'Member'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}