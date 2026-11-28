"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionContext } from "@/lib/auth/guard";
import { withTenant } from "@/lib/db/tenant";
import { assignments, submissions } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import { sectionOfStudent } from "@/lib/services/scope";
import { flash } from "@/lib/flash";

const schema = z.object({ assignmentId: z.string().uuid(), answer: z.string().trim().min(1).max(5000) });

export async function submitAssignment(fd: FormData) {
  const { p, ctx } = await actionContext("student");
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success || !p.studentId) flash("/student/assignments", "error", "Please enter an answer.");
  const { assignmentId, answer } = d.data!;
  authorize(p, "submission:create", { institutionId: p.institutionId, studentId: p.studentId });
  const ok = await withTenant(ctx, async (tx) => {
    const [a] = await tx.select({ sectionId: assignments.sectionId }).from(assignments).where(eq(assignments.id, assignmentId)).limit(1);
    if (!a || a.sectionId !== (await sectionOfStudent(tx, p.studentId!))) return false; // must be in the student's own section
    const [existing] = await tx.select({ score: submissions.score }).from(submissions).where(and(eq(submissions.assignmentId, assignmentId), eq(submissions.studentId, p.studentId!))).limit(1);
    if (existing?.score != null) return false; // graded work is locked
    await tx.insert(submissions).values({ institutionId: p.institutionId!, assignmentId, studentId: p.studentId!, answer })
      .onConflictDoUpdate({ target: [submissions.assignmentId, submissions.studentId], set: { answer, submittedAt: new Date() } });
    return true;
  });
  revalidatePath("/student/assignments");
  flash("/student/assignments", ok ? "ok" : "error", ok ? "Submitted." : "This assignment can't be submitted.");
}
