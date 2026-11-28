import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Flash } from "@/components/ui/misc";
import { AssignmentsView } from "@/components/views/AssignmentsView";

export const metadata: Metadata = { title: "Assignments" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = await requirePrincipal("student");
  const sp = await searchParams;
  return (<><PageHeader title="Assignments" /><Flash {...sp} />{p.studentId ? <AssignmentsView p={p} studentId={p.studentId} canSubmit /> : <EmptyState title="Profile not linked" body="Ask your administrator to link your account." />}</>);
}
