import { bigint, boolean, integer, jsonb, pgTable, text, timestamp, uuid, uniqueIndex, index } from "drizzle-orm/pg-core";
import { id, integrationStatus, stamps } from "./_common";
import { tenantId } from "./platform";
import { users } from "./identity";

export const aiConversations = pgTable("ai_conversations", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").notNull().references(() => users.id),
  title: text("title"), roleAtStart: text("role_at_start").notNull(), ...stamps(),
});

export const aiMessages = pgTable("ai_messages", {
  id: id(), institutionId: tenantId(), conversationId: uuid("conversation_id").notNull().references(() => aiConversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(), content: text("content"), toolCalls: jsonb("tool_calls"), // tool name + args + scope decision (no raw PII dumps)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: id(), institutionId: tenantId(), userId: uuid("user_id").references(() => users.id),
  provider: text("provider").notNull(), model: text("model").notNull(), feature: text("feature").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0), outputTokens: integer("output_tokens").notNull().default(0),
  costMicroUsd: bigint("cost_micro_usd", { mode: "number" }).notNull().default(0), latencyMs: integer("latency_ms"), status: text("status").notNull().default("ok"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("aiu_inst_time_idx").on(t.institutionId, t.createdAt)]);

/** AI drafts of marks/evaluations/assignments wait here until a teacher decides. */
export const aiApprovals = pgTable("ai_approvals", {
  id: id(), institutionId: tenantId(), kind: text("kind").notNull(), targetType: text("target_type").notNull(), targetId: uuid("target_id"),
  payload: jsonb("payload").notNull(), requestedByUserId: uuid("requested_by_user_id").notNull().references(() => users.id),
  status: text("status").notNull().default("pending"), decidedBy: uuid("decided_by").references(() => users.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }), ...stamps(),
});

export const integrations = pgTable("integrations", {
  id: id(), institutionId: tenantId(), category: text("category").notNull(), provider: text("provider").notNull(), // payment|messaging|storage|llm|calendar|auth
  status: integrationStatus("status").notNull().default("not_configured"),
  encryptedCredentials: text("encrypted_credentials"), // AES-256-GCM envelope; DEK wrapped by master key outside the DB
  keyVersion: integer("key_version").notNull().default(1), config: jsonb("config").default({}),
  lastTestedAt: timestamp("last_tested_at", { withTimezone: true }), lastError: text("last_error"), ...stamps(),
}, (t) => [uniqueIndex("integ_uq").on(t.institutionId, t.category, t.provider)]);

export const integrationSyncLogs = pgTable("integration_sync_logs", {
  id: id(), institutionId: tenantId(), integrationId: uuid("integration_id").notNull().references(() => integrations.id, { onDelete: "cascade" }),
  event: text("event").notNull(), ok: boolean("ok").notNull(), message: text("message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
