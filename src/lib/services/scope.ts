import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Tx } from "@/db/client";
import { academicYears, consents, enrollments, teachers } from "@/db/schema/index";
import type { Principal } from "@/lib/rbac/authorize";

export type Scope = string[] | "all";

export async function currentYearId(tx: Tx): Promise<string | null> {
  const [y] = await tx.select({ id: academicYears.id }).from(academicYears).where(eq(academicYears.isCurrent, true)).limit(1);
  return y?.id ?? null;
}

/** Which students may this principal see? Single source of truth for pages, exports and AI tools. */
export async function studentScope(tx: Tx, p: Principal): Promise<Scope> {
  switch (p.role) {
    case "institution_admin": return "all";
    case "student": return p.studentId ? [p.studentId] : [];
    case "parent": return [...(p.childStudentIds ?? [])];
    case "teacher": {
      const secs = [...(p.sectionIds ?? [])];
      const yr = await currentYearId(tx);
      if (!secs.length || !yr) return [];
      const rows = await tx.select({ id: enrollments.studentId }).from(enrollments)
        .where(and(eq(enrollments.academicYearId, yr), inArray(enrollments.sectionId, secs)));
      return rows.map((r) => r.id);
    }
    default: return [];
  }
}
export const inScope = (col: AnyPgColumn, s: Scope): SQL | undefined =>
  s === "all" ? undefined : s.length ? inArray(col, s) : sql`false`;

/** DPDP: AI only sees students whose guardian consented to AI assistance. */
export async function aiConsentedScope(tx: Tx, s: Scope): Promise<string[]> {
  const rows = await tx.select({ id: consents.studentId }).from(consents)
    .where(and(eq(consents.purpose, "ai_assistance"), eq(consents.status, "granted"), inScope(consents.studentId, s)));
  return [...new Set(rows.map((r) => r.id))];
}

export async function teacherIdFor(tx: Tx, userId: string): Promise<string | null> {
  const [t] = await tx.select({ id: teachers.id }).from(teachers).where(eq(teachers.userId, userId)).limit(1);
  return t?.id ?? null;
}
export async function sectionOfStudent(tx: Tx, studentId: string) {
  const yr = await currentYearId(tx);
  if (!yr) return null;
  const [e] = await tx.select({ sectionId: enrollments.sectionId }).from(enrollments)
    .where(and(eq(enrollments.studentId, studentId), eq(enrollments.academicYearId, yr))).limit(1);
  return e?.sectionId ?? null;
}
