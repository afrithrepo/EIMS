import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { assignments, classes, sections, students, subjects, submissions, teacherAssignments } from "@/db/schema/index";
import { teacherIdFor } from "@/lib/services/scope";
import { fmtDate, todayISO } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Flash, Label, Select, Table, THead, Td, Textarea, Section } from "@/components/ui/misc";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createAssignment, gradeSubmissions } from "./actions";

export const metadata: Metadata = { title: "Assignments" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ a?: string; ok?: string; error?: string }> }) {
  const p = await requirePrincipal("teacher");
  const sp = await searchParams;
  const data = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const tid = await teacherIdFor(tx, p.userId);
    if (!tid) return null;
    const pairs = await tx.select({ sectionId: teacherAssignments.sectionId, subjectId: teacherAssignments.subjectId, cls: classes.name, sec: sections.name, subject: subjects.name })
      .from(teacherAssignments).innerJoin(sections, eq(sections.id, teacherAssignments.sectionId)).innerJoin(classes, eq(classes.id, sections.classId)).innerJoin(subjects, eq(subjects.id, teacherAssignments.subjectId))
      .where(eq(teacherAssignments.teacherId, tid)).orderBy(asc(classes.name), asc(sections.name));
    const list = await tx.select({ id: assignments.id, title: assignments.title, dueAt: assignments.dueAt, max: assignments.maxScore, cls: classes.name, sec: sections.name, subject: subjects.name,
      subs: sql<number>`(select count(*) from ${submissions} where ${submissions.assignmentId} = ${assignments.id})::int` })
      .from(assignments).innerJoin(sections, eq(sections.id, assignments.sectionId)).innerJoin(classes, eq(classes.id, sections.classId)).innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .where(eq(assignments.teacherId, tid)).orderBy(desc(assignments.dueAt)).limit(40);
    const sel = list.find((l) => l.id === sp.a);
    const subs = sel ? await tx.select({ id: submissions.id, first: students.firstName, last: students.lastName, answer: submissions.answer, score: submissions.score, feedback: submissions.feedback })
      .from(submissions).innerJoin(students, eq(students.id, submissions.studentId)).where(eq(submissions.assignmentId, sel.id)).orderBy(asc(students.firstName)) : [];
    return { pairs, list, sel, subs };
  });
  if (!data) return <><PageHeader title="Assignments" /><EmptyState title="No teacher profile" body="Your account isn't linked to a teacher record yet." /></>;
  return (
    <>
      <PageHeader title="Assignments" subtitle="Create work for your classes and grade submissions" />
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <form action={createAssignment} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field id="title" label="Title" required maxLength={150} /></div>
          <div><Label htmlFor="pair">Class and subject</Label><Select id="pair" name="pair" required>{data.pairs.map((x) => <option key={x.sectionId + x.subjectId} value={`${x.sectionId}:${x.subjectId}`}>{x.cls}-{x.sec} · {x.subject}</option>)}</Select></div>
          <div><Label htmlFor="kind">Type</Label><Select id="kind" name="kind"><option value="assignment">Assignment</option><option value="homework">Homework</option><option value="quiz">Quiz</option></Select></div>
          <div><Label htmlFor="due">Due date</Label><input id="due" name="due" type="date" min={todayISO()} required className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" /></div>
          <Field id="maxScore" label="Maximum score" type="number" defaultValue={10} min={1} max={1000} required />
          <div className="sm:col-span-2"><Label htmlFor="body">Instructions</Label><Textarea id="body" name="body" maxLength={5000} /></div>
          <div className="sm:col-span-2"><Button type="submit" variant="accent">Create assignment</Button></div>
        </form>
      </Card>
      <Section title="Your assignments">
        {data.list.length === 0 ? <EmptyState title="Nothing created yet" body="Assignments you create will be listed here." /> : (
          <Table><THead cols={["Title", "Class", "Due", "Submissions", ""]} /><tbody>
            {data.list.map((l) => <tr key={l.id}><Td>{l.title}<span className="block text-xs text-muted">{l.subject}</span></Td><Td>{l.cls}-{l.sec}</Td><Td>{fmtDate(l.dueAt)}</Td><Td>{l.subs}</Td><Td><Link className="text-royal-600 underline" href={`/teacher/assignments?a=${l.id}`}>Grade</Link></Td></tr>)}
          </tbody></Table>)}
      </Section>
      {data.sel && (
        <Section title={`Submissions · ${data.sel.title}`}>
          {data.subs.length === 0 ? <EmptyState title="No submissions yet" body="Student submissions appear here." /> : (
            <form action={gradeSubmissions} className="space-y-3">
              <input type="hidden" name="assignmentId" value={data.sel.id} />
              {data.subs.map((s) => (
                <Card key={s.id}><p className="font-medium text-navy-900">{s.first} {s.last}</p><p className="mt-1 whitespace-pre-line text-sm text-muted">{s.answer}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-[8rem_1fr]">
                    <input name={`g_${s.id}`} type="number" step="0.5" min={0} max={data.sel!.max ?? 1000} defaultValue={s.score ?? ""} placeholder={`/ ${data.sel!.max}`} aria-label={`Score for ${s.first}`} className="h-10 rounded-lg border border-line px-3 text-sm" />
                    <input name={`f_${s.id}`} defaultValue={s.feedback ?? ""} maxLength={1000} placeholder="Feedback" aria-label={`Feedback for ${s.first}`} className="h-10 rounded-lg border border-line px-3 text-sm" /></div></Card>))}
              <Button type="submit" variant="accent">Save grades</Button>
            </form>)}
        </Section>)}
    </>
  );
}
