import { requirePrincipal } from "@/lib/auth/principal";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requirePrincipal("super_admin");
  return children;
}
