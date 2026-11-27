import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPrincipal } from "@/lib/auth/principal";
import { roleHome } from "@/lib/auth/routes";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Set your password" };

export default async function SetupPasswordPage() {
  const p = await getPrincipal();
  if (!p) redirect("/login");
  if (!p.mustSetPassword) redirect(roleHome(p.role));
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-navy-900">Set your password</h1>
        <p className="mb-6 mt-1 text-sm text-muted">Welcome, {p.fullName}. Choose a password only you know before you continue.</p>
        <SetupForm />
      </div>
    </main>
  );
}
