import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PublicLayout, PortalLayout } from './components/layout/AppLayout';
import ProtectedRoute, {
  StudentOnly,
  AcademyAccess,
  AdminOnly,
  SuperAdminOnly,
  FeatureGate,
  Spinner,
} from './components/common/ProtectedRoute';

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
const Resources = React.lazy(() => import('./pages/student/Resources'));

const AcademyApply = React.lazy(() => import('./pages/academy/Apply'));
const AcademySignup = React.lazy(() => import('./pages/academy/Signup'));
const AcademyCourses = React.lazy(() => import('./pages/academy/Courses'));
const CourseDetail = React.lazy(() => import('./pages/academy/CourseDetail'));
const AcademyLeaderboard = React.lazy(() => import('./pages/academy/Leaderboard'));
const AcademyCertificates = React.lazy(() => import('./pages/academy/Certificates'));

const AdminVerifyStudents = React.lazy(() => import('./pages/admin/VerifyStudents'));
const AdminReviewOutsiders = React.lazy(() => import('./pages/admin/ReviewOutsiders'));
const AdminExecutiveManager = React.lazy(() => import('./pages/admin/ExecutiveManager'));
const AdminFeatureFlags = React.lazy(() => import('./pages/admin/FeatureFlags'));
const AdminAuditLogs = React.lazy(() => import('./pages/admin/AuditLogs'));

function App() {
  const { loading } = useAuth();

  if (loading) {
    return <Spinner label="Loading NACOS UDUS..." fullScreen />;
  }

  return (
    <Suspense fallback={<Spinner fullScreen />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/departments" element={<Departments />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/events" element={<Events />} />
          <Route path="/executives" element={<ExecutiveDirectory />} />
          <Route path="/verify" element={<VerifyCertificate />} />
          <Route path="/verify/:code" element={<VerifyCertificate />} />

          <Route path="/student/register" element={<StudentRegister />} />
          <Route path="/student/login" element={<StudentLogin />} />
          <Route path="/login" element={<StudentLogin />} />
          <Route path="/academy/apply" element={<AcademyApply />} />
          <Route path="/academy/signup" element={<AcademySignup />} />
          <Route
            path="/student/pending-verification"
            element={
              <ProtectedRoute>
                <PendingVerification />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route element={<PortalLayout />}>
          <Route element={<StudentOnly />}>
            <Route path="/dashboard" element={<StudentDashboard />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/cgpa" element={<CGPACalculator />} />
            <Route path="/class-links" element={<ClassLinks />} />
            <Route element={<FeatureGate flag="complaints_box" />}>
              <Route path="/complaints" element={<Complaints />} />
            </Route>
            <Route element={<FeatureGate flag="cbt_practice" />}>
              <Route path="/cbt" element={<CBT />} />
            </Route>
            <Route element={<FeatureGate flag="resource_centre" />}>
              <Route path="/resources" element={<Resources />} />
            </Route>
          </Route>

          <Route element={<AcademyAccess />}>
            <Route path="/academy/courses" element={<AcademyCourses />} />
            <Route path="/academy/courses/:courseId" element={<CourseDetail />} />
            <Route element={<FeatureGate flag="leaderboard" />}>
              <Route path="/academy/leaderboard" element={<AcademyLeaderboard />} />
            </Route>
            <Route path="/academy/certificates" element={<AcademyCertificates />} />
          </Route>

          <Route element={<AdminOnly permission="academics" />}>
            <Route path="/admin/verify-students" element={<AdminVerifyStudents />} />
            <Route path="/admin/review-outsiders" element={<AdminReviewOutsiders />} />
          </Route>

          <Route element={<SuperAdminOnly />}>
            <Route path="/admin/executives" element={<AdminExecutiveManager />} />
            <Route path="/admin/feature-flags" element={<AdminFeatureFlags />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
          </Route>
        </Route>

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
