import { redirect } from "next/navigation";
import { getPrincipal } from "@/lib/auth/principal";
import { roleHome } from "@/lib/auth/routes";

export default async function Index() {
  const p = await getPrincipal();
  redirect(p ? (p.mustSetPassword ? "/setup-password" : roleHome(p.role)) : "/login");
}
