"use client";
import { useActionState } from "react";
import { createTeacher, type TeacherState } from "./actions";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AddTeacherForm() {
  const [state, action, pending] = useActionState<TeacherState, FormData>(createTeacher, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <Field id="fullName" label="Full name" required maxLength={100} />
      <Field id="email" label="Email" type="email" required />
      <Field id="employeeNo" label="Employee number" required maxLength={30} />
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger sm:col-span-3">{state.error}</p>}
      {state.credentials && <div role="status" className="rounded-lg bg-teal-50 p-3 text-sm sm:col-span-3"><p className="font-medium text-teal-700">Created. Share this one-time password securely; it will not be shown again.</p>
        {state.credentials.map((c) => <p key={c.username} className="mt-1">{c.label}: username <b>{c.username}</b> · password <code className="rounded bg-white px-1">{c.password}</code></p>)}</div>}
      <div className="sm:col-span-3"><Button type="submit" variant="accent" disabled={pending}>{pending ? "Creating…" : "Add teacher"}</Button></div>
    </form>
  );
}
