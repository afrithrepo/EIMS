import { boolean, jsonb, pgTable, text, timestamp, uniqueIndex, uuid, date } from "drizzle-orm/pg-core";
import { channelEnum, id, leaveStatus, softDelete, stamps } from "./_common";
import { tenantId } from "./platform";
import { users } from "./identity";
import { students } from "./people";
import { sections } from "./academics";

export const announcements = pgTable("announcements", {
  id: id(), institutionId: tenantId(), authorId: uuid("author_id").notNull().references(() => users.id),
  title: text("title").notNull(), body: text("body").notNull(),
  audience: jsonb("audience").$type<{ roles?: string[]; sectionIds?: string[] }>().notNull().default({}),
  publishAt: timestamp("publish_at", { withTimezone: true }), ...stamps(), ...softDelete(),
});

export const notifications = pgTable("notifications", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), title: text("title").notNull(), body: text("body"), data: jsonb("data"),
  channel: channelEnum("channel").notNull().default("in_app"), status: text("status").notNull().default("queued"), // queued|sent|failed|read
  sentAt: timestamp("sent_at", { withTimezone: true }), readAt: timestamp("read_at", { withTimezone: true }), ...stamps(),
});

export const notificationPreferences = pgTable("notification_preferences", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").references(() => users.id), // NULL = institution default
  type: text("type").notNull(), channel: channelEnum("channel").notNull(), enabled: boolean("enabled").notNull().default(true), ...stamps(),
}, (t) => [uniqueIndex("np_uq").on(t.institutionId, t.userId, t.type, t.channel)]);

/** Insert-or-conflict on dedupe_key before sending => no duplicate notifications. e.g. absence:{studentId}:{date}:{channel} */
export const notificationDedupeKeys = pgTable("notification_dedupe_keys", {
  id: id(), institutionId: tenantId(), dedupeKey: text("dedupe_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("ndk_uq").on(t.institutionId, t.dedupeKey)]);

export const leaveRequests = pgTable("leave_requests", {
  id: id(), institutionId: tenantId(), studentId: uuid("student_id").references(() => students.id), // student leave; staff leave uses requester only
  requesterUserId: uuid("requester_user_id").notNull().references(() => users.id),
  fromDate: date("from_date").notNull(), toDate: date("to_date").notNull(), reason: text("reason").notNull(),
  status: leaveStatus("status").notNull().default("pending"), decidedBy: uuid("decided_by").references(() => users.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }), decisionNote: text("decision_note"), ...stamps(),
});
