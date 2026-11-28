import { desc, isNull } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { announcements } from "@/db/schema/index";
import type { Session } from "@/lib/auth/principal";
import { fmtDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui/card";

export async function loadAnnouncements(p: Session, limit: number) {
  const rows = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
    tx.select().from(announcements).where(isNull(announcements.deletedAt)).orderBy(desc(announcements.createdAt)).limit(50));
  return rows.filter((a) => !a.audience.roles?.length || a.audience.roles.includes(p.role)).slice(0, limit);
}
export async function LatestAnnouncements({ p }: { p: Session }) {
  const rows = await loadAnnouncements(p, 3);
  if (!rows.length) return <EmptyState title="No announcements" body="School announcements will appear here." />;
  return <div className="space-y-3">{rows.map((a) => <Card key={a.id}><p className="font-medium text-navy-900">{a.title}</p><p className="mt-1 line-clamp-2 text-sm text-muted">{a.body}</p><p className="mt-2 text-xs text-muted">{fmtDate(a.createdAt)}</p></Card>)}</div>;
}
