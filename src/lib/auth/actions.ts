"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isIP } from "node:net";
import { and, eq, isNull, or } from "drizzle-orm";
import { platformDb } from "@/db/platform-client";
import { auditLogs, institutions, loginLogs, roles, userRoles, users } from "@/db/schema/index";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { authEmailFor, PLATFORM_CODE } from "./identity";
import { getPrincipal } from "./principal";
import { isRole, roleHome, safeNext } from "./routes";
import { loginSchema, passwordSchema } from "./validation";

export type FormState = { error?: string; fieldErrors?: Record<string, string> };
const GENERIC = "Institution code, username or password is incorrect.";

async function clientInfo() {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "";
  return { ip: isIP(raw) ? raw : null, userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    institutionCode: formData.get("institutionCode"), identifier: formData.get("identifier"), password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter your institution code, username or email, and password." };
  const { institutionCode, identifier, password } = parsed.data;
  const { ip, userAgent } = await clientInfo();

  // Throttle per IP and per target account so one attacker can't lock out a victim from everywhere.
  const [byIp, byAccount] = await Promise.all([
    rateLimit("login-ip", ip ?? "unknown", 20, 60),
    rateLimit("login-acct", `${institutionCode}:${identifier}`, 5, 300),
  ]);
  if (!byIp.ok || !byAccount.ok) return { error: `Too many attempts. Try again in ${Math.max(byIp.retryAfterSec, byAccount.retryAfterSec)} seconds.` };

  const log = (v: { institutionId?: string | null; userId?: string | null; success: boolean; reason?: string }) =>
    platformDb.insert(loginLogs).values({ institutionId: v.institutionId ?? null, userId: v.userId ?? null, identifier: `${institutionCode}:${identifier}`.slice(0, 300), success: v.success, failureReason: v.reason, ip, userAgent });

  // Resolve tenant, then user within that tenant. (Platform staff: institution_id IS NULL.)
  let institutionId: string | null = null;
  if (institutionCode !== PLATFORM_CODE) {
    const [inst] = await platformDb.select({ id: institutions.id, status: institutions.status }).from(institutions)
      .where(and(eq(institutions.code, institutionCode), isNull(institutions.deletedAt))).limit(1);
    if (!inst) { await log({ success: false, reason: "unknown_institution" }); return { error: GENERIC }; }
    if (!["active", "trial"].includes(inst.status)) { await log({ institutionId: inst.id, success: false, reason: "institution_inactive" }); return { error: GENERIC }; }
    institutionId = inst.id;
  }
  const scope = institutionId ? eq(users.institutionId, institutionId) : isNull(users.institutionId);
  const [u] = await platformDb.select({ id: users.id, status: users.status, role: roles.key, mustSetPassword: users.mustSetPassword })
    .from(users).innerJoin(userRoles, eq(userRoles.userId, users.id)).innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(scope, isNull(users.deletedAt), or(eq(users.email, identifier), eq(users.username, identifier)))).limit(1);
  if (!u || !isRole(u.role)) { await log({ institutionId, success: false, reason: "unknown_user" }); return { error: GENERIC }; }
  if ((u.role === "super_admin") !== (institutionId === null)) { await log({ institutionId, userId: u.id, success: false, reason: "scope_mismatch" }); return { error: GENERIC }; }
  if (u.status !== "active" && u.status !== "invited") { await log({ institutionId, userId: u.id, success: false, reason: `status_${u.status}` }); return { error: GENERIC }; }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: authEmailFor(u.id), password });
  if (error) { await log({ institutionId, userId: u.id, success: false, reason: "bad_password" }); return { error: GENERIC }; }

  await Promise.all([
    platformDb.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id)),
    log({ institutionId, userId: u.id, success: true }),
  ]);
  const next = (formData.get("next") as string | null) ?? null;
  redirect(u.mustSetPassword ? "/setup-password" : safeNext(next, u.role));
}

export async function setPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const p = await getPrincipal();
  if (!p) redirect("/login");
  const parsed = passwordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "We couldn't update your password. Try a different one." };

  await platformDb.update(users).set({ mustSetPassword: false, status: "active" }).where(eq(users.id, p.userId));
  await platformDb.insert(auditLogs).values({ institutionId: p.institutionId, actorUserId: p.userId, action: "auth.password_set", entityType: "user", entityId: p.userId });
  redirect(roleHome(p.role));
}

export async function logoutAction() {
  const p = await getPrincipal();
  const supabase = await createClient();
  await supabase.auth.signOut();
  if (p) await platformDb.insert(auditLogs).values({ institutionId: p.institutionId, actorUserId: p.userId, action: "auth.logout", entityType: "user", entityId: p.userId });
  redirect("/login");
}
