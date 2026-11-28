/**
 * Demo data: ONE fictional institution ("Greenfield Public School", code: demo-school)
 * 1 administrator, 10 teachers, 100 students, 30 parents, 10 sections, 5 subjects, attendance, exams, marks, fees, assignments, announcements.
 * All data is fictional. Safe to re-run: skips data if present and (re)provisions any missing logins.
 * Requires: DATABASE_ADMIN_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, AUTH_EMAIL_DOMAIN, DEMO_PASSWORD
 * Optional: PLATFORM_ADMIN_EMAIL (creates a Media Hive super admin, username = that email, code "platform")
 */
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createClient } from "@supabase/supabase-js";
import { and, eq, isNull } from "drizzle-orm";
import * as s from "./schema/index";

const need = (k: string) => { const v = process.env[k]; if (!v) { console.error(`Missing env ${k}`); process.exit(1); } return v; };
const PASSWORD = need("DEMO_PASSWORD");
if (PASSWORD.length < 10 || !/[a-z]/.test(PASSWORD) || !/[A-Z]/.test(PASSWORD) || !/\d/.test(PASSWORD)) { console.error("DEMO_PASSWORD needs 10+ chars with upper, lower and a digit."); process.exit(1); }
const AUTH_DOMAIN = need("AUTH_EMAIL_DOMAIN");
const sb = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { autoRefreshToken: false, persistSession: false } });
const client = postgres(need("DATABASE_ADMIN_URL"), { max: 1, prepare: false });
const db = drizzle(client, { schema: s });

// deterministic PRNG so the demo is reproducible
let seed = 20260101; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const chunk = async <T,>(rows: T[], n: number, f: (c: T[]) => Promise<unknown>) => { for (let i = 0; i < rows.length; i += n) await f(rows.slice(i, i + n)); };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const dayOffset = (n: number) => iso(new Date(Date.now() - n * 86400000));

const FIRST = ["Aarav", "Vivaan", "Aditya", "Arjun", "Ishaan", "Kabir", "Rohan", "Dev", "Kiran", "Nikhil", "Ananya", "Diya", "Meera", "Saanvi", "Isha", "Kavya", "Riya", "Tara", "Neha", "Pooja"];
const LAST = ["Sharma", "Iyer", "Nair", "Reddy", "Patel", "Menon", "Kumar", "Singh", "Das", "Pillai", "Rao", "Joshi", "Gupta", "Bose", "Naidu"];
const SUBJECTS = [["MATH", "Mathematics"], ["SCI", "Science"], ["ENG", "English"], ["SST", "Social Studies"], ["HIN", "Hindi"]];
const CLASSES = [6, 7, 8, 9, 10];
const BANDS = [{ grade: "A1", min: 91, max: 100 }, { grade: "A2", min: 81, max: 90.99 }, { grade: "B1", min: 71, max: 80.99 }, { grade: "B2", min: 61, max: 70.99 }, { grade: "C1", min: 51, max: 60.99 }, { grade: "C2", min: 41, max: 50.99 }, { grade: "D", min: 33, max: 40.99 }, { grade: "E", min: 0, max: 32.99 }];

async function seedRbacCheck() {
  const r = await db.select().from(s.roles).where(and(eq(s.roles.key, "teacher"), isNull(s.roles.institutionId)));
  if (!r.length) { console.error("Run `npm run db:seed:rbac` first."); process.exit(1); }
}

