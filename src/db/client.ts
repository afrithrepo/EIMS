import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema/index";

const appSql = postgres(process.env.DATABASE_URL!, { max: 10 });
export const db = drizzle(appSql, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
