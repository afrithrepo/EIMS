"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { teacherAssignments, teachers } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { insertUser } from "@/lib/services/accounts";
import { provisionAuthUser } from "@/lib/auth/provision";
import { flash, isUnique } from "@/lib/flash";

export type TeacherState = { error?: string; credentials?: { label: string; username: string; password: string }[] };
const schema = z.object({
  fullName: z.string().trim().min(2, "Name is required").max(100), email: z.string().trim().toLowerCase().email("Enter a valid email"),
  employeeNo: z.string().trim().min(2, "Employee number is required").max(30).regex(/^[A-Za-z0-9/_-]+$/, "Use letters, numbers, - _ /"),
});

export async function createTeacher(_p: TeacherState, fd: FormData): Promise<TeacherState> {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "teacher:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) return { error: d.error.issues[0].message };
  const username = d.data.employeeNo.toLowerCase().replace(/[^a-z0-9]/g, "");
  let uid = "";
  try {
    await withTenant(ctx, async (tx) => {
      uid = await insertUser(tx, { institutionId: ctx.institutionId, role: "teacher", fullName: d.data.fullName, email: d.data.email, username });
      const [t] = await tx.insert(teachers).values({ institutionId: ctx.institutionId, userId: uid, employeeNo: d.data.employeeNo, fullName: d.data.fullName }).returning({ id: teachers.id });
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "teacher.create", entityType: "teacher", entityId: t.id });
    });
  } catch (e) { if (isUnique(e)) return { error: "That email or employee number already exists." }; throw e; }
  try {
    const { tempPassword } = await provisionAuthUser({ id: uid, role: "teacher", institutionId: ctx.institutionId });
    revalidatePath("/admin/teachers");
    return { credentials: [{ label: d.data.fullName, username, password: tempPassword }] };
  } catch { return { error: "Teacher saved, but creating a login failed. Check Supabase settings." }; }
}

const assignSchema = z.object({ teacherId: z.string().uuid(), sectionId: z.string().uuid(), subjectId: z.string().uuid() });
export async function assignTeacher(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "teacher:update");
  const d = assignSchema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash("/admin/teachers", "error", "Choose a teacher, class and subject.");
  await withTenant(ctx, async (tx) => {
    await tx.insert(teacherAssignments).values({ institutionId: ctx.institutionId, ...d.data! }).onConflictDoNothing();
    await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "teacher.assign", entityType: "teacher", entityId: d.data!.teacherId, after: d.data });
  });
  revalidatePath("/admin/teachers");
  flash("/admin/teachers", "ok", "Assignment saved. The teacher sees it after their next page load.");
}
