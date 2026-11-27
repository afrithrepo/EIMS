import { AppShell } from "@/components/shell/AppShell";
import { requirePrincipal } from "@/lib/auth/principal";
import { NAV } from "@/lib/nav";

const ROLE_LABEL = { super_admin: "Media Hive staff", institution_admin: "Administrator", teacher: "Teacher", student: "Student", parent: "Parent / Guardian" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requirePrincipal();
  return (
    <AppShell nav={NAV[p.role]} user={{ name: p.fullName, roleLabel: ROLE_LABEL[p.role], org: p.institutionName ?? "Platform" }}>
      {children}
    </AppShell>
  );
}
