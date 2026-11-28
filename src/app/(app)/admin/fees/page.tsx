import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { displayStatus, invoicesFor } from "@/lib/services/queries";
import { formatINR, fmtDate, todayISO } from "@/lib/format";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { Badge, Flash, Select, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { recordPayment } from "./actions";

export const metadata: Metadata = { title: "Fees" };
export const dynamic = "force-dynamic";
const tone = { paid: "success", overdue: "danger", partially_paid: "warning", issued: "info", void: "neutral" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string; error?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const sp = await searchParams;
  const today = todayISO();
  const all = (await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) => invoicesFor(tx, "all"))).map((i) => ({ ...i, shown: displayStatus(i, today) }));
  const rows = (sp.status ? all.filter((i) => i.shown === sp.status) : all).slice(0, 150);
  const billed = all.reduce((a, i) => a + i.totalPaise, 0), paid = all.reduce((a, i) => a + i.paidPaise, 0);
  const overdue = all.filter((i) => i.shown === "overdue").reduce((a, i) => a + (i.totalPaise - i.paidPaise), 0);
  return (
    <>
      <PageHeader title="Fees" subtitle="Invoices and offline payment recording" />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-4 sm:grid-cols-4"><StatCard label="Billed" value={formatINR(billed)} /><StatCard label="Collected" value={formatINR(paid)} /><StatCard label="Outstanding" value={formatINR(billed - paid)} /><StatCard label="Overdue" value={formatINR(overdue)} /></div>
      <form method="get" className="my-4 flex items-center gap-2"><Select name="status" defaultValue={sp.status ?? ""} className="w-48" aria-label="Filter by status"><option value="">All invoices</option><option value="overdue">Overdue</option><option value="issued">Issued</option><option value="partially_paid">Partially paid</option><option value="paid">Paid</option></Select><Button variant="secondary" type="submit">Filter</Button></form>
      {rows.length === 0 ? <EmptyState title="No invoices" body="Invoices appear here once issued." /> : (
        <Table><THead cols={["Invoice", "Student", "Due", "Total", "Paid", "Status", "Record payment"]} /><tbody>
          {rows.map((i) => { const open = i.totalPaise - i.paidPaise; return (
            <tr key={i.id}><Td>{i.invoiceNo}</Td><Td>{i.student}</Td><Td>{fmtDate(i.dueDate)}</Td><Td>{formatINR(i.totalPaise)}</Td><Td>{formatINR(i.paidPaise)}</Td>
              <Td><Badge tone={tone[i.shown as keyof typeof tone]}>{i.shown.replace("_", " ")}</Badge></Td>
              <Td>{open > 0 && <form action={recordPayment} className="flex gap-1"><input type="hidden" name="invoiceId" value={i.id} />
                <input name="amount" type="number" step="0.01" min="1" max={open / 100} defaultValue={open / 100} aria-label={`Amount for ${i.invoiceNo}`} className="h-8 w-24 rounded-lg border border-line px-2 text-sm" />
                <select name="method" aria-label="Method" className="h-8 rounded-lg border border-line px-1 text-sm"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank</option><option value="cheque">Cheque</option></select>
                <Button type="submit" variant="accent" className="h-8 px-3">Save</Button></form>}</Td></tr>); })}
        </tbody></Table>)}
    </>
  );
}
