import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader, EmptyState } from "@/components/ui/card";
import { ResultsView } from "@/components/views/ResultsView";

export const metadata: Metadata = { title: "Results" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const p = await requirePrincipal("student");
  return (<><PageHeader title="Results" />{p.studentId ? <ResultsView p={p} studentId={p.studentId} /> : <EmptyState title="Profile not linked" body="Ask your administrator to link your account to your student record." />}</>);
}
