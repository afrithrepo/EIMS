import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { attendance, classes, examSchedules, exams, gradeScales, invoices, marks, payments, sections, students, subjects } from "@/db/schema/index";
import { inScope, type Scope } from "./scope";

const nameSql = sql<string>`trim(${students.firstName} || ' ' || coalesce(${students.lastName}, ''))`;
const presentSql = sql<number>`(count(*) filter (where ${attendance.status} in ('present','late')))::int`;
const absentSql = sql<number>`(count(*) filter (where ${attendance.status} = 'absent'))::int`;
const totalSql = sql<number>`count(*)::int`;

export const attendanceByStudent = (tx: Tx, scope: Scope, sinceISO: string) =>
  tx.select({ studentId: attendance.studentId, name: nameSql, total: totalSql, present: presentSql, absent: absentSql })
    .from(attendance).innerJoin(students, eq(students.id, attendance.studentId))
    .where(and(gte(attendance.date, sinceISO), isNull(attendance.subjectId), inScope(attendance.studentId, scope)))
    .groupBy(attendance.studentId, students.firstName, students.lastName);

export const attendanceBySection = (tx: Tx, scope: Scope, sinceISO: string) =>
  tx.select({ sectionId: sections.id, label: sql<string>`${classes.name} || '-' || ${sections.name}`, total: totalSql, present: presentSql })
    .from(attendance).innerJoin(sections, eq(sections.id, attendance.sectionId)).innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(gte(attendance.date, sinceISO), isNull(attendance.subjectId), inScope(attendance.studentId, scope)))
    .groupBy(sections.id, classes.name, sections.name);

export const publishedMarks = (tx: Tx, scope: Scope) =>
  tx.select({
    studentId: marks.studentId, student: nameSql, examId: exams.id, exam: exams.name, scaleId: exams.gradeScaleId,
    subject: subjects.name, score: marks.score, absent: marks.isAbsent, max: examSchedules.maxMarks, date: examSchedules.examDate,
  }).from(marks)
    .innerJoin(examSchedules, eq(examSchedules.id, marks.examScheduleId)).innerJoin(exams, eq(exams.id, examSchedules.examId))
    .innerJoin(subjects, eq(subjects.id, examSchedules.subjectId)).innerJoin(students, eq(students.id, marks.studentId))
    .where(and(eq(marks.status, "published"), inScope(marks.studentId, scope)))
    .orderBy(desc(examSchedules.examDate), subjects.name);

const paidSql = sql<number>`coalesce((select sum(${payments.amountPaise}) from ${payments} where ${payments.invoiceId} = ${invoices.id} and ${payments.status} = 'succeeded'), 0)::float8`;
export const invoicesFor = (tx: Tx, scope: Scope) =>
  tx.select({
    id: invoices.id, invoiceNo: invoices.invoiceNo, studentId: invoices.studentId, student: nameSql, dueDate: invoices.dueDate,
    status: invoices.status, totalPaise: invoices.totalPaise, paidPaise: paidSql,
  }).from(invoices).innerJoin(students, eq(students.id, invoices.studentId))
    .where(and(isNull(invoices.deletedAt), inScope(invoices.studentId, scope))).orderBy(desc(invoices.dueDate), invoices.invoiceNo);

export type GradeBand = { grade: string; min: number; max: number };
export async function gradeScaleMap(tx: Tx) {
  const rows = await tx.select().from(gradeScales);
  return new Map(rows.map((r) => [r.id, r.bands as GradeBand[]]));
}
export const gradeFor = (percent: number, bands?: GradeBand[]) =>
  bands?.find((b) => percent >= b.min && percent <= b.max)?.grade ?? "—";

/** Overdue is derived from due date so it is never stale. */
export const displayStatus = (inv: { status: string; dueDate: string; totalPaise: number; paidPaise: number }, today: string) =>
  inv.paidPaise >= inv.totalPaise ? "paid" : inv.dueDate < today ? "overdue" : inv.paidPaise > 0 ? "partially_paid" : inv.status === "void" ? "void" : "issued";
