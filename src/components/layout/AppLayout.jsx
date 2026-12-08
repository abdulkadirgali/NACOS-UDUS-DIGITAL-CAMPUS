import { Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Header from './Header';
import DesktopSidebar from './DesktopSidebar';
import MobileBottomNav from './MobileBottomNav';

export function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 transition-colors duration-200">
      <Header />
      <main className={`min-h-[calc(100vh-4rem)] ${user ? 'pb-20 md:pb-0' : ''}`}>
        <Outlet />
      </main>
      <footer className="px-4 py-6 text-center text-xs text-dark-500 dark:text-dark-400 border-t border-dark-100 dark:border-dark-700">
        © {new Date().getFullYear()} NACOS UDUS — Digital Campus
      </footer>
      {user && <MobileBottomNav />}
    </div>
  );
}

export function PortalLayout() {
  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 transition-colors duration-200">
      <Header />
      <DesktopSidebar />
      <main className="md:ml-72 p-4 md:p-6 lg:p-8 pb-24 md:pb-8 min-h-[calc(100vh-4rem)]">
        <Outlet />
      </main>
      <MobileBottomNav />
    </div>
  );
}
