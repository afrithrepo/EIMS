import { cn } from "@/lib/utils";
import type { InputHTMLAttributes } from "react";

export function Field({ label, error, hint, id, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <input id={id} name={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={cn("h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink placeholder:text-muted/70", error ? "border-danger" : "border-line hover:border-navy-700/40", className)} {...p} />
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
