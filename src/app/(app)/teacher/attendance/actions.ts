"use server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { attendance, enrollments } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { audit } from "@/lib/audit";
import { currentYearId } from "@/lib/services/scope";
import { notifyFamilies } from "@/lib/services/notify";
import { fmtDate, todayISO } from "@/lib/format";
import { flash } from "@/lib/flash";

const STATUSES = ["present", "absent", "late", "excused"] as const;
const schema = z.object({ sectionId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export async function saveAttendance(fd: FormData) {
  const { p, ctx } = await actionContext("teacher");
  const d = schema.safeParse({ sectionId: fd.get("sectionId"), date: fd.get("date") });
  if (!d.success) flash("/teacher/attendance", "error", "Invalid request.");
  const { sectionId, date } = d.data!;
  const back = "/teacher/attendance";
  authorize(p, "attendance:create", { institutionId: p.institutionId, sectionId }); // only assigned sections
  if (date > todayISO()) flash(back, "error", "You can't mark attendance for a future date.", { section: sectionId });

  const absentIds = await withTenant(ctx, async (tx) => {
    const yr = await currentYearId(tx);
    if (!yr) throw new Error("No current academic year");
    const roster = await tx.select({ id: enrollments.studentId }).from(enrollments).where(and(eq(enrollments.sectionId, sectionId), eq(enrollments.academicYearId, yr)));
    const rows = roster.map((r) => {
      const s = String(fd.get(`s_${r.id}`) ?? "present");
      if (!(STATUSES as readonly string[]).includes(s)) throw new Error("Invalid status");
      return { institutionId: ctx.institutionId, studentId: r.id, sectionId, date, status: s as (typeof STATUSES)[number], markedBy: p.userId };
    });
    await tx.delete(attendance).where(and(eq(attendance.sectionId, sectionId), eq(attendance.date, date), isNull(attendance.subjectId)));
    if (rows.length) await tx.insert(attendance).values(rows);
    const absent = rows.filter((r) => r.status === "absent").map((r) => r.studentId);
    if (absent.length) await notifyFamilies(tx, ctx.institutionId, absent, { type: "absence", title: "Absence recorded", body: `Marked absent on ${fmtDate(date)}.`, dedupeKey: `absence:${date}` });
    await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "attendance.save", entityType: "section", entityId: sectionId, after: { date, count: rows.length, absent: absent.length } });
    return absent;
  });
  revalidatePath(back);
  flash(back, "ok", `Attendance saved. ${absentIds.length} absent.`, { section: sectionId, date });
}
