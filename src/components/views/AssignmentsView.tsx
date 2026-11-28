import { and, desc, eq } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { assignments, subjects, submissions } from "@/db/schema/index";
import { authorize } from "@/lib/rbac/authorize";
import type { Session } from "@/lib/auth/principal";
import { sectionOfStudent } from "@/lib/services/scope";
import { fmtDate } from "@/lib/format";
import { Badge, Textarea } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { submitAssignment } from "@/app/(app)/student/actions";

export async function AssignmentsView({ p, studentId, canSubmit }: { p: Session; studentId: string; canSubmit: boolean }) {
  authorize(p, "assignment:read", { institutionId: p.institutionId, studentId });
  const rows = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const sec = await sectionOfStudent(tx, studentId);
    if (!sec) return [];
    return tx.select({
      id: assignments.id, title: assignments.title, body: assignments.body, dueAt: assignments.dueAt, max: assignments.maxScore, subject: subjects.name,
      answer: submissions.answer, score: submissions.score, feedback: submissions.feedback, submittedAt: submissions.submittedAt,
    }).from(assignments).innerJoin(subjects, eq(subjects.id, assignments.subjectId))
      .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, studentId)))
      .where(eq(assignments.sectionId, sec)).orderBy(desc(assignments.dueAt)).limit(30);
  });
  if (!rows.length) return <EmptyState title="No assignments yet" body="Assignments from teachers appear here." />;
  const now = new Date();
  return (
    <div className="space-y-3">
      {rows.map((a) => {
        const graded = a.score != null, submitted = !!a.submittedAt, late = !submitted && a.dueAt && a.dueAt < now;
        return (
          <Card key={a.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-medium text-navy-900">{a.title}</p><p className="text-xs text-muted">{a.subject} · Due {fmtDate(a.dueAt)}</p></div>
              {graded ? <Badge tone="success">Graded {Number(a.score)}{a.max ? ` / ${a.max}` : ""}</Badge> : submitted ? <Badge tone="info">Submitted</Badge> : late ? <Badge tone="danger">Overdue</Badge> : <Badge tone="warning">Pending</Badge>}
            </div>
            {a.body && <p className="mt-2 whitespace-pre-line text-sm text-muted">{a.body}</p>}
            {a.feedback && <p className="mt-2 rounded-lg bg-canvas px-3 py-2 text-sm"><span className="font-medium">Teacher feedback:</span> {a.feedback}</p>}
            {canSubmit && !graded && (
              <form action={submitAssignment} className="mt-3 space-y-2">
                <input type="hidden" name="assignmentId" value={a.id} />
                <Textarea name="answer" required maxLength={5000} defaultValue={a.answer ?? ""} placeholder="Type your answer" aria-label={`Answer for ${a.title}`} />
                <Button type="submit" variant="accent">{submitted ? "Update submission" : "Submit"}</Button>
              </form>
            )}
          </Card>
        );
      })}
    </div>
  );
}
