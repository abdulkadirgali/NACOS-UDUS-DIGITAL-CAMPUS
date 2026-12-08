import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';

function LogoNacos() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-8 w-8"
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

  const navItems = [
    { path: '/', label: 'Home' },
    { path: '/about', label: 'About' },
    { path: '/departments', label: 'Departments' },
    { path: '/announcements', label: 'Announcements' },
    { path: '/events', label: 'Events' },
    { path: '/executives', label: 'Executives' },
    { path: '/verify', label: 'Verify Cert' },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-dark-900/90 backdrop-blur border-b border-dark-100 dark:border-dark-700">
      <div className="flex items-center justify-between px-4 py-3">
        <Link
          to="/"
          className="flex items-center gap-2"
          onClick={() => setMobileMenuOpen(false)}
        >
          <LogoNacos className="text-nacos-emerald" />
          <span className="font-display font-bold text-xl tracking-tight text-dark-900 dark:text-white">
            NACOS UDUS
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`text-sm font-medium transition-colors ${
                isActive(item.path)
                  ? 'text-nacos-emerald'
                  : 'text-dark-600 dark:text-dark-300 hover:text-nacos-emerald'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <ThemeToggle />
          <Link
            to="/student/register"
            className="btn-primary hidden md:block"
            onClick={() => setMobileMenuOpen(false)}
          >
            Student Portal
          </Link>
          <Link
            to="/academy/apply"
            className="btn-gold hidden md:block"
            onClick={() => setMobileMenuOpen(false)}
          >
            Apply to Academy
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            className="md:hidden p-2 rounded-lg bg-dark-100 dark:bg-dark-700 text-dark-600 dark:text-white"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white dark:bg-dark-900 border-b border-dark-100 dark:border-dark-700">
          <div className="p-4 space-y-3">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="block px-4 py-2 text-dark-600 dark:text-dark-300 hover:bg-dark-50 dark:hover:bg-dark-800 rounded-xl transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-4">
              <Link
                to="/student/register"
                className="block w-full py-3 bg-nacos-emerald text-white text-center rounded-xl font-semibold"
                onClick={() => setMobileMenuOpen(false)}
              >
                Student Portal
              </Link>
              <Link
                to="/academy/apply"
                className="block w-full mt-2 py-3 bg-nacos-gold text-white text-center rounded-xl font-semibold"
                onClick={() => setMobileMenuOpen(false)}
              >
                Apply to Academy
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}