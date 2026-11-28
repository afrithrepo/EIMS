import type { Metadata } from "next";
import { eq, inArray } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { classes, sections } from "@/db/schema/index";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { LatestAnnouncements } from "@/components/views/Announcements";
import { Section } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function TeacherDashboard() {
  const p = await requirePrincipal("teacher");
  const ids = [...(p.sectionIds ?? [])];
  const rows = ids.length
    ? await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
        tx.select({ id: sections.id, section: sections.name, cls: classes.name }).from(sections).innerJoin(classes, eq(classes.id, sections.classId)).where(inArray(sections.id, ids)))
    : [];
  return (
    <>
      <PageHeader title={`Welcome, ${p.fullName}`} subtitle="Your assigned classes" />
      {rows.length === 0 ? (
        <EmptyState title="No classes assigned yet" body="Your administrator assigns you to class sections and subjects. They will show up here." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => <Card key={r.id}><p className="font-medium text-navy-900">Class {r.cls} · {r.section}</p></Card>)}
        </div>
      )}
    <Section title="Latest announcements"><LatestAnnouncements p={p} /></Section>
    </>
  );
}
