# EIMS ERD (M1 schema)

```mermaid
erDiagram
  institutions ||--o{ subscriptions : has
  plans ||--o{ subscriptions : defines
  institutions ||--o{ users : employs
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  roles ||--o{ role_permissions : holds
  permissions ||--o{ role_permissions : in
  institutions ||--o{ academic_years : runs
  academic_years ||--o{ classes : contains
  classes ||--o{ sections : splits
  classes ||--o{ class_subjects : teaches
  subjects ||--o{ class_subjects : in
  students ||--o{ enrollments : "per year"
  sections ||--o{ enrollments : holds
  parents ||--o{ parent_student_links : guards
  students ||--o{ parent_student_links : linked
  students ||--o{ consents : "DPDP"
  teachers ||--o{ teacher_assignments : teaches
  sections ||--o{ teacher_assignments : for
  sections ||--o{ timetable_slots : schedules
  students ||--o{ attendance : marked
  attendance ||--o{ attendance_corrections : amended
  exams ||--o{ exam_schedules : has
  exam_schedules ||--o{ marks : scored
  students ||--o{ marks : receives
  exams ||--o{ report_cards : yields
  assignments ||--o{ submissions : receives
  students ||--o{ invoices : billed
  invoices ||--o{ invoice_items : lists
  invoices ||--o{ payments : settled_by
  users ||--o{ notifications : gets
  ai_conversations ||--o{ ai_messages : contains
  integrations ||--o{ integration_sync_logs : logs
```

Every tenant table carries `institution_id`; RLS policy `tenant_isolation` is applied by `db/sql/001_tenancy_rls.sql`.
Append-only: audit_logs, login_logs, ai_usage_logs, ai_messages, payments (app role). Soft delete via `deleted_at` on people, academic setup, assignments, invoices.

## Known hardening items (tracked)
- Cross-tenant FK mismatch (a row in tenant A pointing at a parent in tenant B) is blocked on writes by RLS only when the parent is read; add composite FKs `(institution_id, id)` on high-risk links in M2.
- Supabase Auth owns sessions/passwords, so no `sessions` table is kept here.
- Enum-like text columns (status, kind) get Zod validation now and CHECK constraints in M2.
