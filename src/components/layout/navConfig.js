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
  BookOpen,
  Trophy,
  Award,
  Crown,
  Megaphone,
  Inbox,
  Link2,
  UserCircle,
  UserCog,
  UsersRound,
  Upload,
  Sparkles,
} from 'lucide-react';

export const publicLinks = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/departments', label: 'Departments' },
  { path: '/announcements', label: 'Announcements' },
  { path: '/events', label: 'Events' },
  { path: '/executives', label: 'Executives' },
  { path: '/showcase', label: 'Showcase' },
  // { path: '/verify', label: 'Verify Cert' },
];

export function getNavSections(rbac) {
  const sections = [];

  if (rbac.canAccessStudentPortal) {
    sections.push({
      title: 'Student Portal',
      items: [
        { path: '/dashboard', label: 'Dashboard', icon: Home, mobile: true },
        { path: '/timetable', label: 'Timetable', icon: Calendar, mobile: true },
        { path: '/cgpa', label: 'CGPA', icon: FileText },
        { path: '/class-links', label: 'Class Links', icon: Users },
        { path: '/cbt', label: 'CBT Practice', icon: Laptop, mobile: true },
        { path: '/complaints', label: 'Complaints', icon: MessageCircle },
        { path: '/resources', label: 'Resource Centre', icon: BookOpen },
        { path: '/showcase', label: 'Showcase', icon: Sparkles },
      ],
    });
  }

  if (rbac.canUseStudentTools && !rbac.canAccessStudentPortal) {
    sections.push({
      title: 'While verification is pending',
      items: [
        { path: '/student/pending-verification', label: 'Verification status', icon: ShieldCheck },
        { path: '/cbt', label: 'CBT Practice', icon: Laptop, mobile: true },
        { path: '/complaints', label: 'Complaints', icon: MessageCircle },
        { path: '/resources', label: 'Resource Centre', icon: BookOpen },
      ],
    });
  }
  /* Academy hidden for now — re-enable when ready
  if (rbac.canAccessAcademy) {
    sections.push({
      title: 'NACOS Academy',
      items: [
        { path: '/academy/courses', label: 'Courses', icon: GraduationCap, mobile: true },
        { path: '/showcase', label: 'Showcase', icon: Sparkles },
        { path: '/academy/leaderboard', label: 'Leaderboard', icon: Trophy },
        { path: '/academy/certificates', label: 'Certificates', icon: Award },
      ],
    });
  }
  */

  const admin = [];
  if (rbac.canVerifyStudents) {
    admin.push({ path: '/admin/users', label: 'All Users', icon: UsersRound });
    admin.push({ path: '/admin/student-roster', label: 'Student Roster', icon: Users });
    admin.push({ path: '/admin/academic-promotion', label: 'Academic Promotion', icon: GraduationCap });
    admin.push({ path: '/admin/cbt', label: 'Manage CBT', icon: Laptop });
    admin.push({ path: '/admin/academy', label: 'Manage Showcase', icon: Sparkles });
    // admin.push({ path: '/admin/review-outsiders', label: 'Review Outsiders', icon: ShieldAlert });
  }
  if (rbac.canReviewStudentVerifications) {
    admin.push({ path: '/admin/verify-students', label: 'Verify Students', icon: ShieldCheck });
  }
  if (rbac.canManageMaterials) {
    admin.push({ path: '/admin/materials', label: 'Manage Materials', icon: Upload });
  }
  if (rbac.canManageAnnouncements) {
    admin.push({ path: '/admin/announcements', label: 'Announcements & Events', icon: Megaphone });
  }
  if (rbac.canEditHomepage) {
    admin.push({ path: '/admin/homepage', label: 'Homepage Editor', icon: Home });
  }
  if (rbac.canViewComplaints) {
    admin.push({ path: '/admin/complaints', label: 'Complaints Inbox', icon: Inbox });
  }
  if (rbac.canManageClassLinks) {
    admin.push({ path: '/admin/class-links', label: 'Manage Class Links', icon: Link2 });
  }
  if (rbac.canManageCohortTeam) {
    admin.push({ path: '/admin/cohort-team', label: 'Cohort Team', icon: Users });
  }
  if (rbac.canManageModerators) {
    admin.push({ path: '/admin/moderators', label: 'Class Representatives', icon: UserCog });
  }
  if (rbac.canManageExecutives) {
    admin.push({ path: '/admin/executives', label: 'Executive Offices', icon: Crown });
    admin.push({ path: '/admin/feature-flags', label: 'Feature Flags', icon: Settings });
    admin.push({ path: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert });
  }
  if (admin.length) {
    admin[0].mobile = true;
    sections.push({ title: 'Administration', items: admin });
  }

  sections.push({
    title: 'Account',
    items: [{ path: '/profile', label: 'My Profile', icon: UserCircle }],
  });

  return sections;
}
