"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { platformDb } from "@/db/platform-client";
import { academicYears, auditLogs, institutions } from "@/db/schema/index";
import { PLATFORM_CODE } from "@/lib/auth/identity";
import { requirePrincipal } from "@/lib/auth/principal";
import { authorize } from "@/lib/rbac/authorize";
import { insertUser } from "@/lib/services/accounts";
import { provisionAuthUser } from "@/lib/auth/provision";
import { isUnique } from "@/lib/flash";

export type InstState = { error?: string; credentials?: { code: string; username: string; password: string } };
const schema = z.object({
  code: z.string().trim().toLowerCase().min(2).max(40).regex(/^[a-z0-9-]+$/, "Code: lowercase letters, numbers and hyphens").refine((c) => c !== PLATFORM_CODE, "That code is reserved"),
  name: z.string().trim().min(3).max(120), board: z.string().trim().max(40).optional(),
  adminName: z.string().trim().min(2).max(100), adminEmail: z.string().trim().toLowerCase().email("Enter a valid administrator email"),
});

export async function createInstitution(_p: InstState, fd: FormData): Promise<InstState> {
  const p = await requirePrincipal("super_admin");
  authorize(p, "institution:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) return { error: d.error.issues[0].message };
  const y = new Date().getFullYear(), m = new Date().getMonth();
  const start = m >= 5 ? y : y - 1; // Indian academic year starts in June
  let adminId = "";
  try {
    await platformDb.transaction(async (tx) => {
      const [inst] = await tx.insert(institutions).values({ code: d.data.code, name: d.data.name, board: d.data.board || null, status: "trial" }).returning({ id: institutions.id });
      await tx.insert(academicYears).values({ institutionId: inst.id, label: `${start}-${String(start + 1).slice(2)}`, startsOn: `${start}-06-01`, endsOn: `${start + 1}-03-31`, isCurrent: true });
      adminId = await insertUser(tx, { institutionId: inst.id, role: "institution_admin", fullName: d.data.adminName, email: d.data.adminEmail, username: "admin" });
      await tx.insert(auditLogs).values({ institutionId: inst.id, actorUserId: p.userId, actorType: "user", action: "institution.create", entityType: "institution", entityId: inst.id });
    });
  } catch (e) { if (isUnique(e)) return { error: "That institution code is already taken." }; throw e; }
  try {
    const { tempPassword } = await provisionAuthUser({ id: adminId, role: "institution_admin", institutionId: null });
    // provisionAuthUser stores role/institution in app_metadata; institution id is informational only (authority is the DB).
    revalidatePath("/platform/institutions");
    return { credentials: { code: d.data.code, username: "admin", password: tempPassword } };
  } catch { return { error: "Institution created, but the administrator login failed to provision. Check Supabase settings." }; }
}

export async function setInstitutionStatus(fd: FormData) {
  const p = await requirePrincipal("super_admin");
  authorize(p, "institution:update");
  const id = String(fd.get("id") ?? ""), status = String(fd.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["active", "suspended", "trial"].includes(status)) return;
  await platformDb.update(institutions).set({ status: status as "active" | "suspended" | "trial" }).where(eq(institutions.id, id));
  await platformDb.insert(auditLogs).values({ institutionId: id, actorUserId: p.userId, action: "institution.status", entityType: "institution", entityId: id, after: { status } });
  revalidatePath("/platform/institutions");
}
