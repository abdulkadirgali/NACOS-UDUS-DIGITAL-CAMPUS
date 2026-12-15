import React, { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import { PublicLayout, PortalLayout } from './components/layout/AppLayout';
import ProtectedRoute, {
  StudentOnly,
  StudentToolsAccess,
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
const Showcase = React.lazy(() => import('./pages/public/Showcase'));


const StudentRegister = React.lazy(() => import('./pages/student/Register'));
const StudentLogin = React.lazy(() => import('./pages/student/Login'));
const ForgotPassword = React.lazy(() => import('./pages/student/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/student/ResetPassword'));
const Profile = React.lazy(() => import('./pages/student/Profile'));
const NotFound = React.lazy(() => import('./pages/public/NotFound'));
const PendingVerification = React.lazy(() => import('./pages/student/PendingVerification'));
const StudentDashboard = React.lazy(() => import('./pages/student/Dashboard'));
const Timetable = React.lazy(() => import('./pages/student/Timetable'));
const CGPACalculator = React.lazy(() => import('./pages/student/CGPACalculator'));
const ClassLinks = React.lazy(() => import('./pages/student/ClassLinks'));
const Complaints = React.lazy(() => import('./pages/student/Complaints'));
const CBT = React.lazy(() => import('./pages/student/CBT'));
const Resources = React.lazy(() => import('./pages/student/Resources'));
const Notifications = React.lazy(() => import('./pages/student/Notifications'));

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
const AdminContent = React.lazy(() => import('./pages/admin/ContentManager'));
const AdminComplaints = React.lazy(() => import('./pages/admin/ComplaintsInbox'));
const AdminClassLinks = React.lazy(() => import('./pages/admin/ClassLinksManager'));
const AdminModerators = React.lazy(() => import('./pages/admin/Moderators'));
const AdminUsers = React.lazy(() => import('./pages/admin/Users'));
const AdminStudentRoster = React.lazy(() => import('./pages/admin/StudentRoster'));
const AdminAcademicPromotion = React.lazy(() => import('./pages/admin/AcademicPromotion'));
const AdminCBTManager = React.lazy(() => import('./pages/admin/CBTManager'));
const AdminAcademyManager = React.lazy(() => import('./pages/admin/AcademyManager'));
const AdminMaterials = React.lazy(() => import('./pages/admin/Materials'));
const AdminCohortTeam = React.lazy(() => import('./pages/admin/CohortTeam'));
const AdminHomepage = React.lazy(() => import('./pages/admin/HomepageEditor'));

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
          <Route path="/showcase" element={<Showcase />} />



          <Route path="/student/register" element={<StudentRegister />} />
          <Route path="/student/login" element={<StudentLogin />} />
          <Route path="/login" element={<StudentLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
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
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<Profile />} />
          </Route>

          <Route element={<StudentOnly />}>
            <Route path="/dashboard" element={<StudentDashboard />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/cgpa" element={<CGPACalculator />} />
            <Route path="/class-links" element={<ClassLinks />} />
          </Route>
          <Route element={<StudentToolsAccess />}>
            <Route path="/notifications" element={<Notifications />} />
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
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/student-roster" element={<AdminStudentRoster />} />
            <Route path="/admin/academic-promotion" element={<AdminAcademicPromotion />} />
            <Route path="/admin/cbt" element={<AdminCBTManager />} />
            <Route path="/admin/academy" element={<AdminAcademyManager />} />
            <Route path="/admin/review-outsiders" element={<AdminReviewOutsiders />} />
          </Route>
          <Route element={<AdminOnly permission="verification" />}>
            <Route path="/admin/verify-students" element={<AdminVerifyStudents />} />
          </Route>
          <Route element={<AdminOnly permission="materials" />}>
            <Route path="/admin/materials" element={<AdminMaterials />} />
          </Route>
          <Route element={<AdminOnly permission="cohortTeam" />}>
            <Route path="/admin/cohort-team" element={<AdminCohortTeam />} />
          </Route>

          <Route element={<AdminOnly permission="announcements" />}>
            <Route path="/admin/announcements" element={<AdminContent />} />
          </Route>
          <Route element={<AdminOnly permission="homepage" />}>
            <Route path="/admin/homepage" element={<AdminHomepage />} />
          </Route>
          <Route element={<AdminOnly permission="complaints" />}>
            <Route path="/admin/complaints" element={<AdminComplaints />} />
          </Route>
          <Route element={<AdminOnly permission="classLinks" />}>
            <Route path="/admin/class-links" element={<AdminClassLinks />} />
          </Route>
          <Route element={<AdminOnly permission="moderators" />}>
            <Route path="/admin/moderators" element={<AdminModerators />} />
          </Route>

          <Route element={<SuperAdminOnly />}>
            <Route path="/admin/executives" element={<AdminExecutiveManager />} />
            <Route path="/admin/feature-flags" element={<AdminFeatureFlags />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
          </Route>
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function AppWithAuth() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  );
}
