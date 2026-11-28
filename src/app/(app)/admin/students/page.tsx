import type { Metadata } from "next";
import { and, asc, eq, ilike, isNull, or } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { classes, enrollments, sections, students } from "@/db/schema/index";
import { currentYearId } from "@/lib/services/scope";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { AddStudentForm } from "./AddStudentForm";

export const metadata: Metadata = { title: "Students" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const { rows, secs } = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const yr = await currentYearId(tx);
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    const rows = await tx.select({ id: students.id, adm: students.admissionNo, first: students.firstName, last: students.lastName, status: students.status, cls: classes.name, sec: sections.name })
      .from(students).leftJoin(enrollments, and(eq(enrollments.studentId, students.id), yr ? eq(enrollments.academicYearId, yr) : undefined))
      .leftJoin(sections, eq(sections.id, enrollments.sectionId)).leftJoin(classes, eq(classes.id, sections.classId))
      .where(and(isNull(students.deletedAt), q ? or(ilike(students.firstName, like), ilike(students.lastName, like), ilike(students.admissionNo, like)) : undefined))
      .orderBy(asc(classes.name), asc(sections.name), asc(students.firstName)).limit(200);
    const secs = await tx.select({ id: sections.id, cls: classes.name, sec: sections.name }).from(sections).innerJoin(classes, eq(classes.id, sections.classId)).where(yr ? eq(classes.academicYearId, yr) : undefined).orderBy(asc(classes.name), asc(sections.name));
    return { rows, secs: secs.map((s) => ({ id: s.id, label: `Class ${s.cls}-${s.sec}` })) };
  });
  return (
    <>
      <PageHeader title="Students" subtitle={`${rows.length} shown`} />
      <details className="mb-6 rounded-xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-navy-900">Add a student</summary>
        <div className="mt-4">{secs.length ? <AddStudentForm sections={secs} /> : <p className="text-sm text-muted">Create classes and sections under Academics first.</p>}</div></details>
      <form method="get" className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search name or admission number" aria-label="Search students" className="h-10 w-full max-w-sm rounded-lg border border-line bg-white px-3 text-sm" /><Button type="submit" variant="secondary">Search</Button></form>
      {rows.length === 0 ? <EmptyState title="No students found" body={q ? "Try a different search." : "Add your first student above."} /> : (
        <Table><THead cols={["Adm. no", "Name", "Class", "Status"]} /><tbody>
          {rows.map((r) => <tr key={r.id}><Td>{r.adm}</Td><Td>{r.first} {r.last}</Td><Td>{r.cls ? `${r.cls}-${r.sec}` : "—"}</Td><Td><Badge tone={r.status === "active" ? "success" : "neutral"}>{r.status}</Badge></Td></tr>)}
        </tbody></Table>)}
    </>
  );
}
