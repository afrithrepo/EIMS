import type { Metadata } from "next";
import { and, count, eq, isNull } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { academicYears, classes, students, teachers } from "@/db/schema/index";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/card";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const p = await requirePrincipal("institution_admin");
  const ctx = { institutionId: p.institutionId!, userId: p.userId };
  // All figures are live counts from the database, scoped to this institution by RLS.
  const [studentCount, teacherCount, classCount, yearCount] = await withTenant(ctx, async (tx) => {
    const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
    return Promise.all([
      n(tx.select({ n: count() }).from(students).where(and(isNull(students.deletedAt), eq(students.status, "active")))),
      n(tx.select({ n: count() }).from(teachers).where(and(isNull(teachers.deletedAt), eq(teachers.status, "active")))),
      n(tx.select({ n: count() }).from(classes).where(isNull(classes.deletedAt))),
      n(tx.select({ n: count() }).from(academicYears)),
    ]);
  });
  const steps = [
    { label: "Create an academic year", done: yearCount > 0 },
    { label: "Add classes and sections", done: classCount > 0 },
    { label: "Add teachers", done: teacherCount > 0 },
    { label: "Admit students", done: studentCount > 0 },
  ];
  return (
    <>
      <PageHeader title="Dashboard" subtitle={p.institutionName ?? undefined} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active students" value={studentCount} />
        <StatCard label="Active teachers" value={teacherCount} />
        <StatCard label="Classes" value={classCount} />
      </div>
      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Setup progress</h2>
      <Card>
        <ul className="space-y-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span aria-hidden className={s.done ? "h-2.5 w-2.5 rounded-full bg-teal-500" : "h-2.5 w-2.5 rounded-full border border-line"} />
              <span className={s.done ? "text-muted line-through" : "text-ink"}>{s.label}</span>
              <span className="sr-only">{s.done ? "Done" : "Not done"}</span>
            </li>
          ))}
        </ul>
      </Card>
      <div className="mt-8">
        <EmptyState title="Attendance, fees and performance will appear here" body="These charts use live data once attendance, exams and fee modules are released." />
      </div>
    </>
  );
}
