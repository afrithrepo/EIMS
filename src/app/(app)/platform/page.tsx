import type { Metadata } from "next";
import { count, isNull } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { platformDb } from "@/db/platform-client";
import { institutions } from "@/db/schema/index";
import { EmptyState, PageHeader, StatCard } from "@/components/ui/card";

export const metadata: Metadata = { title: "Platform overview" };
export const dynamic = "force-dynamic";

export default async function PlatformHome() {
  await requirePrincipal("super_admin");
  const rows = await platformDb.select({ status: institutions.status, n: count() }).from(institutions).where(isNull(institutions.deletedAt)).groupBy(institutions.status);
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Institutions on EIMS" />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Institutions" value={total} />
        <StatCard label="Active" value={by.active ?? 0} />
        <StatCard label="On trial" value={by.trial ?? 0} />
      </div>
      <div className="mt-8">
        <EmptyState title="Usage and AI cost will appear here" body="Subscriptions, token usage and platform health arrive with the platform console." />
      </div>
    </>
  );
}
