"use client";
import { useActionState } from "react";
import { loginAction, type FormState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="institutionCode" label="Institution code" autoComplete="organization" autoCapitalize="none" required placeholder="e.g. greenfield" hint="Given to you by your institution." />
      <Field id="identifier" label="Email or username" autoComplete="username" autoCapitalize="none" required />
      <Field id="password" label="Password" type="password" autoComplete="current-password" required />
      {state.error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
