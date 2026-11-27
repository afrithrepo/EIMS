import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { platformDb } from "@/db/platform-client";
import { users } from "@/db/schema/index";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { authEmailFor } from "./identity";
import type { Role } from "@/lib/rbac/permissions";

/**
 * Creates the Supabase Auth identity for an existing `users` row and returns a one-time temporary password.
 * The caller (admin user-creation / bulk import, M2) delivers it via the invite channel; the user
 * is forced through /setup-password on first login. role + institution go in app_metadata (not user-editable).
 */
export async function provisionAuthUser(user: { id: string; role: Role; institutionId: string | null }) {
  const tempPassword = randomBytes(12).toString("base64url") + "aA1";
  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email: authEmailFor(user.id), password: tempPassword, email_confirm: true,
    app_metadata: { role: user.role, institution_id: user.institutionId },
  });
  if (error || !data.user) throw new Error(`Auth provisioning failed: ${error?.message}`);
  await platformDb.update(users).set({ authUserId: data.user.id, mustSetPassword: true }).where(eq(users.id, user.id));
  return { tempPassword };
}
