import { date, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, boolean } from "drizzle-orm/pg-core";
import { id, softDelete, stamps } from "./_common";
import { tenantId } from "./platform";
import { users } from "./identity";

export const students = pgTable("students", {
  id: id(), institutionId: tenantId(),
  userId: uuid("user_id").references(() => users.id),
  admissionNo: text("admission_no").notNull(),
  firstName: text("first_name").notNull(), lastName: text("last_name"),
  dob: date("dob").notNull(), gender: text("gender"),
  admittedOn: date("admitted_on"), status: text("status").notNull().default("active"), // active|alumni|transferred|withdrawn
  guardianContact: jsonb("guardian_contact"), documents: jsonb("documents").$type<{ name: string; storageKey: string }[]>().default([]),
  retentionUntil: date("retention_until"),      // DPDP retention / deletion scheduling
  ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("students_inst_adm_uq").on(t.institutionId, t.admissionNo)]);

export const parents = pgTable("parents", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").references(() => users.id),
  fullName: text("full_name").notNull(), phone: text("phone"), email: text("email"), occupation: text("occupation"),
  ...stamps(), ...softDelete(),
});

export const parentStudentLinks = pgTable("parent_student_links", {
  id: id(), institutionId: tenantId(),
  parentId: uuid("parent_id").notNull().references(() => parents.id),
  studentId: uuid("student_id").notNull().references(() => students.id),
  relationship: text("relationship").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),   // admin verifies link before access is live
  verifiedBy: uuid("verified_by").references(() => users.id),
  canPay: boolean("can_pay").notNull().default(true), canMessage: boolean("can_message").notNull().default(true),
  ...stamps(),
}, (t) => [uniqueIndex("psl_uq").on(t.parentId, t.studentId)]);

export const teachers = pgTable("teachers", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").references(() => users.id),
  employeeNo: text("employee_no").notNull(), fullName: text("full_name").notNull(),
  qualification: text("qualification"), joinedOn: date("joined_on"), status: text("status").notNull().default("active"),
  ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("teachers_inst_emp_uq").on(t.institutionId, t.employeeNo)]);

export const staff = pgTable("staff", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").references(() => users.id),
  employeeNo: text("employee_no").notNull(), fullName: text("full_name").notNull(), designation: text("designation"),
  ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("staff_inst_emp_uq").on(t.institutionId, t.employeeNo)]);

/** DPDP: verifiable parental consent for processing a minor's data. */
export const consents = pgTable("consents", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").notNull().references(() => students.id),
  grantedByUserId: uuid("granted_by_user_id").references(() => users.id),
  purpose: text("purpose").notNull(),            // core_academic | ai_assistance | early_warning | communications
  status: text("status").notNull().default("granted"), // granted | withdrawn
  noticeVersion: text("notice_version").notNull(), evidence: jsonb("evidence"),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }), ...stamps(),
});
