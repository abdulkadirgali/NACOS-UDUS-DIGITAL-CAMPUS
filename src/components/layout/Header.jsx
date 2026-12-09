import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Bell } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';
import { useAuth } from '../../contexts/AuthContext';
import { useRBAC } from '../../hooks/useRBAC';
import { publicLinks } from './navConfig';

function LogoNacos() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-8 w-8 text-nacos-emerald"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  );
}

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { homePath, canUseStudentTools } = useRBAC();

  const isActive = (path) => location.pathname === path;
  const closeMenu = () => setMobileMenuOpen(false);

  const handleSignOut = async () => {
    closeMenu();
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 bg-dark-50 dark:bg-dark-900 border-b border-dark-200 dark:border-dark-700">
      <div className="flex items-center justify-between px-4 lg:px-8 h-16">
        <Link to="/" className="flex items-center gap-2 shrink-0 whitespace-nowrap" onClick={closeMenu}>
          <LogoNacos />
          <span className="font-sans font-bold text-xl tracking-tight text-dark-900 dark:text-white">
            NACOS UDUS
          </span>
        </Link>

        <nav className="hidden xl:flex items-center gap-5">
          {publicLinks.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`text-sm font-medium whitespace-nowrap transition-colors ${
                isActive(item.path)
                  ? 'text-nacos-emerald'
                  : 'text-dark-600 dark:text-dark-300 hover:text-nacos-emerald'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user && canUseStudentTools && (
            <Link to="/notifications" aria-label="Notifications" className="p-2 text-dark-600 dark:text-dark-300 hover:text-nacos-emerald">
              <Bell className="w-5 h-5" />
            </Link>
          )}
          <ThemeToggle />
          <div className="hidden xl:flex items-center gap-2 whitespace-nowrap">
            {user ? (
              <>
                <Link to={homePath} className="btn-primary !px-4 !py-2 text-sm">
                  My Portal
                </Link>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-dark-600 dark:text-dark-300 hover:text-red-600"
                >
                  <LogOut className="w-4 h-4" /> Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-primary !px-4 !py-2 text-sm">
                  Sign in
                </Link>
                <Link to="/academy/apply" className="btn-gold !px-4 !py-2 text-sm">
                  Apply to Academy
                </Link>
              </>
            )}
          </div>
          <button
            className="xl:hidden p-2 rounded-lg bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-white"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="xl:hidden bg-white dark:bg-dark-900 border-b border-dark-100 dark:border-dark-700 max-h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="p-4 space-y-2">
            {publicLinks.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="block px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800 rounded-xl transition-colors"
                onClick={closeMenu}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-4 space-y-2">
              {user ? (
                <>
                  <Link
                    to={homePath}
                    className="block w-full py-3 bg-nacos-emerald text-white text-center rounded-xl font-semibold"
                    onClick={closeMenu}
                  >
                    My Portal
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="block w-full py-3 border border-dark-200 dark:border-dark-600 text-dark-700 dark:text-dark-300 text-center rounded-xl font-semibold"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="block w-full py-3 bg-nacos-emerald text-white text-center rounded-xl font-semibold"
                    onClick={closeMenu}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/student/register"
                    className="block w-full py-3 border border-nacos-emerald text-nacos-emerald text-center rounded-xl font-semibold"
                    onClick={closeMenu}
                  >
                    Student Registration
                  </Link>
                  <Link
                    to="/academy/apply"
                    className="block w-full py-3 bg-nacos-gold text-white text-center rounded-xl font-semibold"
                    onClick={closeMenu}
                  >
                    Apply to Academy
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
