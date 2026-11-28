"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { enrollments, examSchedules, marks, teacherAssignments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { teacherIdFor } from "@/lib/services/scope";
import { flash, UserError } from "@/lib/flash";

export async function saveMarks(fd: FormData) {
  const { p, ctx } = await actionContext("teacher");
  const scheduleId = String(fd.get("scheduleId") ?? "");
  const submit = fd.get("intent") === "submit";
  const back = "/teacher/marks";
  if (!/^[0-9a-f-]{36}$/i.test(scheduleId)) flash(back, "error", "Invalid request.");
  try {
    await withTenant(ctx, async (tx) => {
      const [sch] = await tx.select().from(examSchedules).where(eq(examSchedules.id, scheduleId)).limit(1);
      if (!sch) throw new UserError("Exam schedule not found.");
      authorize(p, submit ? "marks:submit" : "marks:update", { institutionId: p.institutionId, sectionId: sch.sectionId });
      const tid = await teacherIdFor(tx, p.userId);
      const [ta] = tid ? await tx.select({ id: teacherAssignments.id }).from(teacherAssignments).where(and(eq(teacherAssignments.teacherId, tid), eq(teacherAssignments.sectionId, sch.sectionId), eq(teacherAssignments.subjectId, sch.subjectId))).limit(1) : [];
      if (!ta) throw new UserError("You are not assigned to this subject and class.");

      const roster = await tx.select({ id: enrollments.studentId }).from(enrollments).where(eq(enrollments.sectionId, sch.sectionId));
      const existing = await tx.select({ studentId: marks.studentId, status: marks.status }).from(marks).where(eq(marks.examScheduleId, scheduleId));
      if (existing.some((m) => m.status === "pending_approval" || m.status === "published")) throw new UserError("These marks are already submitted and locked.");

      const rows = roster.map((r) => {
        const absent = fd.get(`a_${r.id}`) === "on";
        const raw = String(fd.get(`m_${r.id}`) ?? "").trim();
        let score: string | null = null;
        if (!absent && raw !== "") {
          const n = Number(raw);
          if (!Number.isFinite(n) || n < 0 || n > sch.maxMarks) throw new UserError(`Marks must be between 0 and ${sch.maxMarks}.`);
          score = String(n);
        }
        if (submit && !absent && score === null) throw new UserError("Enter marks (or mark absent) for every student before submitting.");
        return { institutionId: ctx.institutionId, examScheduleId: scheduleId, studentId: r.id, score, isAbsent: absent, status: (submit ? "pending_approval" : "draft") as "pending_approval" | "draft", enteredBy: p.userId, origin: "human" };
      });
      for (const r of rows)
        await tx.insert(marks).values(r).onConflictDoUpdate({
          target: [marks.examScheduleId, marks.studentId, marks.version],
          set: { score: r.score, isAbsent: r.isAbsent, status: r.status, enteredBy: p.userId },
        });
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: submit ? "marks.submit" : "marks.save_draft", entityType: "exam_schedule", entityId: scheduleId, after: { students: rows.length } });
    });
  } catch (e) {
    if (e instanceof UserError) flash(back, "error", e.message, { schedule: scheduleId });
    throw e;
  }
  revalidatePath(back);
  flash(back, "ok", submit ? "Submitted for approval." : "Draft saved.", { schedule: scheduleId });
}
