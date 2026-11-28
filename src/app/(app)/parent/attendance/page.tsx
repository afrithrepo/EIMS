import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader } from "@/components/ui/card";
import { AttendanceView } from "@/components/views/AttendanceView";
import { ChildPicker, resolveChild } from "@/components/views/ChildPicker";

export const metadata: Metadata = { title: "Attendance" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const p = await requirePrincipal("parent");
  const { kids, selected } = await resolveChild(p, (await searchParams).child);
  return (<><PageHeader title="Attendance" /><ChildPicker kids={kids} selected={selected} base="/parent/attendance" />{selected && <AttendanceView p={p} studentId={selected} />}</>);
}
