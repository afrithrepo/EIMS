"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { examSchedules, exams, gradeScales, marks, teacherAssignments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { currentYearId } from "@/lib/services/scope";
import { notifyFamilies } from "@/lib/services/notify";
import { flash, UserError } from "@/lib/flash";

const back = "/admin/exams";
const DEFAULT_BANDS = [
  { grade: "A1", min: 91, max: 100 }, { grade: "A2", min: 81, max: 90.99 }, { grade: "B1", min: 71, max: 80.99 }, { grade: "B2", min: 61, max: 70.99 },
  { grade: "C1", min: 51, max: 60.99 }, { grade: "C2", min: 41, max: 50.99 }, { grade: "D", min: 33, max: 40.99 }, { grade: "E", min: 0, max: 32.99 },
];
const schema = z.object({ name: z.string().trim().min(3).max(80), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), maxMarks: z.coerce.number().int().min(1).max(500) });

export async function createExam(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  authorize(p, "exam:create");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) flash(back, "error", "Enter an exam name, date and maximum marks.");
  try {
    await withTenant(ctx, async (tx) => {
      const yr = await currentYearId(tx);
      if (!yr) throw new UserError("No current academic year.");
      const pairs = await tx.select({ sectionId: teacherAssignments.sectionId, subjectId: teacherAssignments.subjectId }).from(teacherAssignments);
      if (!pairs.length) throw new UserError("Assign teachers to classes and subjects first (Teachers page).");
      let [scale] = await tx.select({ id: gradeScales.id }).from(gradeScales).limit(1);
      if (!scale) [scale] = await tx.insert(gradeScales).values({ institutionId: ctx.institutionId, name: "Standard 8-point", bands: DEFAULT_BANDS }).returning({ id: gradeScales.id });
      const [e] = await tx.insert(exams).values({ institutionId: ctx.institutionId, academicYearId: yr, name: d.data!.name, gradeScaleId: scale.id, status: "draft" }).returning({ id: exams.id });
      await tx.insert(examSchedules).values(pairs.map((x) => ({ institutionId: ctx.institutionId, examId: e.id, ...x, examDate: d.data!.date, maxMarks: d.data!.maxMarks })));
      await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "exam.create", entityType: "exam", entityId: e.id, after: { schedules: pairs.length } });
    });
  } catch (e) { if (e instanceof UserError) flash(back, "error", e.message); throw e; }
  revalidatePath(back); flash(back, "ok", "Exam created. Teachers can now enter marks.");
}

export async function decideMarks(fd: FormData) {
  const { p, ctx } = await actionContext("institution_admin");
  const scheduleId = String(fd.get("scheduleId") ?? "");
  const publish = fd.get("decision") === "publish";
  authorize(p, publish ? "marks:publish" : "marks:approve");
  if (!/^[0-9a-f-]{36}$/i.test(scheduleId)) flash(back, "error", "Invalid request.");
  await withTenant(ctx, async (tx) => {
    const changed = await tx.update(marks).set(publish ? { status: "published", approvedBy: p.userId, approvedAt: new Date() } : { status: "rejected" })
      .where(and(eq(marks.examScheduleId, scheduleId), eq(marks.status, "pending_approval"))).returning({ studentId: marks.studentId });
    if (publish && changed.length) await notifyFamilies(tx, ctx.institutionId, changed.map((c) => c.studentId), { type: "results", title: "Results published", body: "New results are available.", dedupeKey: `results:${scheduleId}` });
    await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: publish ? "marks.publish" : "marks.return", entityType: "exam_schedule", entityId: scheduleId, after: { rows: changed.length } });
  });
  revalidatePath(back); flash(back, "ok", publish ? "Marks approved and published." : "Marks returned to the teacher.");
}
