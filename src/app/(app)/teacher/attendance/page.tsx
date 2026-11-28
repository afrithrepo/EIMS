import type { Metadata } from "next";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { attendance, classes, enrollments, sections, students } from "@/db/schema/index";
import { currentYearId } from "@/lib/services/scope";
import { todayISO } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Flash, Label, Select, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { saveAttendance } from "./actions";

export const metadata: Metadata = { title: "Attendance" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ section?: string; date?: string; ok?: string; error?: string }> }) {
  const p = await requirePrincipal("teacher");
  const sp = await searchParams;
  const ids = [...(p.sectionIds ?? [])];
  if (!ids.length) return <><PageHeader title="Attendance" /><EmptyState title="No classes assigned" body="Ask your administrator to assign you to class sections." /></>;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayISO();
  const data = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const secs = await tx.select({ id: sections.id, name: sections.name, cls: classes.name }).from(sections).innerJoin(classes, eq(classes.id, sections.classId)).where(inArray(sections.id, ids)).orderBy(asc(classes.name), asc(sections.name));
    const sel = secs.find((s) => s.id === sp.section)?.id ?? secs[0]?.id;
    const yr = await currentYearId(tx);
    const roster = sel && yr ? await tx.select({ id: students.id, first: students.firstName, last: students.lastName, roll: enrollments.rollNo }).from(enrollments).innerJoin(students, eq(students.id, enrollments.studentId)).where(and(eq(enrollments.sectionId, sel), eq(enrollments.academicYearId, yr))).orderBy(asc(students.firstName)) : [];
    const existing = sel ? await tx.select({ studentId: attendance.studentId, status: attendance.status }).from(attendance).where(and(eq(attendance.sectionId, sel), eq(attendance.date, date), isNull(attendance.subjectId))) : [];
    return { secs, sel, roster, existing: new Map(existing.map((e) => [e.studentId, e.status])) };
  });
  return (
    <>
      <PageHeader title="Attendance" subtitle="Mark the daily register for your class" />
      <Flash ok={sp.ok} error={sp.error} />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <div><Label htmlFor="section">Class</Label><Select id="section" name="section" defaultValue={data.sel}>{data.secs.map((s) => <option key={s.id} value={s.id}>{s.cls}-{s.name}</option>)}</Select></div>
        <div><Label htmlFor="date">Date</Label><input id="date" name="date" type="date" max={todayISO()} defaultValue={date} className="h-10 rounded-lg border border-line bg-white px-3 text-sm" /></div>
        <Button type="submit" variant="secondary">Load</Button>
      </form>
      {data.roster.length === 0 ? <EmptyState title="No students in this class" body="Students appear here once they are enrolled." /> : (
        <form action={saveAttendance}>
          <input type="hidden" name="sectionId" value={data.sel} /><input type="hidden" name="date" value={date} />
          <Table><THead cols={["Student", "Status"]} /><tbody>
            {data.roster.map((s) => (
              <tr key={s.id}><Td>{s.first} {s.last}</Td><Td>
                <Select name={`s_${s.id}`} defaultValue={data.existing.get(s.id) ?? "present"} aria-label={`Status for ${s.first}`} className="w-36">
                  <option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option>
                </Select></Td></tr>))}
          </tbody></Table>
          <div className="mt-4"><Button type="submit" variant="accent">Save attendance</Button></div>
        </form>
      )}
    </>
  );
}
