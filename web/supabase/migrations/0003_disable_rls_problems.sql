-- `problems` came back from Supabase with RLS enabled and zero policies —
-- confirmed by querying it with the anon key: 0 rows, no error (RLS-deny
-- returns an empty set silently, not a permission error). The service-role
-- key saw all 1427 seeded rows, so the data is fine; only the app's
-- per-request (anon/authenticated) client was being silently filtered out.
-- Likely cause: the table was created via Supabase's Table Editor UI rather
-- than the SQL editor — the Table Editor enables RLS by default even when
-- the migration SQL never asked for it.
--
-- Per the original design (0002_problems_and_recommendations.sql): no RLS
-- needed, `problems` is public/read-only data.

alter table problems disable row level security;
