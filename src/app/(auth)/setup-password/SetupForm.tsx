"use client";
import { useActionState } from "react";
import { setPasswordAction, type FormState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";

export function SetupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPasswordAction, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="password" label="New password" type="password" autoComplete="new-password" required error={state.fieldErrors?.password}
        hint="At least 10 characters, with upper and lower case letters and a number." />
      <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" required error={state.fieldErrors?.confirm} />
      {state.error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : "Save password"}</Button>
    </form>
  );
}
