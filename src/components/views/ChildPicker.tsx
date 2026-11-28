import Link from "next/link";
import { inArray } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { students } from "@/db/schema/index";
import type { Session } from "@/lib/auth/principal";
import { EmptyState } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Resolves ?child= against the parent's VERIFIED links only; falls back to the first child. */
export async function resolveChild(p: Session, child?: string) {
  const ids = [...(p.childStudentIds ?? [])];
  if (!ids.length) return { kids: [], selected: null };
  const kids = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, (tx) =>
    tx.select({ id: students.id, name: students.firstName }).from(students).where(inArray(students.id, ids)));
  const selected = kids.find((k) => k.id === child)?.id ?? kids[0]?.id ?? null;
  return { kids, selected };
}
export function ChildPicker({ kids, selected, base }: { kids: { id: string; name: string }[]; selected: string | null; base: string }) {
  if (!kids.length) return <EmptyState title="No children linked yet" body="The school links your account after verifying the relationship. Contact the school office if this is unexpected." />;
  if (kids.length === 1) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Select child">
      {kids.map((k) => <Link key={k.id} href={`${base}?child=${k.id}`} role="tab" aria-selected={k.id === selected}
        className={cn("rounded-full border px-3 py-1 text-sm", k.id === selected ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-white text-ink hover:bg-canvas")}>{k.name}</Link>)}
    </div>
  );
}
