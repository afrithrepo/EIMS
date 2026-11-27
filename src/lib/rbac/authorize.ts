import { ROLE_GRANTS, type Role, type Scope } from "./permissions.ts";

export interface Principal {
  userId: string;
  role: Role;
  institutionId: string | null;        // null only for platform staff
  studentId?: string;                  // student role
  sectionIds?: ReadonlySet<string>;    // teacher: sections they are assigned to
  childStudentIds?: ReadonlySet<string>; // parent: verified links only
}
export interface Target {
  institutionId?: string | null;
  studentId?: string;
  sectionId?: string;
  ownerUserId?: string;
}

export class ForbiddenError extends Error {
  permission: string;
  constructor(permission: string, detail = "") {
    super(`Forbidden: ${permission}${detail ? ` (${detail})` : ""}`);
    this.permission = permission;
  }
}

/** Pure decision function. Same code path serves REST handlers and AI tools. */
export function can(p: Principal, permission: string, t: Target = {}): boolean {
  const scope: Scope | undefined = ROLE_GRANTS[p.role]?.[permission];
  if (!scope) return false;

  // Tenant boundary is checked before scope, for every role except platform scope.
  if (scope !== "platform") {
    if (!p.institutionId) return false;
    if (t.institutionId != null && t.institutionId !== p.institutionId) return false;
  }
  switch (scope) {
    case "platform": return p.institutionId === null;
    case "all": return true;
    case "own":
      if (t.studentId !== undefined) return p.studentId === t.studentId;
      if (t.ownerUserId !== undefined) return p.userId === t.ownerUserId;
      return true; // collection endpoints are filtered to own rows by the service layer
    case "class":
      if (t.sectionId !== undefined) return !!p.sectionIds?.has(t.sectionId);
      return true; // list endpoints are filtered to assigned sections by the service layer
    case "children":
      if (t.studentId !== undefined) return !!p.childStudentIds?.has(t.studentId);
      return true;
  }
}

export function authorize(p: Principal, permission: string, t: Target = {}): void {
  if (!can(p, permission, t)) throw new ForbiddenError(permission);
}
