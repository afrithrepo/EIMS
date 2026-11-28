import type { Metadata } from "next";
import { desc, isNull } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { platformDb } from "@/db/platform-client";
import { institutions } from "@/db/schema/index";
import { fmtDate } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Table, THead, Td } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { CreateInstitutionForm } from "./CreateForm";
import { setInstitutionStatus } from "./actions";

export const metadata: Metadata = { title: "Institutions" };
export const dynamic = "force-dynamic";
const tone = { active: "success", trial: "info", suspended: "danger", deactivated: "neutral" } as const;

export default async function Page() {
  await requirePrincipal("super_admin");
  const rows = await platformDb.select().from(institutions).where(isNull(institutions.deletedAt)).orderBy(desc(institutions.createdAt));
  return (
    <>
      <PageHeader title="Institutions" subtitle="Onboard and manage customers" />
      <details className="mb-6 rounded-xl border border-line bg-white p-5"><summary className="cursor-pointer text-sm font-medium text-navy-900">Create institution</summary><div className="mt-4"><CreateInstitutionForm /></div></details>
      {rows.length === 0 ? <EmptyState title="No institutions" body="Create the first one above." /> : (
        <Table><THead cols={["Name", "Code", "Status", "Created", ""]} /><tbody>
          {rows.map((r) => <tr key={r.id}><Td>{r.name}</Td><Td>{r.code}</Td><Td><Badge tone={tone[r.status]}>{r.status}</Badge></Td><Td>{fmtDate(r.createdAt)}</Td>
            <Td><form action={setInstitutionStatus} className="flex gap-2"><input type="hidden" name="id" value={r.id} />
              {r.status !== "active" && <Button type="submit" name="status" value="active" variant="secondary" className="h-8 px-3">Activate</Button>}
              {r.status !== "suspended" && <Button type="submit" name="status" value="suspended" variant="secondary" className="h-8 px-3">Suspend</Button>}</form></Td></tr>)}
        </tbody></Table>)}
    </>
  );
}
