import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePrincipal } from "@/lib/auth/principal";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { announcements } from "@/db/schema/index";
import { authorize, can } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { flash } from "@/lib/flash";
import { loadAnnouncements } from "@/components/views/Announcements";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Flash, Label, Select, Textarea, Section } from "@/components/ui/misc";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

const schema = z.object({ title: z.string().trim().min(3).max(150), body: z.string().trim().min(3).max(5000), audience: z.enum(["all", "teacher", "student", "parent"]) });

async function create(fd: FormData) {
  "use server";
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "announcement:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash("/announcements", "error", "Enter a title and a message.");
  await withTenant(ctx, async (tx) => {
    const [a] = await tx.insert(announcements).values({
      institutionId: ctx.institutionId, authorId: p.userId, title: d.data!.title, body: d.data!.body,
      audience: d.data!.audience === "all" ? {} : { roles: [d.data!.audience] },
    }).returning({ id: announcements.id });
    await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "announcement.create", entityType: "announcement", entityId: a.id });
  });
  revalidatePath("/announcements");
  flash("/announcements", "ok", "Announcement published.");
}

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = await requirePrincipal();
  const sp = await searchParams;
  const rows = await loadAnnouncements(p, 30);
  return (
    <>
      <PageHeader title="Announcements" />
      <Flash {...sp} />
      {can(p, "announcement:create") && (
        <Card className="mb-6">
          <form action={create} className="space-y-3">
            <Field id="title" label="Title" required maxLength={150} />
            <div><Label htmlFor="body">Message</Label><Textarea id="body" name="body" required maxLength={5000} /></div>
            <div className="max-w-xs"><Label htmlFor="audience">Audience</Label>
              <Select id="audience" name="audience"><option value="all">Everyone</option><option value="teacher">Teachers</option><option value="student">Students</option><option value="parent">Parents</option></Select></div>
            <Button type="submit" variant="accent">Publish</Button>
          </form>
        </Card>
      )}
      <Section title="Recent">
        {rows.length === 0 ? <EmptyState title="No announcements yet" body="Published announcements appear here." /> :
          <div className="space-y-3">{rows.map((a) => <Card key={a.id}><p className="font-medium text-navy-900">{a.title}</p><p className="mt-1 whitespace-pre-line text-sm text-muted">{a.body}</p><p className="mt-2 text-xs text-muted">{fmtDate(a.createdAt)}</p></Card>)}</div>}
      </Section>
    </>
  );
}
