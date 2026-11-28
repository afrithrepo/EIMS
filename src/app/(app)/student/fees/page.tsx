import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader, EmptyState } from "@/components/ui/card";
import { FeesView } from "@/components/views/FeesView";

export const metadata: Metadata = { title: "Fees" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const p = await requirePrincipal("student");
  return (<><PageHeader title="Fees" />{p.studentId ? <FeesView p={p} studentId={p.studentId} /> : <EmptyState title="Profile not linked" body="Ask your administrator to link your account to your student record." />}</>);
}
