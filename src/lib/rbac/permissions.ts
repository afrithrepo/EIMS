// Dependency-free so it can be unit-tested and shared by API, UI and AI tools.
export type Role = "super_admin" | "institution_admin" | "teacher" | "student" | "parent";
export type Scope = "platform" | "all" | "class" | "children" | "own";
export type Grants = Record<string, Scope>;

const CRUD = ["create", "read", "update", "delete"] as const;
const crud = (r: string, s: Scope): Grants => Object.fromEntries(CRUD.map((a) => [`${r}:${a}`, s]));
const g = (...parts: Grants[]): Grants => Object.assign({}, ...parts);

const adminAll = (...resources: string[]) => g(...resources.map((r) => crud(r, "all")));

export const ROLE_GRANTS: Record<Role, Grants> = {
  // Platform staff: NO student/academic/fee data. Break-glass access is a separate audited flow.
  super_admin: g(
    crud("institution", "platform"), crud("plan", "platform"), crud("subscription", "platform"),
    { "platform_usage:read": "platform", "ai_usage:read": "platform", "audit_log:read": "platform",
      "integration:manage": "platform", "support:manage": "platform", "settings:update": "platform" },
  ),
  institution_admin: g(
    adminAll("user", "student", "teacher", "staff", "academic", "timetable", "fee_structure", "invoice", "concession", "announcement", "exam", "assignment", "material"),
    { "attendance:read": "all", "attendance:create": "all", "attendance:update": "all", "attendance_correction:approve": "all",
      "marks:read": "all", "marks:approve": "all", "marks:publish": "all", "report_card:read": "all", "report_card:publish": "all",
      "payment:read": "all", "payment:create": "all", "leave:read": "all", "leave:decide": "all",
      "report:read": "all", "report:export": "all", "integration:manage": "all", "settings:update": "all",
      "audit_log:read": "all", "notification:read": "own", "notification:configure": "all",
      "ai:use": "all", "ai_usage:read": "all", "ai_approval:decide": "all", "message:send": "all", "consent:manage": "all" },
  ),
  teacher: {
    "student:read": "class", "attendance:read": "class", "attendance:create": "class", "attendance:update": "class",
    "attendance_correction:request": "class", "marks:read": "class", "marks:create": "class", "marks:update": "class", "marks:submit": "class",
    "assignment:create": "class", "assignment:read": "class", "assignment:update": "class", "assignment:delete": "class",
    "submission:read": "class", "submission:grade": "class", "material:create": "class", "material:read": "class", "material:delete": "class",
    "timetable:read": "own", "exam:read": "all", "announcement:read": "all", "leave:read": "own", "leave:create": "own",
    "report:read": "class", "notification:read": "own", "ai:use": "own", "ai_approval:decide": "class", "message:send": "class",
  },
  student: {
    "student:read": "own", "attendance:read": "own", "marks:read": "own", "report_card:read": "own", "timetable:read": "own", "exam:read": "own",
    "assignment:read": "own", "submission:create": "own", "submission:read": "own", "material:read": "own", "invoice:read": "own", "payment:read": "own",
    "announcement:read": "all", "notification:read": "own", "ai:use": "own", "leave:create": "own", "leave:read": "own",
  },
  parent: {
    "student:read": "children", "attendance:read": "children", "marks:read": "children", "report_card:read": "children", "timetable:read": "children",
    "exam:read": "children", "assignment:read": "children", "invoice:read": "children", "payment:read": "children", "payment:create": "children",
    "leave:create": "children", "leave:read": "children", "announcement:read": "all", "notification:read": "own", "ai:use": "children",
    "message:send": "children", "consent:manage": "children",
  },
};

export const ALL_PERMISSION_KEYS = [...new Set(Object.values(ROLE_GRANTS).flatMap((x) => Object.keys(x)))].sort();
