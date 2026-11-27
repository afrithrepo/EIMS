import { auditLogs } from "@/db/schema/index";
import type { Tx } from "@/db/client";

export interface AuditInput {
  institutionId: string | null; actorUserId: string | null;
  actorType?: "user" | "system" | "ai" | "platform_break_glass";
  action: string; entityType: string; entityId?: string;
  before?: unknown; after?: unknown; reason?: string; ip?: string; requestId?: string;
}
/** Call inside the same transaction as the change so the audit row commits atomically with it. */
export async function audit(tx: Tx, e: AuditInput) {
  await tx.insert(auditLogs).values({ actorType: "user", ...e });
}
