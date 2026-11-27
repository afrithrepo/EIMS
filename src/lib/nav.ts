import type { Role } from "./rbac/permissions.ts";

export type IconName =
  | "dashboard" | "building" | "plan" | "activity" | "users" | "teacher" | "book" | "calendar" | "clipboard" | "file"
  | "wallet" | "megaphone" | "chart" | "plug" | "settings" | "sparkles" | "bell" | "child" | "leave";
export interface NavItem { label: string; href: string; icon: IconName; ready: boolean }

const shared: NavItem[] = [
  { label: "AI assistant", href: "/assistant", icon: "sparkles", ready: false },
  { label: "Notifications", href: "/notifications", icon: "bell", ready: false },
];

// `ready` flips to true as each milestone ships; unbuilt items render disabled, never as dead links.
export const NAV: Record<Role, NavItem[]> = {
  super_admin: [
    { label: "Overview", href: "/platform", icon: "dashboard", ready: true },
    { label: "Institutions", href: "/platform/institutions", icon: "building", ready: false },
    { label: "Plans", href: "/platform/plans", icon: "plan", ready: false },
    { label: "Usage and AI cost", href: "/platform/usage", icon: "activity", ready: false },
    { label: "Integrations", href: "/platform/integrations", icon: "plug", ready: false },
    { label: "Settings", href: "/platform/settings", icon: "settings", ready: false },
  ],
  institution_admin: [
    { label: "Dashboard", href: "/admin", icon: "dashboard", ready: true },
    { label: "Students", href: "/admin/students", icon: "users", ready: false },
    { label: "Teachers", href: "/admin/teachers", icon: "teacher", ready: false },
    { label: "Academics", href: "/admin/academics", icon: "book", ready: false },
    { label: "Attendance", href: "/admin/attendance", icon: "clipboard", ready: false },
    { label: "Examinations", href: "/admin/exams", icon: "file", ready: false },
    { label: "Timetable", href: "/admin/timetable", icon: "calendar", ready: false },
    { label: "Fees", href: "/admin/fees", icon: "wallet", ready: false },
    { label: "Announcements", href: "/admin/announcements", icon: "megaphone", ready: false },
    { label: "Reports", href: "/admin/reports", icon: "chart", ready: false },
    { label: "Integrations", href: "/admin/integrations", icon: "plug", ready: false },
    { label: "Settings", href: "/admin/settings", icon: "settings", ready: false },
    ...shared,
  ],
  teacher: [
    { label: "Dashboard", href: "/teacher", icon: "dashboard", ready: true },
    { label: "Attendance", href: "/teacher/attendance", icon: "clipboard", ready: false },
    { label: "Assignments", href: "/teacher/assignments", icon: "book", ready: false },
    { label: "Marks", href: "/teacher/marks", icon: "file", ready: false },
    { label: "Timetable", href: "/teacher/timetable", icon: "calendar", ready: false },
    ...shared,
  ],
  student: [
    { label: "Dashboard", href: "/student", icon: "dashboard", ready: true },
    { label: "Attendance", href: "/student/attendance", icon: "clipboard", ready: false },
    { label: "Results", href: "/student/results", icon: "file", ready: false },
    { label: "Assignments", href: "/student/assignments", icon: "book", ready: false },
    { label: "Timetable", href: "/student/timetable", icon: "calendar", ready: false },
    { label: "Fees", href: "/student/fees", icon: "wallet", ready: false },
    ...shared,
  ],
  parent: [
    { label: "Dashboard", href: "/parent", icon: "dashboard", ready: true },
    { label: "My children", href: "/parent/children", icon: "child", ready: false },
    { label: "Attendance", href: "/parent/attendance", icon: "clipboard", ready: false },
    { label: "Results", href: "/parent/results", icon: "file", ready: false },
    { label: "Fees", href: "/parent/fees", icon: "wallet", ready: false },
    { label: "Leave requests", href: "/parent/leave", icon: "leave", ready: false },
    ...shared,
  ],
};
