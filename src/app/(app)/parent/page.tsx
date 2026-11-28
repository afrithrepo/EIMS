import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { students } from "@/db/schema/index";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { LatestAnnouncements } from "@/components/views/Announcements";
import { Section } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function ParentDashboard() {
  const p = await requirePrincipal("parent");
  const ids = [...(p.childStudentIds ?? [])];
  const kids = ids.length
    ? await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
        tx.select({ id: students.id, first: students.firstName, last: students.lastName, adm: students.admissionNo }).from(students).where(inArray(students.id, ids)))
    : [];
  return (
    <>
      <PageHeader title={`Welcome, ${p.fullName}`} subtitle="Your children" />
      {kids.length === 0 ? (
        <EmptyState title="No children linked yet" body="The school links your account to your children after verifying the relationship. Contact the school office if this is unexpected." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {kids.map((k) => <Card key={k.id}><p className="font-medium text-navy-900">{k.first} {k.last}</p><p className="text-sm text-muted">Admission no. {k.adm}</p></Card>)}
        </div>
      )}
    <Section title="Latest announcements"><LatestAnnouncements p={p} /></Section>
    </>
  );
}
