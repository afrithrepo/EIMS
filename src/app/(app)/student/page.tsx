import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { LatestAnnouncements } from "@/components/views/Announcements";
import { Section } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Dashboard" };

export default async function StudentDashboard() {
  const p = await requirePrincipal("student");
  return (
    <>
      <PageHeader title={`Hello, ${p.fullName}`} subtitle={p.institutionName ?? undefined} />
      {p.studentId
        ? <EmptyState title="Your attendance, results and assignments will appear here" body="They show up as your teachers record them." />
        : <EmptyState title="Your student profile isn't linked yet" body="Ask your institution administrator to link your account to your student record." />}
    <Section title="Latest announcements"><LatestAnnouncements p={p} /></Section>
    </>
  );
}
