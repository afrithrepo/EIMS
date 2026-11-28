# EIMS by Media Hive Solutions
Multi-tenant, AI-powered Educational Institution Management System. **Status: MVP (M1a foundation + M1b auth + core modules + AI assistant). See `docs/DEPLOY.md` for setup, demo accounts and known limitations.**

## Setup
```
cp .env.example .env     # fill values; never commit
npm i
npx drizzle-kit generate # creates ./drizzle from src/db/schema
npm run db:migrate       # tables + RLS + triggers + grants
npm run db:seed:rbac
npm run test:rbac        # no DB needed
npm test                 # needs Postgres: tenant isolation tests
```
## Rules
- App code reaches tenant data only through `withTenant()` (sets `app.institution_id` per transaction).
- Every route/AI tool calls `authorize(principal, "resource:action", target)` before data access.
- Runtime uses `eims_app` (no BYPASSRLS). `eims_platform` is for audited platform operations only.

## Run the app
```
npm run dev      # http://localhost:3000
npm run typecheck
npm run test:unit
```
See `docs/M1b.md` for the auth flow and Supabase setup.
