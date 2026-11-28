import { eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { classes, sections, subjects, timetableSlots } from "@/db/schema/index";
import { EmptyState } from "@/components/ui/card";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export type Slot = { weekday: number; startsAt: string; endsAt: string; subject: string; label: string };

const base = (tx: Tx) => tx.select({ weekday: timetableSlots.weekday, startsAt: timetableSlots.startsAt, endsAt: timetableSlots.endsAt, subject: subjects.name, sectionId: timetableSlots.sectionId, label: sections.name, cls: classes.name })
  .from(timetableSlots).innerJoin(subjects, eq(subjects.id, timetableSlots.subjectId)).innerJoin(sections, eq(sections.id, timetableSlots.sectionId)).innerJoin(classes, eq(classes.id, sections.classId));

export async function slotsForSection(tx: Tx, sectionId: string): Promise<Slot[]> {
  return (await base(tx).where(eq(timetableSlots.sectionId, sectionId))).map((r) => ({ ...r, label: "" }));
}
export async function slotsForTeacher(tx: Tx, teacherId: string): Promise<Slot[]> {
  return (await base(tx).where(eq(timetableSlots.teacherId, teacherId))).map((r) => ({ ...r, label: `${r.cls}-${r.label}` }));
}

export function Timetable({ slots }: { slots: Slot[] }) {
  if (!slots.length) return <EmptyState title="No timetable yet" body="Your timetable appears here once the school publishes it." />;
  const times = [...new Set(slots.map((s) => `${s.startsAt.slice(0, 5)}–${s.endsAt.slice(0, 5)}`))].sort();
  const at = (d: number, t: string) => slots.find((s) => s.weekday === d && `${s.startsAt.slice(0, 5)}–${s.endsAt.slice(0, 5)}` === t);
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-canvas/60 text-xs uppercase text-muted"><tr><th className="px-3 py-2 text-left font-medium">Time</th>{DAYS.map((d) => <th key={d} className="px-3 py-2 text-left font-medium">{d}</th>)}</tr></thead>
        <tbody>
          {times.map((t) => (
            <tr key={t} className="border-t border-line"><td className="whitespace-nowrap px-3 py-2 text-muted">{t}</td>
              {DAYS.map((_, i) => { const s = at(i + 1, t); return <td key={i} className="px-3 py-2">{s ? <><span className="font-medium text-ink">{s.subject}</span>{s.label && <span className="block text-xs text-muted">{s.label}</span>}</> : <span className="text-muted/50">—</span>}</td>; })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
