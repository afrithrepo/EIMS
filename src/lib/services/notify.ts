import "server-only";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { notificationDedupeKeys, notifications, parents, parentStudentLinks, students } from "@/db/schema/index";

/** In-app notification to each student's own account and their verified guardians. Deduplicated per recipient. */
export async function notifyFamilies(tx: Tx, institutionId: string, studentIds: string[], n: { type: string; title: string; body?: string; dedupeKey: string }) {
  if (!studentIds.length) return 0;
  const own = await tx.select({ u: students.userId }).from(students).where(inArray(students.id, studentIds));
  const guardians = await tx.select({ u: parents.userId }).from(parentStudentLinks)
    .innerJoin(parents, eq(parents.id, parentStudentLinks.parentId))
    .where(and(inArray(parentStudentLinks.studentId, studentIds), isNotNull(parentStudentLinks.verifiedAt)));
  const recipients = [...new Set([...own, ...guardians].map((r) => r.u).filter((u): u is string => !!u))];
  let sent = 0;
  for (const userId of recipients) {
    const ins = await tx.insert(notificationDedupeKeys).values({ institutionId, dedupeKey: `${n.dedupeKey}:${userId}` })
      .onConflictDoNothing().returning({ id: notificationDedupeKeys.id });
    if (!ins.length) continue; // already notified
    await tx.insert(notifications).values({ institutionId, userId, type: n.type, title: n.title, body: n.body, channel: "in_app" });
    sent++;
  }
  return sent;
}
