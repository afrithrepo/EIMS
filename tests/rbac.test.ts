import test from "node:test";
import assert from "node:assert/strict";
import { can, type Principal } from "../src/lib/rbac/authorize.ts";

const T1 = "inst-1", T2 = "inst-2";
const admin: Principal = { userId: "u-a", role: "institution_admin", institutionId: T1 };
const teacher: Principal = { userId: "u-t", role: "teacher", institutionId: T1, sectionIds: new Set(["sec-A"]) };
const student: Principal = { userId: "u-s", role: "student", institutionId: T1, studentId: "stu-1" };
const parent: Principal = { userId: "u-p", role: "parent", institutionId: T1, childStudentIds: new Set(["stu-1", "stu-2"]) };
const platform: Principal = { userId: "u-m", role: "super_admin", institutionId: null };

test("super admin manages institutions but cannot read student data", () => {
  assert.ok(can(platform, "institution:create"));
  assert.ok(!can(platform, "student:read"));
  assert.ok(!can(platform, "marks:read"));
  assert.ok(!can(platform, "invoice:read"));
});
test("tenant admins cannot touch platform resources", () => {
  assert.ok(!can(admin, "institution:create"));
  assert.ok(!can(admin, "plan:update"));
});
test("cross-tenant access is denied for every tenant role", () => {
  for (const p of [admin, teacher, student, parent])
    assert.ok(!can(p, "student:read", { institutionId: T2, studentId: "stu-1", sectionId: "sec-A" }), p.role);
});
test("teacher limited to assigned sections", () => {
  assert.ok(can(teacher, "attendance:create", { institutionId: T1, sectionId: "sec-A" }));
  assert.ok(!can(teacher, "attendance:create", { institutionId: T1, sectionId: "sec-B" }));
});
test("teacher cannot approve or publish marks, or approve corrections", () => {
  assert.ok(can(teacher, "marks:submit", { sectionId: "sec-A" }));
  assert.ok(!can(teacher, "marks:approve"));
  assert.ok(!can(teacher, "marks:publish"));
  assert.ok(!can(teacher, "attendance_correction:approve"));
  assert.ok(can(admin, "marks:approve"));
});
test("student sees only own data", () => {
  assert.ok(can(student, "marks:read", { studentId: "stu-1" }));
  assert.ok(!can(student, "marks:read", { studentId: "stu-2" }));
  assert.ok(!can(student, "marks:update"));
  assert.ok(!can(student, "student:update"));
});
test("parent sees only verified linked children", () => {
  assert.ok(can(parent, "attendance:read", { studentId: "stu-2" }));
  assert.ok(!can(parent, "attendance:read", { studentId: "stu-9" }));
  assert.ok(can(parent, "payment:create", { studentId: "stu-1" }));
  assert.ok(!can(parent, "marks:update", { studentId: "stu-1" }));
});
test("unknown permissions are denied by default", () => {
  assert.ok(!can(admin, "nonexistent:thing"));
});
test("tenant role without institution is denied", () => {
  assert.ok(!can({ ...admin, institutionId: null }, "student:read"));
});
