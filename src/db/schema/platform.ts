import { bigint, boolean, integer, jsonb, pgTable, text, timestamp, uuid, uniqueIndex } from "drizzle-orm/pg-core";
import { id, institutionStatus, softDelete, stamps } from "./_common";

export const institutions = pgTable("institutions", {
  id: id(),
  code: text("code").notNull(),            // login-time institution identifier
  subdomain: text("subdomain"),
  name: text("name").notNull(),
  board: text("board"),                     // CBSE / ICSE / State ...
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  status: institutionStatus("status").notNull().default("trial"),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  aiEarlyWarningEnabled: boolean("ai_early_warning_enabled").notNull().default(false), // opt-in (minors' data)
  ...stamps(), ...softDelete(),
}, (t) => [uniqueIndex("institutions_code_uq").on(t.code), uniqueIndex("institutions_subdomain_uq").on(t.subdomain)]);

/** Every tenant-owned table uses this column. RLS keys off it. */
export const tenantId = () => uuid("institution_id").notNull().references(() => institutions.id, { onDelete: "restrict" });

export const plans = pgTable("plans", {
  id: id(), code: text("code").notNull().unique(), name: text("name").notNull(),
  priceMonthlyPaise: bigint("price_monthly_paise", { mode: "number" }).notNull().default(0),
  modules: jsonb("modules").$type<string[]>().notNull().default([]),
  limits: jsonb("limits").$type<{ students?: number; teachers?: number; aiTokensMonthly?: number; storageMb?: number }>().notNull().default({}),
  isActive: boolean("is_active").notNull().default(true), ...stamps(),
});

export const subscriptions = pgTable("subscriptions", {
  id: id(), institutionId: tenantId(), planId: uuid("plan_id").notNull().references(() => plans.id),
  status: text("status").notNull().default("trialing"), // trialing|active|past_due|cancelled
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  periodStart: timestamp("period_start", { withTimezone: true }), periodEnd: timestamp("period_end", { withTimezone: true }),
  seatOverride: integer("seat_override"), ...stamps(),
});
