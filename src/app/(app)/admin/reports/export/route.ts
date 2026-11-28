import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { getPrincipal } from "@/lib/auth/principal";
import { can } from "@/lib/rbac/authorize";
import { withTenant } from "@/lib/db/tenant";
import { classes, enrollments, sections, students } from "@/db/schema/index";
import { attendanceByStudent, displayStatus, invoicesFor } from "@/lib/services/queries";
import { currentYearId } from "@/lib/services/scope";
import { audit } from "@/lib/audit";
import { daysAgoISO, pct, todayISO, toCsv } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = await getPrincipal();
  if (!p || p.mustSetPassword) return new NextResponse("Unauthorized", { status: 401 });
  if (!can(p, "report:export", { institutionId: p.institutionId })) return new NextResponse("Forbidden", { status: 403 });
  const type = req.nextUrl.searchParams.get("type");
  const days = [7, 30, 90].includes(Number(req.nextUrl.searchParams.get("days"))) ? Number(req.nextUrl.searchParams.get("days")) : 30;
  const ctx = { institutionId: p.institutionId!, userId: p.userId };
  let rows: Record<string, unknown>[] = [];
  const today = todayISO();
  await withTenant(ctx, async (tx) => {
    if (type === "attendance") rows = (await attendanceByStudent(tx, "all", daysAgoISO(days))).map((r) => ({ student: r.name, days_recorded: r.total, days_present: r.present, days_absent: r.absent, attendance_percent: pct(r.present, r.total) }));
    else if (type === "fees") rows = (await invoicesFor(tx, "all")).map((i) => ({ invoice: i.invoiceNo, student: i.student, due_date: i.dueDate, total_inr: i.totalPaise / 100, paid_inr: i.paidPaise / 100, status: displayStatus(i, today) }));
    else if (type === "students") {
      const yr = await currentYearId(tx);
      rows = (await tx.select({ adm: students.admissionNo, first: students.firstName, last: students.lastName, cls: classes.name, sec: sections.name, status: students.status })
        .from(students).leftJoin(enrollments, and(eq(enrollments.studentId, students.id), yr ? eq(enrollments.academicYearId, yr) : undefined)).leftJoin(sections, eq(sections.id, enrollments.sectionId)).leftJoin(classes, eq(classes.id, sections.classId))
        .where(isNull(students.deletedAt)).orderBy(asc(classes.name), asc(sections.name), asc(students.firstName)))
        .map((r) => ({ admission_no: r.adm, first_name: r.first, last_name: r.last, class: r.cls, section: r.sec, status: r.status }));
    } else rows = [];
    if (rows.length) await audit(tx, { institutionId: ctx.institutionId, actorUserId: p.userId, action: "report.export", entityType: "report", reason: String(type), after: { rows: rows.length } });
  });
  if (!["attendance", "fees", "students"].includes(String(type))) return new NextResponse("Unknown report", { status: 400 });
  return new NextResponse(toCsv(rows) || "no data", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${today}.csv"`, "Cache-Control": "no-store" } });
}
