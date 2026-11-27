import { requirePrincipal } from "@/lib/auth/principal";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requirePrincipal("institution_admin");
  return children;
}
