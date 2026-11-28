"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { consents, enrollments, parents, parentStudentLinks, sections, students, users } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { insertUser } from "@/lib/services/accounts";
import { currentYearId } from "@/lib/services/scope";
import { provisionAuthUser } from "@/lib/auth/provision";
import { isUnique, UserError } from "@/lib/flash";
import { todayISO } from "@/lib/format";

export type CreateState = { error?: string; credentials?: { label: string; username: string; password: string }[] };
const opt = z.string().trim().max(120).optional().or(z.literal(""));
const schema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(60), lastName: opt,
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date of birth"),
  admissionNo: z.string().trim().min(2, "Admission number is required").max(30).regex(/^[A-Za-z0-9/_-]+$/, "Admission number can use letters, numbers, - _ /"),
  sectionId: z.string().uuid("Choose a section"),
  guardianName: opt, guardianEmail: z.string().trim().toLowerCase().email().optional().or(z.literal("")),
});

export async function createStudent(_p: CreateState, fd: FormData): Promise<CreateState> {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "student:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) return { error: d.error.issues[0].message };
  const v = d.data;
  if (new Date(v.dob) > new Date()) return { error: "Date of birth can't be in the future." };
  const username = v.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, "");
  const wantsGuardian = !!v.guardianName && !!v.guardianEmail;
  const newUsers: { id: string; role: "student" | "parent"; label: string; username: string }[] = [];
  try {
    await withTenant(ctx, async (tx) => {
      const yr = await currentYearId(tx);
      if (!yr) throw new UserError("Create an academic year first (Academics).");
      const [sec] = await tx.select({ id: sections.id }).from(sections).where(eq(sections.id, v.sectionId)).limit(1);
      if (!sec) throw new UserError("Section not found.");
      const uid = await insertUser(tx, { institutionId: ctx.institutionId, role: "student", fullName: [v.firstName, v.lastName].filter(Boolean).join(" "), email: `${username}@students.local`, username });
      newUsers.push({ id: uid, role: "student", label: `Student ${v.firstName}`, username });
      const [stu] = await tx.insert(students).values({ institutionId: ctx.institutionId, userId: uid, admissionNo: v.admissionNo, firstName: v.firstName, lastName: v.lastName || null, dob: v.dob, admittedOn: todayISO() }).returning({ id: students.id });
      await tx.insert(enrollments).values({ institutionId: ctx.institutionId, studentId: stu.id, academicYearId: yr, sectionId: v.sectionId });
      if (fd.get("consentCore") === "on") await tx.insert(consents).values({ institutionId: ctx.institutionId, studentId: stu.id, purpose: "core_academic", noticeVersion: "v1", grantedByUserId: p.userId, evidence: { recordedBy: p.userId, via: "admission_form" } });
      if (fd.get("consentAi") === "on") await tx.insert(consents).values({ institutionId: ctx.institutionId, studentId: stu.id, purpose: "ai_assistance", noticeVersion: "v1", grantedByUserId: p.userId, evidence: { recordedBy: p.userId, via: "admission_form" } });
      if (wantsGuardian) {
        let [par] = await tx.select({ id: parents.id }).from(parents).where(and(eq(parents.email, v.guardianEmail!), isNull(parents.deletedAt))).limit(1);
        if (!par) {
          const pun = `p${username}`;
          const puid = await insertUser(tx, { institutionId: ctx.institutionId, role: "parent", fullName: v.guardianName!, email: v.guardianEmail!, username: pun });
          newUsers.push({ id: puid, role: "parent", label: `Guardian ${v.guardianName}`, username: pun });
          [par] = await tx.insert(parents).values({ institutionId: ctx.institutionId, userId: puid, fullName: v.guardianName!, email: v.guardianEmail! }).returning({ id: parents.id });
        }
        await tx.insert(parentStudentLinks).values({ institutionId: ctx.institutionId, parentId: par.id, studentId: stu.id, relationship: "guardian", verifiedAt: new Date(), verifiedBy: p.userId });
      }
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "student.create", entityType: "student", entityId: stu.id });
    });
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    if (isUnique(e)) return { error: "That admission number or guardian email already exists." };
    throw e;
  }
  const credentials: NonNullable<CreateState["credentials"]> = [];
  try {
    for (const u of newUsers) { const { tempPassword } = await provisionAuthUser({ id: u.id, role: u.role, institutionId: ctx.institutionId }); credentials.push({ label: u.label, username: u.username, password: tempPassword }); }
  } catch { return { error: "Student saved, but creating a login failed. Check Supabase settings and retry from the student's profile.", credentials }; }
  revalidatePath("/admin/students");
  return { credentials };
}
