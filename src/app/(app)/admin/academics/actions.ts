"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { academicYears, classes, sections, subjects } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { currentYearId } from "@/lib/services/scope";
import { flash, isUnique, UserError } from "@/lib/flash";

const back = "/admin/academics";
const classSchema = z.object({ name: z.string().trim().min(1).max(30), sections: z.string().trim().min(1).max(60) });

export async function addClass(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "academic:create");
  const d = classSchema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash(back, "error", "Enter a class name and at least one section, e.g. A,B.");
  const names = [...new Set(d.data!.sections.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 12);
  try {
    await withTenant(ctx, async (tx) => {
      const yr = await currentYearId(tx);
      if (!yr) throw new UserError("No current academic year. Create one first.");
      const [c] = await tx.insert(classes).values({ institutionId: ctx.institutionId, academicYearId: yr, name: d.data!.name }).returning({ id: classes.id });
      await tx.insert(sections).values(names.map((n) => ({ institutionId: ctx.institutionId, classId: c.id, name: n.slice(0, 10) })));
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "class.create", entityType: "class", entityId: c.id });
    });
  } catch (e) { if (e instanceof UserError) flash(back, "error", e.message); if (isUnique(e)) flash(back, "error", "That class already exists."); throw e; }
  revalidatePath(back); flash(back, "ok", "Class added.");
}

const subjSchema = z.object({ code: z.string().trim().toUpperCase().min(2).max(12).regex(/^[A-Z0-9]+$/), name: z.string().trim().min(2).max(60) });
export async function addSubject(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "academic:create");
  const d = subjSchema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash(back, "error", "Enter a subject code (letters/numbers) and name.");
  try { await withTenant(ctx, (tx) => tx.insert(subjects).values({ institutionId: ctx.institutionId, ...d.data! })); }
  catch (e) { if (isUnique(e)) flash(back, "error", "That subject code already exists."); throw e; }
  revalidatePath(back); flash(back, "ok", "Subject added.");
}

const yearSchema = z.object({ label: z.string().trim().min(4).max(20), startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
export async function addYear(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "academic:create");
  const d = yearSchema.safeParse(Object.fromEntries(fd));
  if (!d.success || d.data.endsOn <= d.data.startsOn) flash(back, "error", "Enter a label and a valid date range.");
  try { await withTenant(ctx, async (tx) => {
    const yr = await currentYearId(tx);
    await tx.insert(academicYears).values({ institutionId: ctx.institutionId, ...d.data!, isCurrent: !yr });
  }); } catch (e) { if (isUnique(e)) flash(back, "error", "That academic year already exists."); throw e; }
  revalidatePath(back); flash(back, "ok", "Academic year added.");
}
