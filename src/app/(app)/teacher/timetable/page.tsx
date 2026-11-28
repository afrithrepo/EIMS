import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { teacherIdFor } from "@/lib/services/scope";
import { PageHeader } from "@/components/ui/card";
import { Timetable, slotsForTeacher } from "@/components/views/Timetable";

export const metadata: Metadata = { title: "Timetable" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const p = await requirePrincipal("teacher");
  const slots = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const t = await teacherIdFor(tx, p.userId); return t ? slotsForTeacher(tx, t) : [];
  });
  return (<><PageHeader title="My timetable" /><Timetable slots={slots} /></>);
}
