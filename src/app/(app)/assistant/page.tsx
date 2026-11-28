import type { Metadata } from "next";
import { requirePrincipal } from "@/lib/auth/principal";
import { PageHeader } from "@/components/ui/card";
import { Chat } from "./Chat";

export const metadata: Metadata = { title: "AI assistant" };
export const dynamic = "force-dynamic";
const SUGG = {
  institution_admin: ["Which classes have low attendance this month?", "Summarise outstanding and overdue fees", "Show assignments and submission counts"],
  teacher: ["Summarise attendance for my classes", "Which of my students are below 75% attendance?", "Draft a 10-question quiz on fractions for Class 6"],
  student: ["What assignments are pending?", "How is my attendance?", "Show my latest results"],
  parent: ["How is my child's attendance?", "Show my child's latest marks", "Are there any pending fees?"],
  super_admin: [],
} as const;

export default async function Page() {
  const p = await requirePrincipal();
  return (<><PageHeader title="AI assistant" subtitle="Answers use live data you're permitted to see" /><Chat suggestions={[...SUGG[p.role]]} /></>);
}
