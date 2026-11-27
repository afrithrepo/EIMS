import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-navy-900 text-white hover:bg-navy-800 disabled:bg-navy-900/50",
  accent: "bg-royal-600 text-white hover:bg-royal-700 disabled:bg-royal-600/50",
  secondary: "bg-white text-ink border border-line hover:bg-canvas disabled:text-muted",
  ghost: "text-muted hover:bg-black/5 hover:text-ink",
} as const;

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed", variants[variant], className)} {...p} />;
}