async function seedData(): Promise<string> {
  const existing = await db.select().from(s.institutions).where(eq(s.institutions.code, "demo-school"));
  if (existing.length) { console.log("Demo institution already present; skipping data."); return existing[0].id; }
  const roleRows = await db.select().from(s.roles).where(isNull(s.roles.institutionId));
  const roleId = (k: string) => roleRows.find((r) => r.key === k)!.id;

  return db.transaction(async (tx) => {
    const [inst] = await tx.insert(s.institutions).values({ code: "demo-school", name: "Greenfield Public School (Demo)", board: "CBSE", status: "active", aiEarlyWarningEnabled: false }).returning();
    const I = inst.id;
    const mkUser = async (role: string, fullName: string, username: string) => {
      const [u] = await tx.insert(s.users).values({ institutionId: I, fullName, username, email: `${username}@demo-school.example`, status: "active", mustSetPassword: false }).returning({ id: s.users.id });
      await tx.insert(s.userRoles).values({ userId: u.id, roleId: roleId(role) });
      return u.id;
    };
    const [yr] = await tx.insert(s.academicYears).values({ institutionId: I, label: "2026-27", startsOn: "2026-06-01", endsOn: "2027-03-31", isCurrent: true }).returning();
    const [scale] = await tx.insert(s.gradeScales).values({ institutionId: I, name: "Standard 8-point", bands: BANDS }).returning();

    const adminUser = await mkUser("institution_admin", "Meenakshi Raman", "admin");
    const subj = await tx.insert(s.subjects).values(SUBJECTS.map(([code, name]) => ({ institutionId: I, code, name }))).returning();
    const cls = await tx.insert(s.classes).values(CLASSES.map((c) => ({ institutionId: I, academicYearId: yr.id, name: String(c), level: c }))).returning();
    const secs = await tx.insert(s.sections).values(cls.flatMap((c) => ["A", "B"].map((n) => ({ institutionId: I, classId: c.id, name: n, capacity: 40 })))).returning();
    await tx.insert(s.classSubjects).values(cls.flatMap((c) => subj.map((sb) => ({ institutionId: I, classId: c.id, subjectId: sb.id }))));

    // 10 teachers (+ logins)
    const teachers: { id: string; userId: string }[] = [];
    for (let t = 0; t < 10; t++) {
      const name = `${FIRST[(t * 3) % 20]} ${LAST[(t * 2) % 15]}`, un = `teacher${String(t + 1).padStart(2, "0")}`;
      const uid = await mkUser("teacher", name, un);
      const [row] = await tx.insert(s.teachers).values({ institutionId: I, userId: uid, employeeNo: `T${String(t + 1).padStart(3, "0")}`, fullName: name, qualification: "B.Ed" }).returning({ id: s.teachers.id });
      teachers.push({ id: row.id, userId: uid });
    }
    // teacher for (section si, subject j) = (si + 2j) % 10 : never double-booked in the timetable
    const teacherFor = (si: number, j: number) => teachers[(si + 2 * j) % 10];
    for (let si = 0; si < secs.length; si++) await tx.update(s.sections).set({ classTeacherId: teachers[si].id }).where(eq(s.sections.id, secs[si].id));
    await tx.insert(s.teacherAssignments).values(secs.flatMap((sec, si) => subj.map((sb, j) => ({ institutionId: I, teacherId: teacherFor(si, j).id, sectionId: sec.id, subjectId: sb.id }))));

    // timetable: 5 days x 5 periods
    const periods = [["09:00", "09:45"], ["09:50", "10:35"], ["10:50", "11:35"], ["11:40", "12:25"], ["13:15", "14:00"]];
    const slots = [];
    for (let si = 0; si < secs.length; si++) for (let d = 1; d <= 5; d++) for (let pI = 0; pI < 5; pI++) {
      const j = (pI + d) % 5; slots.push({ institutionId: I, academicYearId: yr.id, sectionId: secs[si].id, subjectId: subj[j].id, teacherId: teacherFor(si, j).id, weekday: d, startsAt: periods[pI][0], endsAt: periods[pI][1], room: `R${100 + si}` });
    }
    await chunk(slots, 300, (c) => tx.insert(s.timetableSlots).values(c));

    // 100 students: 10 per section; first 20 get logins
    const stu: { id: string; si: number; idx: number; userId: string | null }[] = [];
    for (let i = 0; i < 100; i++) {
      const si = Math.floor(i / 10), level = CLASSES[Math.floor(si / 2)];
      const first = FIRST[i % 20], last = LAST[(i * 7) % 15], adm = `GF-2026-${String(i + 1).padStart(3, "0")}`;
      const userId = i < 20 ? await mkUser("student", `${first} ${last}`, `student${String(i + 1).padStart(3, "0")}`) : null;
      const [row] = await tx.insert(s.students).values({ institutionId: I, userId, admissionNo: adm, firstName: first, lastName: last, dob: `${2026 - level - 5}-0${1 + (i % 9)}-1${i % 9}`, gender: i % 2 ? "F" : "M", admittedOn: "2026-06-01" }).returning({ id: s.students.id });
      stu.push({ id: row.id, si, idx: i, userId });
    }
    await chunk(stu, 100, (c) => tx.insert(s.enrollments).values(c.map((x) => ({ institutionId: I, studentId: x.id, academicYearId: yr.id, sectionId: secs[x.si].id, rollNo: String((x.idx % 10) + 1) }))));
    // DPDP: demo guardians have given both consents. Real institutions must collect these.
    await chunk(stu, 100, (c) => tx.insert(s.consents).values(c.flatMap((x) => ["core_academic", "ai_assistance"].map((purpose) => ({ institutionId: I, studentId: x.id, purpose, noticeVersion: "v1", evidence: { demo: true } })))));

    // 30 parents; parent k guards students 2k and 2k+1
    for (let k = 0; k < 30; k++) {
      const name = `${pick(FIRST)} ${LAST[(k * 4) % 15]}`, un = `parent${String(k + 1).padStart(2, "0")}`;
      const uid = await mkUser("parent", name, un);
      const [par] = await tx.insert(s.parents).values({ institutionId: I, userId: uid, fullName: name, email: `${un}@demo-school.example` }).returning({ id: s.parents.id });
      await tx.insert(s.parentStudentLinks).values([2 * k, 2 * k + 1].map((i) => ({ institutionId: I, parentId: par.id, studentId: stu[i].id, relationship: k % 2 ? "mother" : "father", verifiedAt: new Date() })));
    }

    // attendance: last 20 weekdays. Students 7 and 23 are deliberately irregular (to demo detection).
    const weekdays: string[] = []; for (let d = 1; weekdays.length < 20; d++) { const dt = new Date(Date.now() - d * 86400000); if (![0, 6].includes(dt.getUTCDay())) weekdays.push(iso(dt)); }
    const att = [];
    for (const x of stu) for (const date of weekdays) {
      const irregular = x.idx === 7 || x.idx === 23, r = rnd();
      const status = irregular ? (r < 0.5 ? "absent" : "present") : r < 0.9 ? "present" : r < 0.96 ? "absent" : r < 0.99 ? "late" : "excused";
      att.push({ institutionId: I, studentId: x.id, sectionId: secs[x.si].id, date, status: status as "present", markedBy: teachers[x.si].userId, source: "manual" });
    }
    await chunk(att, 500, (c) => tx.insert(s.attendance).values(c));

    // exams: UT1 (published, /50) and Half-Yearly (/100; classes 6A..7B submitted & pending approval)
    const [ut] = await tx.insert(s.exams).values({ institutionId: I, academicYearId: yr.id, name: "Unit Test 1", term: "T1", gradeScaleId: scale.id, status: "published" }).returning();
    const [hy] = await tx.insert(s.exams).values({ institutionId: I, academicYearId: yr.id, name: "Half-Yearly", term: "T1", gradeScaleId: scale.id, status: "draft" }).returning();
    const schedule = async (examId: string, date: string, max: number) => tx.insert(s.examSchedules).values(secs.flatMap((sec) => subj.map((sb) => ({ institutionId: I, examId, sectionId: sec.id, subjectId: sb.id, examDate: date, maxMarks: max, passMarks: Math.round(max * 0.33) })))).returning();
    const utS = await schedule(ut.id, dayOffset(70), 50), hyS = await schedule(hy.id, dayOffset(14), 100);
    const secIndex = new Map(secs.map((x, i) => [x.id, i]));
    const mk = (sch: { id: string; sectionId: string; subjectId: string; maxMarks: number }, st: "published" | "pending_approval") => {
      const si = secIndex.get(sch.sectionId)!, j = subj.findIndex((x) => x.id === sch.subjectId);
      return stu.filter((x) => x.si === si).map((x) => {
        const base = 0.45 + rnd() * 0.5, drop = x.idx === 7 && st === "pending_approval" ? 0.25 : 0;
        return { institutionId: I, examScheduleId: sch.id, studentId: x.id, score: String(Math.max(5, Math.round(sch.maxMarks * Math.min(1, base - drop)))), status: st, enteredBy: teacherFor(si, j).userId, approvedBy: st === "published" ? adminUser : null, approvedAt: st === "published" ? new Date() : null };
      });
    };
    await chunk(utS.flatMap((x) => mk(x, "published")), 500, (c) => tx.insert(s.marks).values(c));
    await chunk(hyS.filter((x) => (secIndex.get(x.sectionId) ?? 9) < 4).flatMap((x) => mk(x, "pending_approval")), 500, (c) => tx.insert(s.marks).values(c));

    // fees
    const fs1 = await tx.insert(s.feeStructures).values(cls.map((c) => ({ institutionId: I, academicYearId: yr.id, classId: c.id, name: "Term 1 tuition", amountPaise: (12000 + (c.level ?? 6) * 500) * 100, frequency: "term" }))).returning();
    const fs2 = await tx.insert(s.feeStructures).values(cls.map((c) => ({ institutionId: I, academicYearId: yr.id, classId: c.id, name: "Term 2 tuition", amountPaise: (12000 + (c.level ?? 6) * 500) * 100, frequency: "term" }))).returning();
    for (const x of stu) {
      const c = cls[Math.floor(x.si / 2)];
      for (const [n, fsList, due] of [[1, fs1, "2026-07-10"], [2, fs2, "2026-12-15"]] as const) {
        const fsr = fsList.find((f) => f.classId === c.id)!, total = fsr.amountPaise, r = rnd();
        const paid = n === 1 ? (r < 0.88 ? total : r < 0.94 ? Math.round(total / 2) : 0) : (r < 0.3 ? total : r < 0.4 ? Math.round(total / 2) : 0);
        const [inv] = await tx.insert(s.invoices).values({ institutionId: I, studentId: x.id, invoiceNo: `INV-26-T${n}-${String(x.idx + 1).padStart(3, "0")}`, dueDate: due, status: paid >= total ? "paid" : paid > 0 ? "partially_paid" : "issued", totalPaise: total }).returning({ id: s.invoices.id });
        await tx.insert(s.invoiceItems).values({ institutionId: I, invoiceId: inv.id, feeStructureId: fsr.id, description: fsr.name, amountPaise: total });
        if (paid > 0) await tx.insert(s.payments).values({ institutionId: I, invoiceId: inv.id, amountPaise: paid, method: pick(["upi", "cash", "card"]), gateway: "offline", idempotencyKey: `seed-${inv.id}`, status: "succeeded", paidAt: new Date(Date.now() - 20 * 86400000), createdBy: adminUser });
      }
    }

    // assignments (Maths + Science per section) and submissions
    const asg = [];
    for (let si = 0; si < secs.length; si++) for (const j of [0, 1]) for (const [k, title, due] of [[0, "Chapter practice set", -6], [1, "Weekend worksheet", 5]] as const)
      asg.push({ institutionId: I, sectionId: secs[si].id, subjectId: subj[j].id, teacherId: teacherFor(si, j).id, title: `${SUBJECTS[j][1]}: ${title}`, body: "Complete all questions neatly and submit your answers.", kind: "assignment", dueAt: new Date(Date.now() + due * 86400000), maxScore: 10 });
    const asgRows = await tx.insert(s.assignments).values(asg).returning();
    const subs = [];
    for (const a of asgRows) { const past = a.dueAt! < new Date(); for (const x of stu.filter((q) => secs[q.si].id === a.sectionId)) if (rnd() < (past ? 0.75 : 0.3)) subs.push({ institutionId: I, assignmentId: a.id, studentId: x.id, answer: "Submitted answers (demo).", score: past && rnd() < 0.8 ? String(5 + Math.floor(rnd() * 6)) : null, feedback: past ? "Good effort." : null }); }
    await chunk(subs, 500, (c) => tx.insert(s.submissions).values(c));

    await tx.insert(s.announcements).values([
      { institutionId: I, authorId: adminUser, title: "Half-Yearly results", body: "Results will be published after teacher moderation. Parents will be notified.", audience: {} },
      { institutionId: I, authorId: adminUser, title: "Parent-teacher meeting", body: "PTM is scheduled for the first Saturday of next month, 9:00 AM to 12:00 PM.", audience: { roles: ["parent", "teacher"] } },
      { institutionId: I, authorId: adminUser, title: "Fee reminder", body: "Term 2 fees are due on 15 December. Please pay at the school office.", audience: { roles: ["parent"] } },
      { institutionId: I, authorId: adminUser, title: "Staff meeting", body: "Staff meeting on Friday after school to plan the annual day.", audience: { roles: ["teacher"] } },
    ]);
    return I;
  });
}

