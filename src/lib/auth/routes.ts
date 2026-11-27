// Pure helpers (no framework imports) so they are unit-testable and usable in edge middleware.
import type { Role } from "../rbac/permissions.ts";

export const ROLE_HOME: Record<Role, string> = {
  super_admin: "/platform",
  institution_admin: "/admin",
  teacher: "/teacher",
  student: "/student",
  parent: "/parent",
};

export const PUBLIC_PATHS = ["/login", "/forbidden"];

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ROLE_HOME, v);
}
export function roleHome(role: unknown): string {
  return isRole(role) ? ROLE_HOME[role] : "/login";
}
export function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));
}
/** Which role owns this URL space? null = shared (e.g. /assistant, /notifications, /setup-password). */
export function requiredRoleForPath(path: string): Role | null {
  const first = "/" + (path.split("/")[1] ?? "");
  const hit = (Object.entries(ROLE_HOME) as [Role, string][]).find(([, home]) => home === first);
  return hit ? hit[0] : null;
}
/** Only allow post-login redirects that stay inside the user's own role space. Blocks open redirects. */
export function safeNext(next: string | null | undefined, role: Role): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return ROLE_HOME[role];
  const owner = requiredRoleForPath(next);
  return owner === null || owner === role ? next : ROLE_HOME[role];
}
