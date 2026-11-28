import test from "node:test";
import assert from "node:assert/strict";
import { roleHome, requiredRoleForPath, safeNext, isPublicPath } from "../src/lib/auth/routes.ts";
import { NAV } from "../src/lib/nav.ts";

test("each role redirects to its own dashboard", () => {
  assert.equal(roleHome("super_admin"), "/platform");
  assert.equal(roleHome("institution_admin"), "/admin");
  assert.equal(roleHome("teacher"), "/teacher");
  assert.equal(roleHome("student"), "/student");
  assert.equal(roleHome("parent"), "/parent");
  assert.equal(roleHome("hacker"), "/login");
  assert.equal(roleHome(undefined), "/login");
});
test("path ownership", () => {
  assert.equal(requiredRoleForPath("/admin/students"), "institution_admin");
  assert.equal(requiredRoleForPath("/platform"), "super_admin");
  assert.equal(requiredRoleForPath("/administrator"), null);
  assert.equal(requiredRoleForPath("/notifications"), null);
});
test("safeNext blocks open redirects and cross-role jumps", () => {
  assert.equal(safeNext("https://evil.com", "teacher"), "/teacher");
  assert.equal(safeNext("//evil.com", "teacher"), "/teacher");
  assert.equal(safeNext("/\\evil.com", "teacher"), "/teacher");
  assert.equal(safeNext("/admin/students", "teacher"), "/teacher");
  assert.equal(safeNext("/teacher/attendance", "teacher"), "/teacher/attendance");
  assert.equal(safeNext(null, "parent"), "/parent");
});
test("public paths", () => {
  assert.ok(isPublicPath("/login"));
  assert.ok(!isPublicPath("/loginx"));
  assert.ok(!isPublicPath("/admin"));
});
test("every role has a nav whose first item is its dashboard and hrefs stay in its space", () => {
  for (const [role, items] of Object.entries(NAV)) {
    assert.equal(items[0].href, roleHome(role));
    for (const i of items) assert.ok(i.href.startsWith(roleHome(role)) || ["/assistant", "/notifications", "/announcements"].includes(i.href), i.href);
  }
});
