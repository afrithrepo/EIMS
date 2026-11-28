"use client";
import { useActionState } from "react";
import { createStudent, type CreateState } from "./actions";
import { Field } from "@/components/ui/input";
import { Select, Label } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export function AddStudentForm({ sections }: { sections: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createStudent, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <Field id="firstName" label="First name" required maxLength={60} />
      <Field id="lastName" label="Last name" maxLength={60} />
      <Field id="dob" label="Date of birth" type="date" required />
      <Field id="admissionNo" label="Admission number" required maxLength={30} />
      <div><Label htmlFor="sectionId">Class and section</Label><Select id="sectionId" name="sectionId" required defaultValue="">
        <option value="" disabled>Select…</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></div>
      <div />
      <Field id="guardianName" label="Guardian name (optional)" maxLength={120} />
      <Field id="guardianEmail" label="Guardian email (optional)" type="email" hint="Creates a parent login linked to this student." />
      <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="consentCore" className="mt-1" /> Guardian consent form for processing the student's data is on file</label>
      <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="consentAi" className="mt-1" /> Guardian has separately consented to AI-assisted features (tick only if obtained)</label>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger sm:col-span-2">{state.error}</p>}
      {state.credentials && state.credentials.length > 0 && (
        <div role="status" className="rounded-lg bg-teal-50 p-3 text-sm sm:col-span-2">
          <p className="font-medium text-teal-700">Created. Share these one-time passwords securely; they will not be shown again.</p>
          <ul className="mt-2 space-y-1">{state.credentials.map((c) => <li key={c.username}>{c.label}: username <b>{c.username}</b> · password <code className="rounded bg-white px-1">{c.password}</code></li>)}</ul>
        </div>)}
      <div className="sm:col-span-2"><Button type="submit" variant="accent" disabled={pending}>{pending ? "Creating…" : "Add student"}</Button></div>
    </form>
  );
}
