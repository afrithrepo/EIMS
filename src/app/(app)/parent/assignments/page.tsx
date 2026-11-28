import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader } from "@/components/ui/card";
import { AssignmentsView } from "@/components/views/AssignmentsView";
import { ChildPicker, resolveChild } from "@/components/views/ChildPicker";

export const metadata: Metadata = { title: "Assignments" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const p = await requirePrincipal("parent");
  const { kids, selected } = await resolveChild(p, (await searchParams).child);
  return (<><PageHeader title="Assignments" /><ChildPicker kids={kids} selected={selected} base="/parent/assignments" />{selected && <AssignmentsView p={p} studentId={selected} canSubmit={false} />}</>);
}
