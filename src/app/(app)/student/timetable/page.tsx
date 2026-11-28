import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { sectionOfStudent } from "@/lib/services/scope";
import { PageHeader } from "@/components/ui/card";
import { Timetable, slotsForSection } from "@/components/views/Timetable";

export const metadata: Metadata = { title: "Timetable" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const p = await requirePrincipal("student");
  const slots = p.studentId ? await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const s = await sectionOfStudent(tx, p.studentId!); return s ? slotsForSection(tx, s) : [];
  }) : [];
  return (<><PageHeader title="Timetable" /><Timetable slots={slots} /></>);
}
