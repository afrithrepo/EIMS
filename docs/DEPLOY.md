# Deploying the EIMS MVP (Supabase + Vercel)

## 1. Supabase
1. Create a project (region: Mumbai / ap-south-1).
2. **Auth**: Authentication > Providers > Email: turn OFF "Allow new users to sign up" and "Confirm email" is irrelevant (users are created by the server). Set JWT expiry 3600.
3. **Connection strings** (Project > Connect):
   - `DATABASE_ADMIN_URL`: *Session pooler* string, user `postgres.<project-ref>` (used from your machine for migrations/seed).
   - `DATABASE_PLATFORM_URL`: *Transaction pooler* (port 6543), user `postgres.<project-ref>`. This role bypasses RLS and is used only for login lookups and /platform.
   - `DATABASE_URL`: *Transaction pooler* (port 6543) but with user `eims_app.<project-ref>` (role created in step 4).
4. Keys: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only).

## 2. Local one-time setup
```
cp .env.example .env            # fill in values (never commit .env)
npm i
npm run db:generate             # creates ./drizzle (commit it)
npm run db:migrate              # tables + RLS + triggers + grants (creates role eims_app)
```
Then in the Supabase SQL editor set the app role password (use the same one in DATABASE_URL):
```
alter role eims_app with password 'CHOOSE_A_LONG_RANDOM_PASSWORD';
```
```
npm run db:seed:rbac            # permissions + system roles
npm run db:seed:demo            # demo institution + logins (needs DEMO_PASSWORD, AUTH_EMAIL_DOMAIN)
npm run dev
```
## 3. Vercel
Import the GitHub repo. Add every variable from `.env.example` (Production + Preview). Deploy. No build-time DB access is needed.
Recommended before real users: create a free Upstash Redis and set `UPSTASH_REDIS_REST_URL/TOKEN` (otherwise rate limiting is per-instance only).

## Demo accounts
Institution code `demo-school`, password = your `DEMO_PASSWORD`.
`admin` · `teacher01`–`teacher10` · `student001`–`student020` · `parent01`–`parent30` (parent01 guards student001/002).
Media Hive staff: code `platform`, username = `PLATFORM_ADMIN_EMAIL` (if set).

## Known MVP limitations (honest list)
- Not built: online payments (Razorpay/Stripe/PayU), email/SMS/WhatsApp/push (in-app only), Google/Microsoft login, password reset by email/OTP, bulk CSV import, leave requests, file uploads/learning materials, PDF/Excel export (CSV only), report cards, attendance-correction approvals, timetable editor, fee-structure/invoice generation UI, consent management UI, per-institution encrypted integration credentials page, platform plans/billing/usage console.
- AI uses one platform-level key (env), read-only tools, consented students only. Early-warning analytics is not built.
- Idle session timeout is not enforced beyond Supabase JWT expiry.
- Rate limiting needs Upstash to be effective on Vercel.
- This code has NOT been compiled or run end to end. Expect to fix some type/runtime errors on first `npm run typecheck`.
