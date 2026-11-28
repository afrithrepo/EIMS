import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { roles, userRoles, users } from "@/db/schema/index";
import type { Role } from "@/lib/rbac/permissions";

/** Inserts users + user_roles inside the caller's transaction. Auth identity is provisioned AFTER commit. */
export async function insertUser(tx: Tx, v: { institutionId: string | null; role: Role; fullName: string; email: string; username: string }) {
  const [r] = await tx.select({ id: roles.id }).from(roles).where(and(eq(roles.key, v.role), isNull(roles.institutionId))).limit(1);
  if (!r) throw new Error(`System role ${v.role} missing. Run: npm run db:seed:rbac`);
  const [u] = await tx.insert(users).values({
    institutionId: v.institutionId, fullName: v.fullName, email: v.email.toLowerCase(), username: v.username.toLowerCase(), status: "invited", mustSetPassword: true,
  }).returning({ id: users.id });
  await tx.insert(userRoles).values({ userId: u.id, roleId: r.id });
  return u.id;
}
