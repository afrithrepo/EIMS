import { cn } from "@/lib/utils";
import type { HTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from "react";

const tones = {
  neutral: "bg-canvas text-muted", success: "bg-teal-50 text-teal-700", warning: "bg-amber-50 text-warning",
  danger: "bg-red-50 text-danger", info: "bg-royal-50 text-royal-700",
} as const;
export const Badge = ({ tone = "neutral", className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) =>
  <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tones[tone], className)} {...p} />;

export const Table = ({ children }: { children: ReactNode }) =>
  <div className="overflow-x-auto rounded-xl border border-line bg-white"><table className="w-full text-left text-sm">{children}</table></div>;
export const THead = ({ cols }: { cols: string[] }) =>
  <thead className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wide text-muted"><tr>{cols.map((c) => <th key={c} scope="col" className="px-4 py-2.5 font-medium">{c}</th>)}</tr></thead>;
export const Td = ({ className, ...p }: HTMLAttributes<HTMLTableCellElement>) => <td className={cn("border-t border-line px-4 py-2.5", className)} {...p} />;

const ctl = "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink hover:border-navy-700/40";
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cn(ctl, className)} {...p} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn(ctl, "h-auto min-h-24 py-2", className)} {...p} />;
export const Label = ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">{children}</label>;
export const Section = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
  <section className="mt-8"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-navy-900">{title}</h2>{action}</div>{children}</section>
);
export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return <p role={error ? "alert" : "status"} className={cn("mb-4 rounded-lg px-3 py-2 text-sm", error ? "bg-red-50 text-danger" : "bg-teal-50 text-teal-700")}>{error ?? ok}</p>;
}
