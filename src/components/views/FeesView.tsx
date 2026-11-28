import { eq, inArray } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { payments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import type { Session } from "@/lib/auth/principal";
import { displayStatus, invoicesFor } from "@/lib/services/queries";
import { formatINR, fmtDate, todayISO } from "@/lib/format";
import { Badge, Section, Table, THead, Td } from "@/components/ui/misc";
import { EmptyState, StatCard } from "@/components/ui/card";

const tone = { paid: "success", overdue: "danger", partially_paid: "warning", issued: "info", void: "neutral" } as const;

export async function FeesView({ p, studentId }: { p: Session; studentId: string }) {
  authorize(p, "invoice:read", { institutionId: p.institutionId, studentId });
  const { invs, pays } = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const invs = await invoicesFor(tx, [studentId]);
    const pays = invs.length ? await tx.select().from(payments).where(inArray(payments.invoiceId, invs.map((i) => i.id))) : [];
    return { invs, pays };
  });
  if (!invs.length) return <EmptyState title="No invoices yet" body="Fee invoices appear here once the school issues them." />;
  const today = todayISO();
  const due = invs.reduce((a, i) => a + Math.max(0, i.totalPaise - i.paidPaise), 0);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Outstanding" value={formatINR(due)} />
        <StatCard label="Paid so far" value={formatINR(invs.reduce((a, i) => a + i.paidPaise, 0))} />
        <StatCard label="Invoices" value={invs.length} />
      </div>
      <p className="mt-4 rounded-lg bg-royal-50 px-3 py-2 text-sm text-royal-700">Online payment is not enabled yet. Please pay at the school office; payments are recorded here by the school.</p>
      <Section title="Invoices">
        <Table><THead cols={["Invoice", "Due", "Total", "Paid", "Status"]} /><tbody>
          {invs.map((i) => { const s = displayStatus(i, today) as keyof typeof tone; return (
            <tr key={i.id}><Td>{i.invoiceNo}</Td><Td>{fmtDate(i.dueDate)}</Td><Td>{formatINR(i.totalPaise)}</Td><Td>{formatINR(i.paidPaise)}</Td><Td><Badge tone={tone[s]}>{s.replace("_", " ")}</Badge></Td></tr>); })}
        </tbody></Table>
      </Section>
      {pays.length > 0 && (
        <Section title="Payment history">
          <Table><THead cols={["Date", "Amount", "Method"]} /><tbody>
            {pays.filter((x) => x.status === "succeeded").map((x) => <tr key={x.id}><Td>{fmtDate(x.paidAt ?? x.createdAt)}</Td><Td>{formatINR(x.amountPaise)}</Td><Td>{x.method}</Td></tr>)}
          </tbody></Table>
        </Section>
      )}
    </>
  );
}
