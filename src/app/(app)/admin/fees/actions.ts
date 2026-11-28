"use server";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { invoices, payments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { notifyFamilies } from "@/lib/services/notify";
import { formatINR } from "@/lib/format";
import { flash, UserError } from "@/lib/flash";

const back = "/admin/fees";
const schema = z.object({ invoiceId: z.string().uuid(), amount: z.coerce.number().positive().max(10_000_000), method: z.enum(["cash", "upi", "card", "bank_transfer", "cheque"]) });

export async function recordPayment(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "payment:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash(back, "error", "Enter a valid amount and method.");
  const paise = Math.round(d.data!.amount * 100);
  try {
    await withTenant(ctx, async (tx) => {
      const [inv] = await tx.select().from(invoices).where(eq(invoices.id, d.data!.invoiceId)).for("update").limit(1); // lock row: no double-pay races
      if (!inv) throw new UserError("Invoice not found.");
      const [{ paid }] = await tx.select({ paid: sql<number>`coalesce(sum(${payments.amountPaise}), 0)::float8` }).from(payments).where(sql`${payments.invoiceId} = ${inv.id} and ${payments.status} = 'succeeded'`);
      const due = inv.totalPaise - paid;
      if (due <= 0) throw new UserError("This invoice is already fully paid.");
      if (paise > due) throw new UserError(`Amount exceeds the outstanding ${formatINR(due)}.`);
      await tx.insert(payments).values({ institutionId: ctx.institutionId, invoiceId: inv.id, amountPaise: paise, method: d.data!.method, gateway: "offline", idempotencyKey: randomUUID(), status: "succeeded", paidAt: new Date(), createdBy: p.userId });
      await tx.update(invoices).set({ status: paid + paise >= inv.totalPaise ? "paid" : "partially_paid" }).where(eq(invoices.id, inv.id));
      await notifyFamilies(tx, ctx.institutionId, [inv.studentId], { type: "payment", title: "Payment received", body: `${formatINR(paise)} received for invoice ${inv.invoiceNo}.`, dedupeKey: `payment:${inv.id}:${paid + paise}` });
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "payment.record", entityType: "invoice", entityId: inv.id, after: { paise, method: d.data!.method } });
    });
  } catch (e) { if (e instanceof UserError) flash(back, "error", e.message); throw e; }
  revalidatePath(back); flash(back, "ok", "Payment recorded.");
}
