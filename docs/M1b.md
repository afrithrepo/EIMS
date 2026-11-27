# M1b: app shell, design system, authentication

## Login flow
1. User enters **institution code + email/username + password** (`platform` is reserved for Media Hive staff).
2. Server action validates (Zod), rate-limits per IP (20/min) and per account (5/5 min), resolves tenant then user inside that tenant.
3. Supabase Auth verifies the password against an internal identity `<user-id>@AUTH_EMAIL_DOMAIN`. Real emails are not globally unique across tenants, so they are never used as the auth identity.
4. Result is logged to `login_logs` (success and reason). Users see one generic error to prevent account enumeration.
5. `must_set_password` users go to `/setup-password`; others to their role dashboard. `?next=` is only honoured inside the user's own role space.

## Authorization layers
- `middleware.ts`: cheap check of role from signed JWT `app_metadata` (edge-safe). Not authoritative.
- `requirePrincipal(role)`: authoritative; re-reads user, role, tenant status, teacher sections, verified parent links from the DB every request.
- `withTenant()` + RLS: database-level isolation.

## Not in M1b (next: M1c)
- Self-service password reset by email/OTP, Google/Microsoft login, bulk CSV/Excel user import
- Idle session timeout (set JWT expiry in Supabase now; app-level idle timeout in M1c)
- Institution/user creation UI (M2). Until then, create the first platform user and a demo institution with `provisionAuthUser()` from a script.

## Supabase setup checklist
1. Create project (Mumbai region). Put URL, anon key, service-role key in `.env` (never in git).
2. Disable public sign-ups (Auth > Providers > Email > "Allow new users to sign up" off).
3. Set JWT expiry to 3600s and enable refresh-token rotation.
4. Set `AUTH_EMAIL_DOMAIN` to a domain you control.
