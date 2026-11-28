import type { Metadata } from "next";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { requirePrincipal } from "@/lib/auth/principal";
import { withTenant } from "@/lib/db/tenant";
import { academicYears, classes, enrollments, sections, subjects } from "@/db/schema/index";
import { currentYearId } from "@/lib/services/scope";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, Flash, Section, Table, THead, Td } from "@/components/ui/misc";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addClass, addSubject, addYear } from "./actions";

export const metadata: Metadata = { title: "Academics" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const p = await requirePrincipal("institution_admin");
  const sp = await searchParams;
  const d = await withTenant({ institutionId: p.institutionId!, userId: p.userId }, async (tx) => {
    const yr = await currentYearId(tx);
    const years = await tx.select().from(academicYears).orderBy(asc(academicYears.startsOn));
    const secs = yr ? await tx.select({ cls: classes.name, sec: sections.name, n: sql<number>`(select count(*) from ${enrollments} where ${enrollments.sectionId} = ${sections.id})::int` })
      .from(sections).innerJoin(classes, eq(classes.id, sections.classId)).where(eq(classes.academicYearId, yr)).orderBy(asc(classes.name), asc(sections.name)) : [];
    const subs = await tx.select().from(subjects).where(isNull(subjects.deletedAt)).orderBy(asc(subjects.name));
    return { years, secs, subs };
  });
  const cur = d.years.find((y) => y.isCurrent);
  return (
    <>
      <PageHeader title="Academics" subtitle={cur ? `Current academic year ${cur.label}` : "Set up your academic year first"} />
      <Flash ok={sp.ok} error={sp.error} />
      {!cur && (<Card className="mb-6"><form action={addYear} className="grid gap-3 sm:grid-cols-4 sm:items-end"><Field id="label" label="Academic year" placeholder="2026-27" required /><Field id="startsOn" label="Starts" type="date" required /><Field id="endsOn" label="Ends" type="date" required /><Button type="submit" variant="accent">Create year</Button></form></Card>)}
      <Section title="Classes and sections">
        <Card className="mb-3"><form action={addClass} className="grid gap-3 sm:grid-cols-3 sm:items-end"><Field id="name" label="Class" placeholder="e.g. 8" required maxLength={30} /><Field id="sections" label="Sections" placeholder="A,B,C" required maxLength={60} /><Button type="submit" variant="accent">Add class</Button></form></Card>
        {d.secs.length === 0 ? <EmptyState title="No classes yet" body="Add a class with its sections above." /> : (
          <Table><THead cols={["Class", "Section", "Students"]} /><tbody>{d.secs.map((s) => <tr key={s.cls + s.sec}><Td>{s.cls}</Td><Td>{s.sec}</Td><Td>{s.n}</Td></tr>)}</tbody></Table>)}
      </Section>
      <Section title="Subjects">
        <Card className="mb-3"><form action={addSubject} className="grid gap-3 sm:grid-cols-3 sm:items-end"><Field id="code" label="Code" placeholder="MATH" required maxLength={12} /><Field id="name" label="Name" placeholder="Mathematics" required maxLength={60} /><Button type="submit" variant="accent">Add subject</Button></form></Card>
        <div className="flex flex-wrap gap-2">{d.subs.map((s) => <Badge key={s.id} tone="info">{s.name}</Badge>)}</div>
      </Section>
    </>
  );
}
