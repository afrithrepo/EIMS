import { bigint, date, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, integer } from "drizzle-orm/pg-core";
import { id, invoiceStatus, paymentStatus, softDelete, stamps } from "./_common";
import { tenantId } from "./platform";
import { users } from "./identity";
import { students } from "./people";
import { academicYears, classes } from "./academics";

// All money is integer paise. No floats.
export const feeStructures = pgTable("fee_structures", {
  id: id(), institutionId: tenantId(), academicYearId: uuid("academic_year_id").notNull().references(() => academicYears.id),
  classId: uuid("class_id").references(() => classes.id), name: text("name").notNull(),
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(), frequency: text("frequency").notNull().default("term"), dueDay: integer("due_day"),
  ...stamps(), ...softDelete(),
});

export const concessions = pgTable("concessions", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").notNull().references(() => students.id),
  feeStructureId: uuid("fee_structure_id").references(() => feeStructures.id), kind: text("kind").notNull(), // percent | flat
  value: bigint("value", { mode: "number" }).notNull(), reason: text("reason"), approvedBy: uuid("approved_by").references(() => users.id), ...stamps(),
});

export const invoices = pgTable("invoices", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").notNull().references(() => students.id),
  invoiceNo: text("invoice_no").notNull(), dueDate: date("due_date").notNull(), status: invoiceStatus("status").notNull().default("draft"),
  totalPaise: bigint("total_paise", { mode: "number" }).notNull(), ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("inv_inst_no_uq").on(t.institutionId, t.invoiceNo)]);

export const invoiceItems = pgTable("invoice_items", {
  id: id(), institutionId: tenantId(), invoiceId: uuid("invoice_id").notNull().references(() => invoices.id),
  feeStructureId: uuid("fee_structure_id").references(() => feeStructures.id), description: text("description").notNull(),
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(), ...stamps(),
});

/** Append-only ledger. Refunds are new rows, never edits. */
export const payments = pgTable("payments", {
  id: id(), institutionId: tenantId(), invoiceId: uuid("invoice_id").notNull().references(() => invoices.id),
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull(), method: text("method").notNull(), gateway: text("gateway"),
  gatewayOrderId: text("gateway_order_id"), gatewayPaymentId: text("gateway_payment_id"),
  idempotencyKey: text("idempotency_key").notNull(), status: paymentStatus("status").notNull().default("initiated"),
  paidAt: timestamp("paid_at", { withTimezone: true }), raw: jsonb("raw"), createdBy: uuid("created_by").references(() => users.id), ...stamps(),
}, (t) => [uniqueIndex("pay_idem_uq").on(t.institutionId, t.idempotencyKey), uniqueIndex("pay_gw_uq").on(t.gateway, t.gatewayPaymentId)]);
