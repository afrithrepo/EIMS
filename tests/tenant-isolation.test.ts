// Requires a real Postgres with migrations applied (npm run db:migrate). Run: npm test
import { describe, it, expect, beforeAll } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "../src/db/client";
import { withTenant } from "../src/lib/db/tenant";
import { institutions, subjects } from "../src/db/schema/index";
import postgres from "postgres";

const admin = postgres(process.env.DATABASE_ADMIN_URL!);
let A: string, B: string, U: string;

beforeAll(async () => {
  const [a] = await admin`insert into institutions (code,name) values ('t-a-'||gen_random_uuid(),'Tenant A') returning id`;
  const [b] = await admin`insert into institutions (code,name) values ('t-b-'||gen_random_uuid(),'Tenant B') returning id`;
  A = a.id; B = b.id; U = crypto.randomUUID();
  await admin`insert into subjects (institution_id,code,name) values (${A},'MATH','Maths A'),(${B},'MATH','Maths B')`;
});

describe("tenant isolation (RLS)", () => {
  it("tenant A sees only its rows", async () => {
    const rows = await withTenant({ institutionId: A, userId: U }, (tx) => tx.select().from(subjects));
    expect(rows.map((r) => r.name)).toEqual(["Maths A"]);
  });
  it("no tenant context => zero rows", async () => {
    expect(await db.select().from(subjects)).toHaveLength(0);
  });
  it("cannot insert into another tenant", async () => {
    await expect(withTenant({ institutionId: A, userId: U }, (tx) =>
      tx.insert(subjects).values({ institutionId: B, code: "X", name: "evil" }))).rejects.toThrow();
  });
  it("cannot read another tenant's institution row", async () => {
    const rows = await withTenant({ institutionId: A, userId: U }, (tx) => tx.select().from(institutions));
    expect(rows.map((r) => r.id)).toEqual([A]);
  });
  it("tenant context does not leak across pooled connections", async () => {
    await withTenant({ institutionId: A, userId: U }, async () => {});
    expect(await db.execute(sql`select current_setting('app.institution_id', true) as v`)).toEqual([{ v: "" }]);
  });
  it("audit log is append-only for the app role", async () => {
    await expect(db.execute(sql`delete from audit_logs`)).rejects.toThrow();
  });
});