async function provision(institutionId: string | null) {
  const rows = await db.select({ id: s.users.id, role: s.roles.key, inst: s.users.institutionId, username: s.users.username })
    .from(s.users).innerJoin(s.userRoles, eq(s.userRoles.userId, s.users.id)).innerJoin(s.roles, eq(s.roles.id, s.userRoles.roleId))
    .where(and(isNull(s.users.authUserId), institutionId ? eq(s.users.institutionId, institutionId) : isNull(s.users.institutionId)));
  let n = 0;
  for (const u of rows) {
    const { data, error } = await sb.auth.admin.createUser({ email: `${u.id}@${AUTH_DOMAIN}`, password: PASSWORD, email_confirm: true, app_metadata: { role: u.role, institution_id: u.inst } });
    if (error || !data.user) { console.warn(`  ! ${u.username}: ${error?.message}`); continue; }
    await db.update(s.users).set({ authUserId: data.user.id }).where(eq(s.users.id, u.id)); n++;
  }
  console.log(`Provisioned ${n}/${rows.length} logins`);
}

async function seedPlatform() {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.toLowerCase(); if (!email) return;
  const exists = await db.select({ id: s.users.id }).from(s.users).where(and(isNull(s.users.institutionId), eq(s.users.email, email)));
  if (exists.length) return;
  const [r] = await db.select().from(s.roles).where(and(eq(s.roles.key, "super_admin"), isNull(s.roles.institutionId)));
  const [u] = await db.insert(s.users).values({ institutionId: null, fullName: "Platform Admin", email, username: email, status: "active", mustSetPassword: false }).returning({ id: s.users.id });
  await db.insert(s.userRoles).values({ userId: u.id, roleId: r.id });
  await provision(null);
  console.log(`Platform admin: code "platform", username ${email}`);
}

await seedRbacCheck();
const inst = await seedData();
await provision(inst);
await seedPlatform();
console.log(`
Demo accounts (institution code: demo-school; password: the DEMO_PASSWORD you set)
  admin                       Institution administrator
  teacher01 … teacher10       Teachers
  student001 … student020     Students (100 student records exist; first 20 have logins)
  parent01 … parent30         Parents (parent01 is guardian of student001 and student002)`);
await client.end();
