import { boolean, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { approvalStatus, attendanceStatus, id, softDelete, stamps } from "./_common";
import { tenantId } from "./platform";
import { users } from "./identity";
import { students, teachers } from "./people";
import { academicYears, sections, subjects } from "./academics";

export const attendance = pgTable("attendance", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").notNull().references(() => students.id),
  sectionId: uuid("section_id").notNull().references(() => sections.id), subjectId: uuid("subject_id").references(() => subjects.id), // null = daily
  date: date("date").notNull(), status: attendanceStatus("status").notNull(),
  markedBy: uuid("marked_by").notNull().references(() => users.id), remarks: text("remarks"), source: text("source").notNull().default("manual"), // manual|qr|rfid|biometric
  ...stamps(),
}, (t) => [uniqueIndex("att_uq").on(t.studentId, t.date, t.subjectId), index("att_section_date_idx").on(t.sectionId, t.date)]);

export const attendanceCorrections = pgTable("attendance_corrections", {
  id: id(), institutionId: tenantId(), attendanceId: uuid("attendance_id").notNull().references(() => attendance.id),
  requestedBy: uuid("requested_by").notNull().references(() => users.id), newStatus: attendanceStatus("new_status").notNull(),
  reason: text("reason").notNull(), status: approvalStatus("status").notNull().default("pending_approval"),
  decidedBy: uuid("decided_by").references(() => users.id), decidedAt: timestamp("decided_at", { withTimezone: true }), ...stamps(),
});

export const gradeScales = pgTable("grade_scales", {
  id: id(), institutionId: tenantId(), name: text("name").notNull(),
  bands: jsonb("bands").$type<{ grade: string; min: number; max: number; points?: number }[]>().notNull(), ...stamps(),
});

export const exams = pgTable("exams", {
  id: id(), institutionId: tenantId(), academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id),
  name: text("name").notNull(), term: text("term"), weightage: numeric("weightage", { precision: 5, scale: 2 }),
  gradeScaleId: uuid("grade_scale_id").references(() => gradeScales.id), status: approvalStatus("status").notNull().default("draft"),
  ...stamps(), ...softDelete(),
});

export const examSchedules = pgTable("exam_schedules", {
  id: id(), institutionId: tenantId(), examId: uuid("exam_id").notNull().references(() => exams.id),
  sectionId: uuid("section_id").notNull().references(() => sections.id), subjectId: uuid("subject_id").notNull().references(() => subjects.id),
  examDate: date("exam_date").notNull(), maxMarks: integer("max_marks").notNull(), passMarks: integer("pass_marks"), ...stamps(),
}, (t) => [uniqueIndex("es_uq").on(t.examId, t.sectionId, t.subjectId)]);

/** Versioned: edits insert a new version; only the latest approved version is published. */
export const marks = pgTable("marks", {
  id: id(), institutionId: tenantId(), examScheduleId: uuid("exam_schedule_id").notNull().references(() => examSchedules.id),
  studentId: uuid("student_id").notNull().references(() => students.id),
  version: integer("version").notNull().default(1), score: numeric("score", { precision: 6, scale: 2 }), isAbsent: boolean("is_absent").notNull().default(false),
  status: approvalStatus("status").notNull().default("draft"),
  enteredBy: uuid("entered_by").notNull().references(() => users.id), origin: text("origin").notNull().default("human"), // human | ai_draft
  approvedBy: uuid("approved_by").references(() => users.id), approvedAt: timestamp("approved_at", { withTimezone: true }), ...stamps(),
}, (t) => [uniqueIndex("marks_uq").on(t.examScheduleId, t.studentId, t.version)]);

export const reportCards = pgTable("report_cards", {
  id: id(), institutionId: tenantId(), examId: uuid("exam_id").notNull().references(() => exams.id),
  studentId: uuid("student_id").notNull().references(() => students.id), summary: jsonb("summary").notNull(), // snapshot at publish time
  status: approvalStatus("status").notNull().default("draft"), publishedAt: timestamp("published_at", { withTimezone: true }), ...stamps(),
}, (t) => [uniqueIndex("rc_uq").on(t.examId, t.studentId)]);

export const assignments = pgTable("assignments", {
  id: id(), institutionId: tenantId(), sectionId: uuid("section_id").notNull().references(() => sections.id),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id), teacherId: uuid("teacher_id").notNull().references(() => teachers.id),
  title: text("title").notNull(), body: text("body"), kind: text("kind").notNull().default("assignment"), // assignment|quiz|homework
  dueAt: timestamp("due_at", { withTimezone: true }), maxScore: integer("max_score"), origin: text("origin").notNull().default("human"),
  ...stamps(), ...softDelete(),
});

export const submissions = pgTable("submissions", {
  id: id(), institutionId: tenantId(), assignmentId: uuid("assignment_id").notNull().references(() => assignments.id),
  studentId: uuid("student_id").notNull().references(() => students.id), answer: text("answer"), fileKeys: jsonb("file_keys").$type<string[]>().default([]),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  score: numeric("score", { precision: 6, scale: 2 }), feedback: text("feedback"), gradedBy: uuid("graded_by").references(() => users.id), ...stamps(),
}, (t) => [uniqueIndex("sub_uq").on(t.assignmentId, t.studentId)]);

export const learningMaterials = pgTable("learning_materials", {
  id: id(), institutionId: tenantId(), sectionId: uuid("section_id").references(() => sections.id), subjectId: uuid("subject_id").notNull().references(() => subjects.id),
  uploadedBy: uuid("uploaded_by").notNull().references(() => users.id), title: text("title").notNull(),
  storageKey: text("storage_key").notNull(), mimeType: text("mime_type").notNull(), sizeBytes: integer("size_bytes").notNull(), scanStatus: text("scan_status").notNull().default("pending"),
  ...stamps(), ...softDelete(),
});
