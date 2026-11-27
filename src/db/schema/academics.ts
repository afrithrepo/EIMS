import { boolean, date, integer, pgTable, text, time, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { id, softDelete, stamps } from "./_common";
import { tenantId } from "./platform";
import { students, teachers } from "./people";

export const academicYears = pgTable("academic_years", {
  id: id(), institutionId: tenantId(), label: text("label").notNull(), // 2026-27
  startsOn: date("starts_on").notNull(), endsOn: date("ends_on").notNull(), isCurrent: boolean("is_current").notNull().default(false),
  isLocked: boolean("is_locked").notNull().default(false), // locked years are read-only history
  ...stamps(),
}, (t) => [uniqueIndex("ay_inst_label_uq").on(t.institutionId, t.label)]);

export const classes = pgTable("classes", {
  id: id(), institutionId: tenantId(), academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id),
  name: text("name").notNull(), level: integer("level"), ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("classes_ay_name_uq").on(t.academicYearId, t.name)]);

export const sections = pgTable("sections", {
  id: id(), institutionId: tenantId(), classId: uuid("class_id").notNull().references(() => classes.id),
  name: text("name").notNull(), classTeacherId: uuid("class_teacher_id").references(() => teachers.id),
  capacity: integer("capacity"), ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("sections_class_name_uq").on(t.classId, t.name)]);

export const subjects = pgTable("subjects", {
  id: id(), institutionId: tenantId(), code: text("code").notNull(), name: text("name").notNull(), ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("subjects_inst_code_uq").on(t.institutionId, t.code)]);

export const classSubjects = pgTable("class_subjects", {
  id: id(), institutionId: tenantId(), classId: uuid("class_id").notNull().references(() => classes.id),
  subjectId: uuid("subject_id").notNull().references(() => subjects.id), isElective: boolean("is_elective").notNull().default(false),
  syllabus: text("syllabus"), ...stamps(),
}, (t) => [uniqueIndex("cs_uq").on(t.classId, t.subjectId)]);

export const teacherAssignments = pgTable("teacher_assignments", {
  id: id(), institutionId: tenantId(), teacherId: uuid("teacher_id").notNull().references(() => teachers.id),
  sectionId: uuid("section_id").notNull().references(() => sections.id), subjectId: uuid("subject_id").notNull().references(() => subjects.id),
  ...stamps(),
}, (t) => [uniqueIndex("ta_uq").on(t.teacherId, t.sectionId, t.subjectId)]);

/** Historical: one row per student per academic year. Never overwritten on promotion. */
export const enrollments = pgTable("enrollments", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").notNull().references(() => students.id),
  academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id),
  sectionId: uuid("section_id").notNull().references(() => sections.id), rollNo: text("roll_no"),
  status: text("status").notNull().default("enrolled"), // enrolled|promoted|detained|left
  ...stamps(),
}, (t) => [uniqueIndex("enr_student_ay_uq").on(t.studentId, t.academicYearId)]);

export const timetableSlots = pgTable("timetable_slots", {
  id: id(), institutionId: tenantId(), academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id),
  sectionId: uuid("section_id").notNull().references(() => sections.id), subjectId: uuid("subject_id").notNull().references(() => subjects.id),
  teacherId: uuid("teacher_id").notNull().references(() => teachers.id),
  weekday: integer("weekday").notNull(), startsAt: time("starts_at").notNull(), endsAt: time("ends_at").notNull(), room: text("room"),
  ...stamps(),
}, (t) => [
  uniqueIndex("tt_section_slot_uq").on(t.sectionId, t.weekday, t.startsAt),
  uniqueIndex("tt_teacher_slot_uq").on(t.teacherId, t.weekday, t.startsAt), // no teacher double-booking
]);
