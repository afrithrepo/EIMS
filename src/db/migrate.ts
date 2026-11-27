import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { readFileSync } from "node:fs";

const sql = postgres(process.env.DATABASE_ADMIN_URL!, { max: 1 });
await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });          // 1. tables (generated)
await sql.unsafe(readFileSync("./db/sql/001_tenancy_rls.sql", "utf8"));  // 2. RLS, triggers, grants, checks
console.log("Migrated.");
await sql.end();
