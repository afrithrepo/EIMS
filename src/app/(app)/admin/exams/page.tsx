import type { Metadata } from "next";
import { asc, desc, eq, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { classes, examSchedules, exams, marks, sections, subjects, users } from "@/db/schema/index";
import { fmtDate, todayISO } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Flash, Section, Table, THead, Td } from "@/components/ui/misc";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createExam, decideMarks } from "./actions";

export const metadata: Metadata = { title: "Examinations" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const sp = await searchParams;
  const d = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const list = await tx.select({ id: exams.id, name: exams.name, schedules: sql<number>`count(distinct ${examSchedules.id})::int`, published: sql<number>`count(distinct ${examSchedules.id}) filter (where exists (select 1 from ${marks} m where m.exam_schedule_id = ${examSchedules.id} and m.status = 'published'))::int` })
      .from(exams).leftJoin(examSchedules, eq(examSchedules.examId, exams.id)).groupBy(exams.id, exams.name, exams.createdAt).orderBy(desc(exams.createdAt));
    const pending = await tx.select({ id: examSchedules.id, exam: exams.name, subject: subjects.name, cls: classes.name, sec: sections.name, n: sql<number>`count(*)::int`, avg: sql<number>`round(avg(${marks.score}), 1)::float8`, max: examSchedules.maxMarks, by: sql<string>`min(${users.fullName})` })
      .from(marks).innerJoin(examSchedules, eq(examSchedules.id, marks.examScheduleId)).innerJoin(exams, eq(exams.id, examSchedules.examId)).innerJoin(subjects, eq(subjects.id, examSchedules.subjectId))
      .innerJoin(sections, eq(sections.id, examSchedules.sectionId)).innerJoin(classes, eq(classes.id, sections.classId)).innerJoin(users, eq(users.id, marks.enteredBy))
      .where(eq(marks.status, "pending_approval")).groupBy(examSchedules.id, exams.name, subjects.name, classes.name, sections.name, examSchedules.maxMarks).orderBy(asc(classes.name), asc(sections.name));
    return { list, pending };
  });
  return (
    <>
      <PageHeader title="Examinations" subtitle="Create exams and approve marks before results are published" />
      <Flash ok={sp.ok} error={sp.error} />
      <Card><form action={createExam} className="grid gap-3 sm:grid-cols-4 sm:items-end">
        <Field id="name" label="Exam name" placeholder="Half-Yearly 2026" required maxLength={80} />
        <Field id="date" label="Exam date" type="date" defaultValue={todayISO()} required />
        <Field id="maxMarks" label="Maximum marks" type="number" defaultValue={100} min={1} max={500} required />
        <Button type="submit" variant="accent">Create exam</Button></form>
        <p className="mt-2 text-xs text-muted">Creates a schedule for every class and subject that has an assigned teacher.</p></Card>
      <Section title={`Awaiting approval (${d.pending.length})`}>
        {d.pending.length === 0 ? <EmptyState title="Nothing to approve" body="Marks submitted by teachers appear here." /> : (
          <Table><THead cols={["Exam", "Class", "Subject", "Entered by", "Students", "Average", ""]} /><tbody>
            {d.pending.map((r) => <tr key={r.id}><Td>{r.exam}</Td><Td>{r.cls}-{r.sec}</Td><Td>{r.subject}</Td><Td>{r.by}</Td><Td>{r.n}</Td><Td>{r.avg ?? "—"} / {r.max}</Td>
              <Td><form action={decideMarks} className="flex gap-2"><input type="hidden" name="scheduleId" value={r.id} />
                <Button type="submit" name="decision" value="publish" variant="accent" className="h-8 px-3">Approve & publish</Button>
                <Button type="submit" name="decision" value="return" variant="secondary" className="h-8 px-3">Return</Button></form></Td></tr>)}
          </tbody></Table>)}
      </Section>
      <Section title="Exams">
        {d.list.length === 0 ? <EmptyState title="No exams yet" body="Create your first exam above." /> : (
          <Table><THead cols={["Exam", "Schedules", "With published results"]} /><tbody>{d.list.map((e) => <tr key={e.id}><Td>{e.name}</Td><Td>{e.schedules}</Td><Td><Badge tone={e.published === e.schedules && e.schedules > 0 ? "success" : "neutral"}>{e.published} / {e.schedules}</Badge></Td></tr>)}</tbody></Table>)}
      </Section>
    </>
  );
}
