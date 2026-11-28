"use client";
import { useActionState } from "react";
import { createInstitution, type InstState } from "./actions";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function CreateInstitutionForm() {
  const [s, action, pending] = useActionState<InstState, FormData>(createInstitution, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field id="name" label="Institution name" required maxLength={120} />
      <Field id="code" label="Login code" required maxLength={40} hint="Lowercase, e.g. greenfield. Users type this at sign-in." />
      <Field id="board" label="Board (optional)" placeholder="CBSE / ICSE / State" maxLength={40} />
      <div />
      <Field id="adminName" label="Administrator name" required maxLength={100} />
      <Field id="adminEmail" label="Administrator email" type="email" required />
      {s.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger sm:col-span-2">{s.error}</p>}
      {s.credentials && <div role="status" className="rounded-lg bg-teal-50 p-3 text-sm sm:col-span-2"><p className="font-medium text-teal-700">Created. Share securely; shown once.</p>
        <p className="mt-1">Institution code <b>{s.credentials.code}</b> · username <b>{s.credentials.username}</b> · password <code className="rounded bg-white px-1">{s.credentials.password}</code></p></div>}
      <div className="sm:col-span-2"><Button type="submit" variant="accent" disabled={pending}>{pending ? "Creating…" : "Create institution"}</Button></div>
    </form>
  );
}
