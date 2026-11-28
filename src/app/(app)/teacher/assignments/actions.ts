"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { assignments, enrollments, submissions, teacherAssignments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { teacherIdFor } from "@/lib/services/scope";
import { notifyFamilies } from "@/lib/services/notify";
import { flash, UserError } from "@/lib/flash";

const createSchema = z.object({
  pair: z.string().regex(/^[0-9a-f-]{36}:[0-9a-f-]{36}$/i), title: z.string().trim().min(3).max(150), body: z.string().trim().max(5000).optional(),
  kind: z.enum(["assignment", "quiz", "homework"]), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), maxScore: z.coerce.number().int().min(1).max(1000),
});

export async function createAssignment(fd: FormData) {
  const { p, ctx } = await actionContext("teacher");
  const d = createSchema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash("/teacher/assignments", "error", "Check the title, class, due date and maximum score.");
  const [sectionId, subjectId] = d.data!.pair.split(":");
  authorize(p, "assignment:create", { institutionId: p.institutionId, sectionId });
  try {
    await withTenant(ctx, async (tx) => {
      const tid = await teacherIdFor(tx, p.userId);
      const [ta] = tid ? await tx.select({ id: teacherAssignments.id }).from(teacherAssignments).where(and(eq(teacherAssignments.teacherId, tid), eq(teacherAssignments.sectionId, sectionId), eq(teacherAssignments.subjectId, subjectId))).limit(1) : [];
      if (!ta || !tid) throw new UserError("You are not assigned to this class and subject.");
      const [a] = await tx.insert(assignments).values({
        institutionId: ctx.institutionId, sectionId, subjectId, teacherId: tid, title: d.data!.title, body: d.data!.body || null,
        kind: d.data!.kind, dueAt: new Date(`${d.data!.due}T18:00:00+05:30`), maxScore: d.data!.maxScore,
      }).returning({ id: assignments.id });
      const roster = await tx.select({ id: enrollments.studentId }).from(enrollments).where(eq(enrollments.sectionId, sectionId));
      await notifyFamilies(tx, ctx.institutionId, roster.map((r) => r.id), { type: "assignment", title: `New ${d.data!.kind}: ${d.data!.title}`, body: `Due ${d.data!.due}`, dedupeKey: `assignment:${a.id}` });
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "assignment.create", entityType: "assignment", entityId: a.id });
    });
  } catch (e) { if (e instanceof UserError) flash("/teacher/assignments", "error", e.message); throw e; }
  revalidatePath("/teacher/assignments");
  flash("/teacher/assignments", "ok", "Assignment created and families notified.");
}

export async function gradeSubmissions(fd: FormData) {
  const { p, ctx } = await actionContext("teacher");
  const aid = String(fd.get("assignmentId") ?? "");
  const back = `/teacher/assignments`;
  if (!/^[0-9a-f-]{36}$/i.test(aid)) flash(back, "error", "Invalid request.");
  try {
    await withTenant(ctx, async (tx) => {
      const [a] = await tx.select().from(assignments).where(eq(assignments.id, aid)).limit(1);
      if (!a) throw new UserError("Assignment not found.");
      authorize(p, "submission:grade", { institutionId: p.institutionId, sectionId: a.sectionId });
      const subs = await tx.select({ id: submissions.id }).from(submissions).where(eq(submissions.assignmentId, aid));
      for (const s of subs) {
        const raw = String(fd.get(`g_${s.id}`) ?? "").trim();
        if (raw === "") continue;
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0 || n > (a.maxScore ?? 1000)) throw new UserError(`Scores must be between 0 and ${a.maxScore}.`);
        await tx.update(submissions).set({ score: String(n), feedback: String(fd.get(`f_${s.id}`) ?? "").slice(0, 1000) || null, gradedBy: p.userId }).where(eq(submissions.id, s.id));
      }
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "submission.grade", entityType: "assignment", entityId: aid });
    });
  } catch (e) { if (e instanceof UserError) flash(back, "error", e.message, { a: aid }); throw e; }
  revalidatePath(back);
  flash(back, "ok", "Grades saved.", { a: aid });
}
