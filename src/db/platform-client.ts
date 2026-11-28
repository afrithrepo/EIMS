import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema/index";

/**
 * BYPASSRLS connection (eims_platform). Allowed ONLY for:
 *  - pre-tenant lookups during login (resolve institution + user before a tenant is known)
 *  - writing login_logs / audit rows
 *  - /platform (Media Hive) operations
 * Never use it for tenant feature code; use withTenant() instead.
 */
const sql = postgres(process.env.DATABASE_PLATFORM_URL!, { max: 3, prepare: false });
export const platformDb = drizzle(sql, { schema });
