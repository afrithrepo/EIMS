import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requirePrincipal } from "@/lib/auth/principal";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { notifications } from "@/db/schema/index";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

async function markAllRead() {
  "use server";
  const { ctx } = await actionContext();
  await withTenant(ctx, (tx) => tx.update(notifications).set({ readAt: new Date(), status: "read" }).where(eq(notifications.userId, ctx.userId)));
  revalidatePath("/notifications");
}

export default async function Page() {
  const p = await requirePrincipal();
  const rows = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
    tx.select().from(notifications).where(eq(notifications.userId, p.userId)).orderBy(desc(notifications.createdAt)).limit(50));
  const unread = rows.filter((r) => !r.readAt).length;
  return (
    <>
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : "You're all caught up"} />
      {rows.length === 0 ? <EmptyState title="No notifications" body="Absence alerts, results and fee updates will appear here." /> : (
        <>
          {unread > 0 && <form action={markAllRead} className="mb-3"><Button variant="secondary" type="submit">Mark all as read</Button></form>}
          <div className="space-y-2">{rows.map((n) => (
            <Card key={n.id} className="flex items-start justify-between gap-3 py-3">
              <div><p className="text-sm font-medium text-navy-900">{n.title}</p>{n.body && <p className="text-sm text-muted">{n.body}</p>}<p className="mt-1 text-xs text-muted">{fmtDate(n.createdAt)}</p></div>
              {!n.readAt && <Badge tone="info">New</Badge>}
            </Card>))}</div>
        </>
      )}
    </>
  );
}
