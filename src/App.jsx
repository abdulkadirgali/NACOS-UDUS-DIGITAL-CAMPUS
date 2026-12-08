import React, { useState, useEffect, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useRBAC } from './hooks/useRBAC';
import Header from './components/layout/Header';
import MobileBottomNav from './components/layout/MobileBottomNav';
import DesktopSidebar from './components/layout/DesktopSidebar';
import ProtectedRoute, { StudentOnly, AcademyAccess, AdminOnly, SuperAdminOnly } from './components/common/ProtectedRoute';
import SkeletonLoader, { SkeletonCard } from './components/common/SkeletonLoader';

const Home = React.lazy(() => import('./pages/public/Home'));
const About = React.lazy(() => import('./pages/public/About'));
const Departments = React.lazy(() => import('./pages/public/Departments'));
const Announcements = React.lazy(() => import('./pages/public/Announcements'));
const Events = React.lazy(() => import('./pages/public/Events'));
const ExecutiveDirectory = React.lazy(() => import('./pages/public/ExecutiveDirectory'));
const VerifyCertificate = React.lazy(() => import('./pages/public/VerifyCertificate'));

const StudentRegister = React.lazy(() => import('./pages/student/Register'));
const StudentLogin = React.lazy(() => import('./pages/student/Login'));
const PendingVerification = React.lazy(() => import('./pages/student/PendingVerification'));
const StudentDashboard = React.lazy(() => import('./pages/student/Dashboard'));
const Timetable = React.lazy(() => import('./pages/student/Timetable'));
const CGPACalculator = React.lazy(() => import('./pages/student/CGPACalculator'));
const ClassLinks = React.lazy(() => import('./pages/student/ClassLinks'));
const Complaints = React.lazy(() => import('./pages/student/Complaints'));
const CBT = React.lazy(() => import('./pages/student/CBT'));

const AcademyApply = React.lazy(() => import('./pages/academy/Apply'));
const AcademyCourses = React.lazy(() => import('./pages/academy/Courses'));
const CourseDetail = React.lazy(() => import('./pages/academy/CourseDetail'));
const AcademyLeaderboard = React.lazy(() => import('./pages/academy/Leaderboard'));
const AcademyCertificates = React.lazy(() => import('./pages/academy/Certificates'));

const AdminVerifyStudents = React.lazy(() => import('./pages/admin/VerifyStudents'));
const AdminReviewOutsiders = React.lazy(() => import('./pages/admin/ReviewOutsiders'));
const AdminExecutiveManager = React.lazy(() => import('./pages/admin/ExecutiveManager'));
const AdminFeatureFlags = React.lazy(() => import('./pages/admin/FeatureFlags'));
const AdminAuditLogs = React.lazy(() => import('./pages/admin/AuditLogs'));

function Layout({ children }) {
  const { profile, user } = useAuth();
  const { role } = useRBAC();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isMobile = window.innerWidth < 768;
  const showSidebar = !isMobile || sidebarOpen;

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="min-h-screen bg-dark-50 dark:bg-dark-900 transition-colors duration-300">
      <Header />
      {showSidebar ? (
        <div className="flex md:ml-72">
          <DesktopSidebar userRole={profile?.role_type} />
          <main className="flex-1 p-4 md:p-6 lg:p-8 min-h-[calc(100vh-64px)]">
            {children}
          </main>
          {isMobile && sidebarOpen && (
            <div className="fixed inset-0 bg-black/50 z-[50] md:hidden onClick={() => setSidebarOpen(false)}" />
          )}
        </div>
      ) : (
        <main className="flex-1 p-4 md:p-6 min-h-[calc(100vh-64px)]">
          {children}
        </main>
      )}
      <MobileBottomNav />
    </div>
  );
}

function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-dark-50 dark:bg-dark-900">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-nacos-emerald animate-pulse" />
          <p className="text-dark-600 dark:text-dark-300">Loading NACOS UDUS...</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<SkeletonLoader className="flex h-screen items-center justify-center" />}>
      <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/departments" element={<Departments />} />
      <Route path="/announcements" element={<Announcements />} />
      <Route path="/events" element={<Events />} />
      <Route path="/executives" element={<ExecutiveDirectory />} />
      <Route path="/verify/:code" element={<VerifyCertificate />} />

      <Route path="/student/register" element={<StudentRegister />} />
      <Route path="/student/login" element={<StudentLogin />} />
      <Route path="/login" element={<StudentLogin />} />
      <Route path="/student/pending-verification" element={<PendingVerification />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <StudentDashboard />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/timetable"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <Timetable />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cgpa"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <CGPACalculator />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/class-links"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <ClassLinks />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/complaints"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <Complaints />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cbt"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <CBT />
            </StudentOnly>
          </ProtectedRoute>
        }
      />
      <Route
        path="/resources"
        element={
          <ProtectedRoute>
            <StudentOnly>
              <Navigate to="/resources" replace />
            </StudentOnly>
          </ProtectedRoute>
        }
      />

      <Route path="/academy/apply" element={<AcademyApply />} />
      <Route
        path="/academy/courses"
        element={
          <ProtectedRoute>
            <AcademyAccess>
              <AcademyCourses />
            </AcademyAccess>
          </ProtectedRoute>
        }
      />
      <Route
        path="/academy/courses/:courseId"
        element={
          <ProtectedRoute>
            <AcademyAccess>
              <CourseDetail />
            </AcademyAccess>
          </ProtectedRoute>
        }
      />
      <Route
        path="/academy/leaderboard"
        element={
          <ProtectedRoute>
            <AcademyAccess>
              <AcademyLeaderboard />
            </AcademyAccess>
          </ProtectedRoute>
        }
      />
      <Route
        path="/academy/certificates"
        element={
          <ProtectedRoute>
            <AcademyAccess>
              <AcademyCertificates />
            </AcademyAccess>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/verify-students"
        element={
          <AdminOnly>
            <AdminVerifyStudents />
          </AdminOnly>
        }
      />
      <Route
        path="/admin/review-outsiders"
        element={
          <AdminOnly>
            <AdminReviewOutsiders />
          </AdminOnly>
        }
      />
      <Route
        path="/admin/executives"
        element={
          <AdminOnly>
            <AdminExecutiveManager />
          </AdminOnly>
        }
      />
      <Route
        path="/admin/feature-flags"
        element={
          <SuperAdminOnly>
            <AdminFeatureFlags />
          </SuperAdminOnly>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <SuperAdminOnly>
            <AdminAuditLogs />
          </SuperAdminOnly>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}

export default function AppWithAuth() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}