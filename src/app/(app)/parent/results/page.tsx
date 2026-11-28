import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader } from "@/components/ui/card";
import { ResultsView } from "@/components/views/ResultsView";
import { ChildPicker, resolveChild } from "@/components/views/ChildPicker";

export const metadata: Metadata = { title: "Results" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const p = await requirePrincipal("parent");
  const { kids, selected } = await resolveChild(p, (await searchParams).child);
  return (<><PageHeader title="Results" /><ChildPicker kids={kids} selected={selected} base="/parent/results" />{selected && <ResultsView p={p} studentId={selected} />}</>);
}
