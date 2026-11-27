import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { platformDb } from "@/db/platform-client";
import { institutions, parents, parentStudentLinks, roles, students, teacherAssignments, teachers, userRoles, users } from "@/db/schema/index";
import { createClient } from "@/lib/supabase/server";
import { withTenant } from "@/lib/db/tenant";
import type { Principal } from "@/lib/rbac/authorize";
import { isRole } from "./routes";
import type { Role } from "@/lib/rbac/permissions";

export interface Session extends Principal {
  fullName: string;
  email: string;
  mustSetPassword: boolean;
  institutionName: string | null;
}

/** Authoritative identity for the current request. Re-derived from the DB on every request (cached per request). */
export const getPrincipal = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) return null;

  const [row] = await platformDb
    .select({
      id: users.id, institutionId: users.institutionId, fullName: users.fullName, email: users.email, status: users.status,
      mustSetPassword: users.mustSetPassword, role: roles.key, institutionName: institutions.name, institutionStatus: institutions.status,
    })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(institutions, eq(institutions.id, users.institutionId))
    .where(and(eq(users.authUserId, authUser.id), isNull(users.deletedAt)))
    .limit(1);

  if (!row || !isRole(row.role)) return null;
  if (row.status !== "active" && row.status !== "invited") return null;
  if (row.institutionId && !["active", "trial"].includes(row.institutionStatus ?? "")) return null; // suspended tenants are locked out

  const base: Session = {
    userId: row.id, role: row.role as Role, institutionId: row.institutionId, fullName: row.fullName, email: row.email,
    mustSetPassword: row.mustSetPassword, institutionName: row.institutionName ?? null,
  };
  if (!row.institutionId) return base;

  const ctx = { institutionId: row.institutionId, userId: row.id };
  if (base.role === "teacher") {
    const secs = await withTenant(ctx, (tx) =>
      tx.select({ sectionId: teacherAssignments.sectionId }).from(teacherAssignments)
        .innerJoin(teachers, eq(teachers.id, teacherAssignments.teacherId)).where(eq(teachers.userId, row.id)));
    base.sectionIds = new Set(secs.map((s) => s.sectionId));
  } else if (base.role === "student") {
    const [s] = await withTenant(ctx, (tx) => tx.select({ id: students.id }).from(students).where(and(eq(students.userId, row.id), isNull(students.deletedAt))).limit(1));
    base.studentId = s?.id;
  } else if (base.role === "parent") {
    const kids = await withTenant(ctx, (tx) =>
      tx.select({ studentId: parentStudentLinks.studentId }).from(parentStudentLinks)
        .innerJoin(parents, eq(parents.id, parentStudentLinks.parentId))
        .where(and(eq(parents.userId, row.id), isNotNull(parentStudentLinks.verifiedAt)))); // unverified links grant nothing
    base.childStudentIds = new Set(kids.map((k) => k.studentId));
  }
  return base;
});

/** Use at the top of every protected page/layout. */
export async function requirePrincipal(role?: Role): Promise<Session> {
  const p = await getPrincipal();
  if (!p) redirect("/login");
  if (p.mustSetPassword) redirect("/setup-password");
  if (role && p.role !== role) redirect("/forbidden");
  return p;
}
