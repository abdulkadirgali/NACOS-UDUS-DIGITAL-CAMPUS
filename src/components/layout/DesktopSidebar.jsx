import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { getNavSections } from './navConfig';

export default function DesktopSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const rbac = useRBAC();
  const sections = getNavSections(rbac);

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const displayName = rbac.profile?.full_name || 'Member';
  const roleLabel = rbac.isSuperAdmin
    ? 'Super Admin'
    : (rbac.role || 'member').replace('_', ' ');

  return (
    <aside className="hidden md:flex md:w-72 flex-col fixed left-0 top-16 h-[calc(100vh-4rem)] border-r border-dark-100 dark:border-dark-700 bg-white dark:bg-dark-900 z-30">
      <nav className="flex-1 px-4 py-4 space-y-6 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className="px-3 text-xs font-semibold text-dark-400 uppercase mb-2">
              {section.title}
            </h3>
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-sm font-medium ${
                    isActive(item.path)
                      ? section.title === 'Administration'
                        ? 'bg-nacos-gold/10 text-nacos-goldDark border border-nacos-gold/20'
                        : 'bg-nacos-emerald/10 text-nacos-emerald border border-nacos-emerald/20'
                      : 'text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-dark-100 dark:border-dark-700">
        <div className="flex items-center gap-3 p-3 bg-dark-50 dark:bg-dark-800 rounded-xl">
          <div className="w-8 h-8 shrink-0 rounded-full bg-nacos-emerald/10 flex items-center justify-center text-nacos-emerald">
            <span className="text-xs font-bold">{displayName.charAt(0).toUpperCase()}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-dark-900 dark:text-white truncate">{displayName}</p>
            <p className="text-xs text-dark-500 dark:text-dark-400 capitalize">{roleLabel}</p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 text-dark-500 hover:text-red-600"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
