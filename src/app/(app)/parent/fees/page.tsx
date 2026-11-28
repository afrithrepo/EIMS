import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader } from "@/components/ui/card";
import { FeesView } from "@/components/views/FeesView";
import { ChildPicker, resolveChild } from "@/components/views/ChildPicker";

export const metadata: Metadata = { title: "Fees" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const p = await requirePrincipal("parent");
  const { kids, selected } = await resolveChild(p, (await searchParams).child);
  return (<><PageHeader title="Fees" /><ChildPicker kids={kids} selected={selected} base="/parent/fees" />{selected && <FeesView p={p} studentId={selected} />}</>);
}
