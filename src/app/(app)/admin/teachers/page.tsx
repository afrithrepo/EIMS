import type { Metadata } from "next";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { classes, sections, subjects, teacherAssignments, teachers } from "@/db/schema/index";
import { currentYearId } from "@/lib/services/scope";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Flash, Label, Select, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { AddTeacherForm } from "./AddTeacherForm";
import { assignTeacher } from "./actions";

export const metadata: Metadata = { title: "Teachers" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const sp = await searchParams;
  const d = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const yr = await currentYearId(tx);
    const rows = await tx.select({ id: teachers.id, name: teachers.fullName, emp: teachers.employeeNo, status: teachers.status, load: sql<number>`(select count(*) from ${teacherAssignments} where ${teacherAssignments.teacherId} = ${teachers.id})::int` })
      .from(teachers).where(isNull(teachers.deletedAt)).orderBy(asc(teachers.fullName));
    const secs = await tx.select({ id: sections.id, cls: classes.name, sec: sections.name }).from(sections).innerJoin(classes, eq(classes.id, sections.classId)).where(yr ? eq(classes.academicYearId, yr) : undefined).orderBy(asc(classes.name), asc(sections.name));
    const subs = await tx.select({ id: subjects.id, name: subjects.name }).from(subjects).where(isNull(subjects.deletedAt)).orderBy(asc(subjects.name));
    return { rows, secs, subs };
  });
  return (
    <>
      <PageHeader title="Teachers" subtitle={`${d.rows.length} teachers`} />
      <Flash ok={sp.ok} error={sp.error} />
      <details className="mb-4 rounded-xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-navy-900">Add a teacher</summary><div className="mt-4"><AddTeacherForm /></div></details>
      {d.rows.length > 0 && d.secs.length > 0 && d.subs.length > 0 && (
        <details className="mb-6 rounded-xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-navy-900">Assign a teacher to a class and subject</summary>
          <form action={assignTeacher} className="mt-4 grid items-end gap-3 sm:grid-cols-4">
            <div><Label htmlFor="teacherId">Teacher</Label><Select id="teacherId" name="teacherId" required>{d.rows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
            <div><Label htmlFor="sectionId">Class</Label><Select id="sectionId" name="sectionId" required>{d.secs.map((s) => <option key={s.id} value={s.id}>{s.cls}-{s.sec}</option>)}</Select></div>
            <div><Label htmlFor="subjectId">Subject</Label><Select id="subjectId" name="subjectId" required>{d.subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <Button type="submit" variant="accent">Assign</Button></form></details>)}
      {d.rows.length === 0 ? <EmptyState title="No teachers yet" body="Add your first teacher above." /> : (
        <Table><THead cols={["Employee no", "Name", "Class-subject assignments", "Status"]} /><tbody>
          {d.rows.map((t) => <tr key={t.id}><Td>{t.emp}</Td><Td>{t.name}</Td><Td>{t.load}</Td><Td>{t.status}</Td></tr>)}</tbody></Table>)}
    </>
  );
}
