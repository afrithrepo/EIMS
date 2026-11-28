import { withTenant } from "@/lib/db/tenant";
import { authorize } from "@/lib/rbac/authorize";
import type { Session } from "@/lib/auth/principal";
import { gradeFor, gradeScaleMap, publishedMarks } from "@/lib/services/queries";
import { fmtDate, pct } from "@/lib/format";
import { Table, THead, Td, Section } from "@/components/ui/misc";
import { EmptyState } from "@/components/ui/card";

export async function ResultsView({ p, studentId }: { p: Session; studentId: string }) {
  authorize(p, "marks:read", { institutionId: p.institutionId, studentId });
  const { rows, scales } = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => ({
    rows: await publishedMarks(tx, [studentId]), scales: await gradeScaleMap(tx),
  }));
  if (!rows.length) return <EmptyState title="No published results yet" body="Results appear here after your school publishes them." />;
  const byExam = new Map<string, typeof rows>();
  for (const r of rows) byExam.set(r.examId, [...(byExam.get(r.examId) ?? []), r]);
  return (
    <>
      {[...byExam.values()].map((list) => {
        const scored = list.filter((r) => !r.absent && r.score != null);
        const got = scored.reduce((a, r) => a + Number(r.score), 0), max = scored.reduce((a, r) => a + r.max, 0);
        const bands = list[0].scaleId ? scales.get(list[0].scaleId) : undefined;
        return (
          <Section key={list[0].examId} title={`${list[0].exam} · ${fmtDate(list[0].date)}`}>
            <Table><THead cols={["Subject", "Marks", "Percent", "Grade"]} /><tbody>
              {list.map((r) => {
                const pc = r.absent || r.score == null ? null : pct(Number(r.score), r.max);
                return <tr key={r.subject}><Td>{r.subject}</Td><Td>{r.absent ? "Absent" : `${Number(r.score)} / ${r.max}`}</Td><Td>{pc == null ? "—" : `${pc}%`}</Td><Td>{pc == null ? "—" : gradeFor(pc, bands)}</Td></tr>;
              })}
              <tr className="bg-canvas/60 font-medium"><Td>Total</Td><Td>{got} / {max}</Td><Td>{pct(got, max)}%</Td><Td>{gradeFor(pct(got, max), bands)}</Td></tr>
            </tbody></Table>
          </Section>
        );
      })}
    </>
  );
}
