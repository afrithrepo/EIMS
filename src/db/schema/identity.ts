import { boolean, index, inet, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { id, scopeEnum, softDelete, stamps, userStatus } from "./_common";
import { institutions } from "./platform";

export const users = pgTable("users", {
  id: id(),
  institutionId: uuid("institution_id").references(() => institutions.id), // NULL = Media Hive platform staff
  authUserId: uuid("auth_user_id").unique(),    // Supabase Auth subject; passwords never stored here
  email: text("email").notNull(),               // stored lower-cased
  username: text("username"),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  status: userStatus("status").notNull().default("invited"),
  mustSetPassword: boolean("must_set_password").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...stamps(), ...softDelete(),
}, (t) => [
  uniqueIndex("users_inst_email_uq").on(t.institutionId, t.email),
  uniqueIndex("users_inst_username_uq").on(t.institutionId, t.username),
]);

export const roles = pgTable("roles", {
  id: id(),
  institutionId: uuid("institution_id").references(() => institutions.id), // NULL = built-in system role
  key: text("key").notNull(),                   // super_admin | institution_admin | teacher | student | parent | custom
  name: text("name").notNull(), isSystem: boolean("is_system").notNull().default(false), ...stamps(),
}, (t) => [uniqueIndex("roles_inst_key_uq").on(t.institutionId, t.key)]);

export const permissions = pgTable("permissions", {
  id: id(), key: text("key").notNull().unique(), // "resource:action"
  description: text("description"),
});

export const rolePermissions = pgTable("role_permissions", {
  id: id(),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionId: uuid("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  scope: scopeEnum("scope").notNull(),
}, (t) => [uniqueIndex("role_perm_uq").on(t.roleId, t.permissionId)]);

export const userRoles = pgTable("user_roles", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "restrict" }),
  ...stamps(),
}, (t) => [uniqueIndex("user_role_uq").on(t.userId, t.roleId)]);

export const loginLogs = pgTable("login_logs", {
  id: id(), institutionId: uuid("institution_id").references(() => institutions.id),
  userId: uuid("user_id").references(() => users.id), identifier: text("identifier").notNull(),
  success: boolean("success").notNull(), failureReason: text("failure_reason"),
  ip: inet("ip"), userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("login_logs_user_idx").on(t.userId, t.createdAt)]);

/** Append-only. UPDATE/DELETE revoked from app roles in 001_tenancy_rls.sql. */
export const auditLogs = pgTable("audit_logs", {
  id: id(), institutionId: uuid("institution_id").references(() => institutions.id),
  actorUserId: uuid("actor_user_id").references(() => users.id),
  actorType: text("actor_type").notNull().default("user"), // user | system | ai | platform_break_glass
  action: text("action").notNull(), entityType: text("entity_type").notNull(), entityId: uuid("entity_id"),
  before: jsonb("before"), after: jsonb("after"), reason: text("reason"),
  ip: inet("ip"), requestId: text("request_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_inst_time_idx").on(t.institutionId, t.createdAt), index("audit_entity_idx").on(t.entityType, t.entityId)]);
