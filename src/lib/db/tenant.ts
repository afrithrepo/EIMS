import { sql } from "drizzle-orm";
import { db, type Tx } from "@/db/client";

export interface TenantContext { institutionId: string; userId: string; requestId?: string }

/**
 * The ONLY way application code touches tenant data.
 * Sets transaction-local settings (is_local=true) so RLS sees the tenant and
 * nothing can leak across pooled connections.
 */
export async function withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(ctx.institutionId)) throw new Error("Invalid institution id");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.institution_id', ${ctx.institutionId}, true),
                                set_config('app.user_id', ${ctx.userId}, true)`);
    return fn(tx);
  });
}
