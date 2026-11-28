import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { assignments, classes, enrollments, sections, teacherAssignments, teachers } from "@/db/schema/index";
import { attendanceBySection, invoicesFor } from "@/lib/services/queries";
import { daysAgoISO, formatINR, pct } from "@/lib/format";
import { AttendanceChart } from "@/components/charts/AttendanceChart";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { Section, Select, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const d = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => ({
    att: await attendanceBySection(tx, "all", daysAgoISO(days)),
    inv: await invoicesFor(tx, "all"),
    enrol: await tx.select({ cls: classes.name, n: sql<number>`count(${enrollments.id})::int` }).from(classes).leftJoin(sections, eq(sections.classId, classes.id)).leftJoin(enrollments, eq(enrollments.sectionId, sections.id)).groupBy(classes.name).orderBy(asc(classes.name)),
    load: await tx.select({ name: teachers.fullName, sections: sql<number>`count(distinct ${teacherAssignments.sectionId})::int`, assignments: sql<number>`(select count(*) from ${assignments} a where a.teacher_id = ${teachers.id})::int` })
      .from(teachers).leftJoin(teacherAssignments, eq(teacherAssignments.teacherId, teachers.id)).where(isNull(teachers.deletedAt)).groupBy(teachers.id, teachers.fullName).orderBy(asc(teachers.fullName)),
  }));
  const chart = [...d.att].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })).map((s) => ({ label: s.label, rate: pct(s.present, s.total) }));
  const billed = d.inv.reduce((a, i) => a + i.totalPaise, 0), paid = d.inv.reduce((a, i) => a + i.paidPaise, 0);
  const exports = [["attendance", "Attendance"], ["fees", "Fees"], ["students", "Students"]] as const;
  return (
    <>
      <PageHeader title="Reports" subtitle="Live analytics for your institution" />
      <div className="mb-2 flex flex-wrap items-end gap-3">
        <form method="get" className="flex items-center gap-2"><Select name="days" defaultValue={String(days)} className="w-40" aria-label="Period"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></Select><Button variant="secondary" type="submit">Apply</Button></form>
        <div className="ml-auto flex flex-wrap gap-2">{exports.map(([k, l]) => <Link key={k} href={`/admin/reports/export?type=${k}&days=${days}`} className="rounded-lg border border-line bg-white px-3 py-2 text-sm hover:bg-canvas">Export {l} (CSV)</Link>)}</div>
      </div>
      <Section title={`Attendance by class, last ${days} days`}>{chart.length ? <Card><AttendanceChart data={chart} /></Card> : <EmptyState title="No attendance data" body="Charts appear once attendance is marked." />}</Section>
      <Section title="Fee collection"><div className="grid gap-4 sm:grid-cols-3"><StatCard label="Billed" value={formatINR(billed)} /><StatCard label="Collected" value={formatINR(paid)} hint={`${pct(paid, billed)}% of billed`} /><StatCard label="Outstanding" value={formatINR(billed - paid)} /></div></Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Enrollment by class">{d.enrol.length ? <Table><THead cols={["Class", "Students"]} /><tbody>{d.enrol.map((e) => <tr key={e.cls}><Td>{e.cls}</Td><Td>{e.n}</Td></tr>)}</tbody></Table> : <EmptyState title="No classes" body="Add classes under Academics." />}</Section>
        <Section title="Teacher workload">{d.load.length ? <Table><THead cols={["Teacher", "Classes", "Assignments set"]} /><tbody>{d.load.map((t) => <tr key={t.name}><Td>{t.name}</Td><Td>{t.sections}</Td><Td>{t.assignments}</Td></tr>)}</tbody></Table> : <EmptyState title="No teachers" body="Add teachers first." />}</Section>
      </div>
      <p className="mt-6 text-xs text-muted">PDF and Excel exports are planned for the next release; CSV is available now.</p>
    </>
  );
}
