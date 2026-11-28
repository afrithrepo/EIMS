import type { Metadata } from "next";
import { and, asc, desc, eq, exists, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { classes, enrollments, examSchedules, exams, marks, sections, students, subjects, teacherAssignments } from "@/db/schema/index";
import { teacherIdFor } from "@/lib/services/scope";
import { fmtDate } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Flash, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { saveMarks } from "./actions";

export const metadata: Metadata = { title: "Marks" };
export const dynamic = "force-dynamic";
const tone = { draft: "neutral", rejected: "danger", pending_approval: "warning", published: "success", approved: "success" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ schedule?: string; ok?: string; error?: string }> }) {
  const p = await requirePrincipal("teacher");
  const sp = await searchParams;
  const data = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const tid = await teacherIdFor(tx, p.userId);
    if (!tid) return null;
    const list = await tx.select({
      id: examSchedules.id, exam: exams.name, date: examSchedules.examDate, max: examSchedules.maxMarks, subject: subjects.name, cls: classes.name, sec: sections.name, sectionId: examSchedules.sectionId,
      status: sql<string>`coalesce((select min(${marks.status}::text) from ${marks} where ${marks.examScheduleId} = ${examSchedules.id}), 'not started')`,
    }).from(examSchedules).innerJoin(exams, eq(exams.id, examSchedules.examId)).innerJoin(subjects, eq(subjects.id, examSchedules.subjectId))
      .innerJoin(sections, eq(sections.id, examSchedules.sectionId)).innerJoin(classes, eq(classes.id, sections.classId))
      .where(exists(tx.select({ x: teacherAssignments.id }).from(teacherAssignments).where(and(eq(teacherAssignments.teacherId, tid), eq(teacherAssignments.sectionId, examSchedules.sectionId), eq(teacherAssignments.subjectId, examSchedules.subjectId)))))
      .orderBy(desc(examSchedules.examDate), asc(classes.name), asc(sections.name));
    const sel = list.find((l) => l.id === sp.schedule);
    const grid = sel ? await tx.select({ id: students.id, first: students.firstName, last: students.lastName, score: marks.score, absent: marks.isAbsent, status: marks.status })
      .from(enrollments).innerJoin(students, eq(students.id, enrollments.studentId))
      .leftJoin(marks, and(eq(marks.studentId, students.id), eq(marks.examScheduleId, sel.id)))
      .where(eq(enrollments.sectionId, sel.sectionId)).orderBy(asc(students.firstName)) : [];
    return { list, sel, grid };
  });
  if (!data || data.list.length === 0) return <><PageHeader title="Marks" /><EmptyState title="No exams to mark" body="Exam schedules for your subjects appear here once the administrator creates an exam." /></>;
  const locked = data.grid.some((g) => g.status === "pending_approval" || g.status === "published");
  return (
    <>
      <PageHeader title="Marks" subtitle="Enter marks, then submit for administrator approval" />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <div className="space-y-2">{data.list.map((l) => (
          <Link key={l.id} href={`/teacher/marks?schedule=${l.id}`} className={`block rounded-xl border bg-white p-3 text-sm hover:bg-canvas ${l.id === sp.schedule ? "border-royal-600" : "border-line"}`}>
            <p className="font-medium text-navy-900">{l.exam} · {l.subject}</p><p className="text-xs text-muted">Class {l.cls}-{l.sec} · {fmtDate(l.date)} · max {l.max}</p>
            <Badge className="mt-1" tone={tone[l.status as keyof typeof tone] ?? "neutral"}>{l.status.replace("_", " ")}</Badge></Link>))}</div>
        <div>
          {!data.sel ? <EmptyState title="Choose an exam" body="Select a subject on the left to enter marks." /> : (
            <form action={saveMarks}>
              <input type="hidden" name="scheduleId" value={data.sel.id} />
              <Table><THead cols={["Student", `Marks (max ${data.sel.max})`, "Absent"]} /><tbody>
                {data.grid.map((g) => (
                  <tr key={g.id}><Td>{g.first} {g.last}</Td>
                    <Td><input name={`m_${g.id}`} type="number" step="0.5" min={0} max={data.sel!.max} defaultValue={g.score ?? ""} disabled={locked} aria-label={`Marks for ${g.first}`} className="h-9 w-24 rounded-lg border border-line px-2 text-sm disabled:bg-canvas" /></Td>
                    <Td><input name={`a_${g.id}`} type="checkbox" defaultChecked={g.absent ?? false} disabled={locked} aria-label={`${g.first} absent`} /></Td></tr>))}
              </tbody></Table>
              {locked ? <p className="mt-3 text-sm text-muted">Submitted marks are locked. Ask the administrator to return them if changes are needed.</p> : (
                <div className="mt-4 flex gap-2"><Button type="submit" name="intent" value="save" variant="secondary">Save draft</Button><Button type="submit" name="intent" value="submit" variant="accent">Submit for approval</Button></div>)}
            </form>)}
        </div>
      </div>
    </>
  );
}
