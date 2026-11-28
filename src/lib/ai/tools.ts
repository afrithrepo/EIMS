import "server-only";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { assignments, subjects, submissions, students } from "@/db/schema/index";
import { can, type Principal } from "@/lib/rbac/authorize";
import { aiConsentedScope, sectionOfStudent, studentScope } from "@/lib/services/scope";
import { attendanceBySection, attendanceByStudent, displayStatus, gradeFor, gradeScaleMap, invoicesFor, publishedMarks } from "@/lib/services/queries";
import { daysAgoISO, formatINR, fmtDate, pct, todayISO } from "@/lib/format";

/**
 * Every tool: (1) is offered only if the user holds the permission, (2) re-checks it at call time,
 * (3) runs through the SAME scope as the UI, (4) is further limited to students with AI consent (DPDP).
 * There are deliberately NO write tools: the AI cannot create, change or approve marks or any record.
 */
type Tool = { name: string; description: string; permission: string; schema: Record<string, unknown>; run: (p: Principal, input: Record<string, unknown>) => Promise<unknown> };
const ctxOf = (p: Principal) => ({ institutionId: p.institutionId!, userId: p.userId });
const scoped = async (p: Principal, tx: Parameters<typeof studentScope>[0]) => aiConsentedScope(tx, await studentScope(tx, p));
const obj = (properties: Record<string, unknown> = {}) => ({ type: "object", properties, additionalProperties: false });

export const TOOLS: Tool[] = [
  { name: "attendance_summary", permission: "attendance:read",
    description: "Attendance for the students you are allowed to see: per-class rates and students below a threshold over the last N days.",
    schema: obj({ days: { type: "integer", minimum: 1, maximum: 180 }, threshold_percent: { type: "number", minimum: 1, maximum: 100 } }),
    run: (p, i) => withTenant(ctxOf(p), async (tx) => {
      const ids = await scoped(p, tx); const since = daysAgoISO(Math.min(180, Number(i.days) || 30)); const th = Number(i.threshold_percent) || 75;
      const [sections, studs] = await Promise.all([attendanceBySection(tx, ids, since), attendanceByStudent(tx, ids, since)]);
      return { since, classes: sections.map((s) => ({ class: s.label, attendance_percent: pct(s.present, s.total) })).sort((a, b) => a.attendance_percent - b.attendance_percent).slice(0, 30),
        below_threshold: studs.map((s) => ({ student: s.name, attendance_percent: pct(s.present, s.total), days_absent: s.absent })).filter((s) => s.attendance_percent < th).sort((a, b) => a.attendance_percent - b.attendance_percent).slice(0, 25) };
    }) },
  { name: "published_marks", permission: "marks:read",
    description: "Published exam results (never drafts) for the students you may see, with percentage and grade.",
    schema: obj(),
    run: (p) => withTenant(ctxOf(p), async (tx) => {
      const ids = await scoped(p, tx); const [rows, scales] = await Promise.all([publishedMarks(tx, ids), gradeScaleMap(tx)]);
      return rows.slice(0, 80).map((r) => { const pc = r.absent || r.score == null ? null : pct(Number(r.score), r.max); return { student: r.student, exam: r.exam, subject: r.subject, marks: r.absent ? "absent" : `${Number(r.score)}/${r.max}`, percent: pc, grade: pc == null ? null : gradeFor(pc, r.scaleId ? scales.get(r.scaleId) : undefined) }; });
    }) },
  { name: "assignments", permission: "assignment:read",
    description: "Assignments for the students you may see: for students/parents the ones not yet submitted; for staff, recent assignments with submission counts.",
    schema: obj(),
    run: (p) => withTenant(ctxOf(p), async (tx) => {
      const ids = await scoped(p, tx);
      if (p.role === "student" || p.role === "parent") {
        const out: unknown[] = [];
        for (const sid of ids.slice(0, 5)) {
          const sec = await sectionOfStudent(tx, sid); if (!sec) continue;
          const [stu] = await tx.select({ n: students.firstName }).from(students).where(eq(students.id, sid)).limit(1);
          const rows = await tx.select({ title: assignments.title, subject: subjects.name, due: assignments.dueAt, done: submissions.id }).from(assignments).innerJoin(subjects, eq(subjects.id, assignments.subjectId))
            .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, sid))).where(eq(assignments.sectionId, sec)).orderBy(desc(assignments.dueAt)).limit(30);
          out.push({ student: stu?.n, pending: rows.filter((r) => !r.done).map((r) => ({ title: r.title, subject: r.subject, due: fmtDate(r.due) })) });
        }
        return out;
      }
      const rows = await tx.select({ title: assignments.title, due: assignments.dueAt, subs: sql<number>`(select count(*) from ${submissions} where ${submissions.assignmentId} = ${assignments.id})::int` }).from(assignments).orderBy(desc(assignments.dueAt)).limit(15);
      return rows.map((r) => ({ title: r.title, due: fmtDate(r.due), submissions: r.subs }));
    }) },
  { name: "fee_status", permission: "invoice:read",
    description: "Fee invoices you may see: totals, outstanding and overdue amounts (staff see the largest overdue accounts).",
    schema: obj(),
    run: (p) => withTenant(ctxOf(p), async (tx) => {
      const ids = await scoped(p, tx); const today = todayISO();
      const inv = (await invoicesFor(tx, ids)).map((i) => ({ ...i, shown: displayStatus(i, today) }));
      return { billed: formatINR(inv.reduce((a, i) => a + i.totalPaise, 0)), collected: formatINR(inv.reduce((a, i) => a + i.paidPaise, 0)), outstanding: formatINR(inv.reduce((a, i) => a + Math.max(0, i.totalPaise - i.paidPaise), 0)),
        overdue: inv.filter((i) => i.shown === "overdue").sort((a, b) => (b.totalPaise - b.paidPaise) - (a.totalPaise - a.paidPaise)).slice(0, 15).map((i) => ({ student: i.student, invoice: i.invoiceNo, due: fmtDate(i.dueDate), outstanding: formatINR(i.totalPaise - i.paidPaise) })) };
    }) },
];

export const toolsFor = (p: Principal) => TOOLS.filter((t) => can(p, t.permission, { institutionId: p.institutionId }));
export async function runTool(p: Principal, name: string, input: Record<string, unknown>) {
  const t = toolsFor(p).find((x) => x.name === name);
  if (!t) return { error: "You don't have access to that information." };
  try { return await t.run(p, input); } catch { return { error: "That lookup failed." }; }
}
