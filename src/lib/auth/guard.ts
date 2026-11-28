import "server-only";
import { requirePrincipal } from "./principal";
import type { Role } from "@/lib/rbac/permissions";

/** Every server action starts here: authenticated, password-set, correct role, and a tenant context. */
export async function actionContext(role?: Role) {
  const p = await requirePrincipal(role);
  return { p, ctx: { institutionId: p.institutionId as string, userId: p.userId } };
}
