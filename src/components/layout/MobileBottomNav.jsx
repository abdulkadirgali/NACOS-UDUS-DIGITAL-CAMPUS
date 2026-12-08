import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MoreHorizontal, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { getNavSections, publicLinks } from './navConfig';

export default function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const rbac = useRBAC();
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    setShowMore(false);
  }, [location.pathname]);

  const sections = getNavSections(rbac);
  const all = sections.flatMap((s) => s.items);
  const primary = all.filter((i) => i.mobile).slice(0, 4);
  const secondary = all.filter((i) => !primary.includes(i));

  const isActive = (path) => location.pathname === path;

  const handleSignOut = async () => {
    setShowMore(false);
    await signOut();
    navigate('/', { replace: true });
  };

  const linkClass = 'px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-700 rounded-lg';

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-dark-100 dark:border-dark-700 bg-white/95 dark:bg-dark-900/95 backdrop-blur">
      <div className="flex justify-around items-center h-16 px-2">
        {primary.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-colors ${
                isActive(item.path)
                  ? 'bg-nacos-emerald/10 text-nacos-emerald'
                  : 'text-dark-500 dark:text-dark-400 hover:text-nacos-emerald'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-colors ${
            showMore ? 'bg-nacos-emerald/10 text-nacos-emerald' : 'text-dark-500 dark:text-dark-400'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10px] font-medium">More</span>
        </button>
      </div>

      {showMore && (
        <div className="absolute bottom-[4.5rem] right-2 left-2 max-h-[70vh] overflow-y-auto bg-white dark:bg-dark-800 p-3 rounded-2xl shadow-xl border border-dark-100 dark:border-dark-700">
          <div className="flex flex-col gap-1">
            {secondary.map((item) => (
              <Link key={item.path} to={item.path} className={linkClass}>
                {item.label}
              </Link>
            ))}
            {secondary.length > 0 && <hr className="my-1 border-dark-100 dark:border-dark-700" />}
            {publicLinks.map((item) => (
              <Link key={item.path} to={item.path} className={linkClass}>
                {item.label}
              </Link>
            ))}
            <button onClick={handleSignOut} className={`${linkClass} flex items-center gap-2 text-left`}>
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
