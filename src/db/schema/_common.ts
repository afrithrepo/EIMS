import { pgEnum, timestamp, uuid } from "drizzle-orm/pg-core";

export const id = () => uuid("id").primaryKey().defaultRandom();
export const stamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(), // kept fresh by trigger
});
export const softDelete = () => ({ deletedAt: timestamp("deleted_at", { withTimezone: true }) });

export const institutionStatus = pgEnum("institution_status", ["trial", "active", "suspended", "deactivated"]);
export const userStatus = pgEnum("user_status", ["invited", "active", "locked", "deactivated"]);
export const scopeEnum = pgEnum("permission_scope", ["platform", "all", "class", "children", "own"]);
export const attendanceStatus = pgEnum("attendance_status", ["present", "absent", "late", "excused", "half_day"]);
export const approvalStatus = pgEnum("approval_status", ["draft", "pending_approval", "approved", "rejected", "published"]);
export const invoiceStatus = pgEnum("invoice_status", ["draft", "issued", "partially_paid", "paid", "overdue", "void"]);
export const paymentStatus = pgEnum("payment_status", ["initiated", "succeeded", "failed", "refunded"]);
export const leaveStatus = pgEnum("leave_status", ["pending", "approved", "rejected", "cancelled"]);
export const channelEnum = pgEnum("notification_channel", ["in_app", "email", "sms", "whatsapp", "push"]);
export const integrationStatus = pgEnum("integration_status", ["not_configured", "configured", "tested", "error"]);
