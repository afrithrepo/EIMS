import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { attendance } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import type { Session } from "@/lib/auth/principal";
import { daysAgoISO, fmtDate, pct } from "@/lib/format";
import { Badge, Section, Table, THead, Td } from "@/components/ui/misc";
import { EmptyState, StatCard } from "@/components/ui/card";

export async function AttendanceView({ p, studentId }: { p: Session; studentId: string }) {
  authorize(p, "attendance:read", { institutionId: p.institutionId, studentId });
  const rows = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
    tx.select({ date: attendance.date, status: attendance.status }).from(attendance)
      .where(and(eq(attendance.studentId, studentId), isNull(attendance.subjectId), gte(attendance.date, daysAgoISO(60)))).orderBy(desc(attendance.date)));
  if (!rows.length) return <EmptyState title="No attendance recorded yet" body="Attendance appears here once teachers start marking it." />;
  const last30 = rows.filter((r) => r.date >= daysAgoISO(30));
  const present = last30.filter((r) => r.status === "present" || r.status === "late").length;
  const absent = last30.filter((r) => r.status === "absent").length;
  const rate = pct(present, last30.length);
  const missed = rows.filter((r) => r.status !== "present").slice(0, 15);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Attendance, last 30 days" value={`${rate}%`} hint={rate < 75 ? "Below the 75% requirement" : undefined} />
        <StatCard label="Days present" value={present} />
        <StatCard label="Days absent" value={absent} />
      </div>
      <Section title="Recent absences and late arrivals">
        {missed.length === 0 ? <p className="text-sm text-muted">No absences in the last 60 days.</p> : (
          <Table><THead cols={["Date", "Status"]} /><tbody>
            {missed.map((r) => <tr key={r.date}><Td>{fmtDate(r.date)}</Td><Td><Badge tone={r.status === "absent" ? "danger" : "warning"}>{r.status}</Badge></Td></tr>)}
          </tbody></Table>
        )}
      </Section>
    </>
  );
}
