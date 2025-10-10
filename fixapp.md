Task: Fix multi-tenant data isolation (cross-account visibility bug)

Problem: After review, I found that database records that should be isolated per logged-in account/tenant are visible from other accounts. Example: a user authenticated under account A can see data that belongs to account B.

Goal: Ensure strict per-account data isolation so every read/write is scoped to the authenticated account (tenant). No user in account A should be able to read, write, or reference records from account B.

What to do:

Audit all queries (API handlers, services, background jobs) and enforce scoping by account_id (or equivalent) on every SELECT/UPDATE/DELETE and on all JOINs.

Add server-side guards (no client-only checks): middleware/interceptors that inject account_id filters and validate access on by-id lookups.

Add database-level protections:

If using Postgres: implement Row Level Security (RLS) on all multi-tenant tables with policies restricting rows to current_setting('app.account_id') (or similar).

Add composite unique keys including account_id (e.g., (account_id, external_id)), and foreign keys that include account_id to prevent cross-tenant relations.

Prevent mass-assignment of account_id from the client; set it solely from the authenticated session on create.

Add tests:

Listing resources returns only rows where account_id == current_account_id.

Fetch by ID from a different account returns 404/403.

Creating/updating cannot move a record to another account_id.

Admin/superuser bypass (if exists) is explicitly covered and audited.

Migrations: backfill missing account_id on existing rows and add NOT NULL + indexes.

Performance: ensure all account_id filters are indexed.

Deliverables:

Code changes with enforced tenant scoping (middleware + query fixes).

DB migrations (constraints, indexes, RLS/policies if applicable).

Automated tests proving isolation.

Short README explaining the isolation model and how to set account_id in the request context.

Assumptions: Use our existing auth context to get the current account_id. If the stack is Postgres + ORM, prefer ORM-level global scopes plus DB-level RLS for defense-in-depth.