import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { attendanceBySection, attendanceByStudent } from "@/lib/services/queries";
import { daysAgoISO, pct } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Section, Select, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Attendance" };
export const dynamic = "force-dynamic";
const THRESHOLD = 75;

export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const since = daysAgoISO(days);
  const { secs, studs } = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => ({
    secs: await attendanceBySection(tx, "all", since), studs: await attendanceByStudent(tx, "all", since),
  }));
  const low = studs.map((s) => ({ ...s, rate: pct(s.present, s.total) })).filter((s) => s.total >= 3 && s.rate < THRESHOLD).sort((a, b) => a.rate - b.rate);
  return (
    <>
      <PageHeader title="Attendance" subtitle="Monitor attendance across the institution" />
      <form method="get" className="mb-4 flex items-center gap-2"><Select name="days" defaultValue={String(days)} className="w-40" aria-label="Period"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></Select><Button variant="secondary" type="submit">Apply</Button></form>
      {secs.length === 0 ? <EmptyState title="No attendance in this period" body="Attendance appears once teachers mark registers." /> : (
        <>
          <Section title="By class"><Table><THead cols={["Class", "Attendance", "Records"]} /><tbody>
            {[...secs].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })).map((s) => { const r = pct(s.present, s.total); return <tr key={s.sectionId}><Td>{s.label}</Td><Td><Badge tone={r < THRESHOLD ? "danger" : "success"}>{r}%</Badge></Td><Td>{s.total}</Td></tr>; })}</tbody></Table></Section>
          <Section title={`Students below ${THRESHOLD}% (${low.length})`}>
            {low.length === 0 ? <p className="text-sm text-muted">No students below the threshold in this period.</p> : (
              <Table><THead cols={["Student", "Attendance", "Days absent"]} /><tbody>{low.map((s) => <tr key={s.studentId}><Td>{s.name}</Td><Td><Badge tone="danger">{s.rate}%</Badge></Td><Td>{s.absent}</Td></tr>)}</tbody></Table>)}
          </Section>
        </>)}
    </>
  );
}
