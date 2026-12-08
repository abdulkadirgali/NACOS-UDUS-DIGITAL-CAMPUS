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
} from 'lucide-react';

export const publicLinks = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/departments', label: 'Departments' },
  { path: '/announcements', label: 'Announcements' },
  { path: '/events', label: 'Events' },
  { path: '/executives', label: 'Executives' },
  { path: '/verify', label: 'Verify Cert' },
];

// `mobile: true` items appear in the bottom bar; the rest go in the "More" sheet.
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
      ],
    });
  }

  if (rbac.canAccessAcademy) {
    sections.push({
      title: 'NACOS Academy',
      items: [
        { path: '/academy/courses', label: 'Courses', icon: GraduationCap, mobile: true },
        { path: '/academy/leaderboard', label: 'Leaderboard', icon: Trophy },
        { path: '/academy/certificates', label: 'Certificates', icon: Award },
      ],
    });
  }

  const admin = [];
  if (rbac.canVerifyStudents) {
    admin.push({ path: '/admin/verify-students', label: 'Verify Students', icon: ShieldCheck });
    admin.push({ path: '/admin/review-outsiders', label: 'Review Outsiders', icon: ShieldAlert });
  }
  if (rbac.canManageExecutives) {
    admin.push({ path: '/admin/executives', label: 'Executive Offices', icon: Crown });
    admin.push({ path: '/admin/feature-flags', label: 'Feature Flags', icon: Settings });
    admin.push({ path: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert });
  }
  if (admin.length) {
    admin.forEach((item, i) => {
      if (i === 0) item.mobile = true;
    });
    sections.push({ title: 'Administration', items: admin });
  }

  return sections;
}
