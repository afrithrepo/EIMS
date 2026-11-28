import "server-only";
import { redirect } from "next/navigation";
export class UserError extends Error {}
export function flash(path: string, kind: "ok" | "error", msg: string, extra: Record<string, string> = {}): never {
  const q = new URLSearchParams({ ...extra, [kind]: msg });
  redirect(`${path}?${q.toString()}`);
}
export const isUnique = (e: unknown) => { const x = e as { code?: string; cause?: { code?: string } }; return x?.code === "23505" || x?.cause?.code === "23505"; };
