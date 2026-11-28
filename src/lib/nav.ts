import type { Role } from "./rbac/permissions.ts";

export type IconName =
  | "dashboard" | "building" | "plan" | "activity" | "users" | "teacher" | "book" | "calendar" | "clipboard" | "file"
  | "wallet" | "megaphone" | "chart" | "plug" | "settings" | "sparkles" | "bell" | "child" | "leave";
export interface NavItem { label: string; href: string; icon: IconName; ready: boolean }

const shared: NavItem[] = [
  { label: "Announcements", href: "/announcements", icon: "megaphone", ready: true },
  { label: "AI assistant", href: "/assistant", icon: "sparkles", ready: true },
  { label: "Notifications", href: "/notifications", icon: "bell", ready: true },
];

// `ready` flips to true as each milestone ships; unbuilt items render disabled, never as dead links.
export const NAV: Record<Role, NavItem[]> = {
  super_admin: [
    { label: "Overview", href: "/platform", icon: "dashboard", ready: true },
    { label: "Institutions", href: "/platform/institutions", icon: "building", ready: true },
    { label: "Plans", href: "/platform/plans", icon: "plan", ready: false },
    { label: "Usage and AI cost", href: "/platform/usage", icon: "activity", ready: false },
    { label: "Integrations", href: "/platform/integrations", icon: "plug", ready: false },
    { label: "Settings", href: "/platform/settings", icon: "settings", ready: false },
  ],
  institution_admin: [
    { label: "Dashboard", href: "/admin", icon: "dashboard", ready: true },
    { label: "Students", href: "/admin/students", icon: "users", ready: true },
    { label: "Teachers", href: "/admin/teachers", icon: "teacher", ready: true },
    { label: "Academics", href: "/admin/academics", icon: "book", ready: true },
    { label: "Attendance", href: "/admin/attendance", icon: "clipboard", ready: true },
    { label: "Examinations", href: "/admin/exams", icon: "file", ready: true },
    { label: "Timetable", href: "/admin/timetable", icon: "calendar", ready: false },
    { label: "Fees", href: "/admin/fees", icon: "wallet", ready: true },
    { label: "Reports", href: "/admin/reports", icon: "chart", ready: true },
    { label: "Integrations", href: "/admin/integrations", icon: "plug", ready: false },
    { label: "Settings", href: "/admin/settings", icon: "settings", ready: false },
    ...shared,
  ],
  teacher: [
    { label: "Dashboard", href: "/teacher", icon: "dashboard", ready: true },
    { label: "Attendance", href: "/teacher/attendance", icon: "clipboard", ready: true },
    { label: "Assignments", href: "/teacher/assignments", icon: "book", ready: true },
    { label: "Marks", href: "/teacher/marks", icon: "file", ready: true },
    { label: "Timetable", href: "/teacher/timetable", icon: "calendar", ready: true },
    ...shared,
  ],
  student: [
    { label: "Dashboard", href: "/student", icon: "dashboard", ready: true },
    { label: "Attendance", href: "/student/attendance", icon: "clipboard", ready: true },
    { label: "Results", href: "/student/results", icon: "file", ready: true },
    { label: "Assignments", href: "/student/assignments", icon: "book", ready: true },
    { label: "Timetable", href: "/student/timetable", icon: "calendar", ready: true },
    { label: "Fees", href: "/student/fees", icon: "wallet", ready: true },
    ...shared,
  ],
  parent: [
    { label: "Dashboard", href: "/parent", icon: "dashboard", ready: true },
    { label: "Attendance", href: "/parent/attendance", icon: "clipboard", ready: true },
    { label: "Results", href: "/parent/results", icon: "file", ready: true },
    { label: "Assignments", href: "/parent/assignments", icon: "book", ready: true },
    { label: "Fees", href: "/parent/fees", icon: "wallet", ready: true },
    { label: "Leave requests", href: "/parent/leave", icon: "leave", ready: false },
    ...shared,
  ],
};
