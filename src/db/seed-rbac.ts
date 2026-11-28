// Seeds permission catalog + built-in system roles + role_permissions. Safe to re-run.
import postgres from "postgres";
import { ALL_PERMISSION_KEYS, ROLE_GRANTS } from "../lib/rbac/permissions";

const sql = postgres(process.env.DATABASE_ADMIN_URL!, { prepare: false });
const ROLE_NAMES: Record<string, string> = {
  super_admin: "Super Admin", institution_admin: "Institution Administrator", teacher: "Teacher", student: "Student", parent: "Parent/Guardian",
};

await sql.begin(async (tx) => {
  for (const key of ALL_PERMISSION_KEYS)
    await tx`insert into permissions (key) values (${key}) on conflict (key) do nothing`;
  for (const [role, grants] of Object.entries(ROLE_GRANTS)) {
    const [r] = await tx`
      insert into roles (institution_id, key, name, is_system) values (null, ${role}, ${ROLE_NAMES[role]}, true)
      on conflict do nothing returning id`;
    const roleId = r?.id ?? (await tx`select id from roles where institution_id is null and key=${role}`)[0].id;
    await tx`delete from role_permissions where role_id=${roleId}`;
    for (const [perm, scope] of Object.entries(grants))
      await tx`insert into role_permissions (role_id, permission_id, scope)
               select ${roleId}, id, ${scope}::permission_scope from permissions where key=${perm}`;
  }
});
console.log("RBAC seeded:", ALL_PERMISSION_KEYS.length, "permissions");
await sql.end();
