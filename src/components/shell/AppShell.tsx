"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity, BarChart3, Bell, BookOpen, Building2, Calendar, ClipboardCheck, CreditCard, FileText, LayoutDashboard, Megaphone,
  Menu, Plug, Settings, Sparkles, Users, GraduationCap, Baby, CalendarOff, X, LogOut, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/auth/actions";
import type { IconName, NavItem } from "@/lib/nav";

const ICONS: Record<IconName, LucideIcon> = {
  dashboard: LayoutDashboard, building: Building2, plan: CreditCard, activity: Activity, users: Users, teacher: GraduationCap, book: BookOpen,
  calendar: Calendar, clipboard: ClipboardCheck, file: FileText, wallet: CreditCard, megaphone: Megaphone, chart: BarChart3, plug: Plug,
  settings: Settings, sparkles: Sparkles, bell: Bell, child: Baby, leave: CalendarOff,
};

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {items.map((i) => {
        const Icon = ICONS[i.icon];
        const active = path === i.href || (i.href !== items[0].href && path.startsWith(i.href + "/"));
        const base = "flex items-center gap-3 rounded-lg px-3 py-2 text-sm";
        if (!i.ready)
          return (
            <span key={i.href} aria-disabled="true" title="Coming in a later release" className={cn(base, "cursor-not-allowed text-white/35")}>
              <Icon size={18} aria-hidden /> {i.label}
            </span>
          );
        return (
          <Link key={i.href} href={i.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
            className={cn(base, active ? "bg-white/10 font-medium text-white" : "text-white/75 hover:bg-white/5 hover:text-white")}>
            <Icon size={18} aria-hidden /> {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ nav, user, children }: { nav: NavItem[]; user: { name: string; roleLabel: string; org: string }; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const sidebar = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-navy-900 p-4">
      <div className="mb-6 px-3 pt-1">
        <p className="text-lg font-semibold tracking-tight text-white">EIMS</p>
        <p className="truncate text-xs text-white/60">{user.org}</p>
      </div>
      <div className="flex-1 overflow-y-auto"><NavList items={nav} onNavigate={onNavigate} /></div>
    </div>
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar()}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button aria-label="Close navigation" className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 max-w-[85%]">
            <button aria-label="Close navigation" onClick={() => setOpen(false)} className="absolute right-3 top-3 z-10 rounded-lg p-2 text-white/80 hover:bg-white/10"><X size={18} /></button>
            {sidebar(() => setOpen(false))}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur lg:px-8">
          <button aria-label="Open navigation" onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink hover:bg-canvas lg:hidden"><Menu size={20} /></button>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-medium text-ink">{user.name}</p>
              <p className="text-xs text-muted">{user.roleLabel}</p>
            </div>
            <form action={logoutAction}>
              <button type="submit" aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"><LogOut size={18} /></button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
