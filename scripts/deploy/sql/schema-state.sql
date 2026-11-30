-- Read-only schema state before migrating (Phase 31, scripts/deploy/migrate-check.sh).
-- Output: one "key<TAB>value" line per check. Runs with default_transaction_read_only=on.
SELECT 'server_version', current_setting('server_version');
SELECT 'database', current_database();
SELECT 'database_size', pg_size_pretty(pg_database_size(current_database()));
SELECT 'migrations_table', CASE WHEN to_regclass('public.migrations') IS NULL THEN 'missing' ELSE 'present' END;
-- The objects the four pending migrations create (present = that migration already ran or was applied by hand).
SELECT 'has_column verifikasi_queue.catatan_kurator',
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = 'public' AND table_name = 'verifikasi_queue'
                           AND column_name = 'catatan_kurator') THEN 'yes' ELSE 'no' END;
SELECT 'has_table ' || t,
       CASE WHEN to_regclass('public.' || t) IS NULL THEN 'no' ELSE 'yes' END
FROM unnest(ARRAY['user_credentials', 'refresh_tokens', 'auth_identities', 'auth_tokens',
                  'email_verifications', 'reward_ledger', 'reward_balances', 'user_prot_views',
                  'user_province_stamps']) AS t;
-- Tables the migrations depend on.
SELECT 'needs_table ' || t,
       CASE WHEN to_regclass('public.' || t) IS NULL THEN 'MISSING' ELSE 'ok' END
FROM unnest(ARRAY['users', 'verifikasi_queue', 'prot']) AS t;
SELECT 'users.supabase_user_id nullable',
       COALESCE((SELECT is_nullable FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'users'
                   AND column_name = 'supabase_user_id'), 'column missing');
SELECT 'uuid_generate_v4()',
       CASE WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'uuid_generate_v4') THEN 'available'
            ELSE 'MISSING (CREATE EXTENSION "uuid-ossp")' END;
SELECT 'row_count users', (SELECT count(*) FROM users)::text WHERE to_regclass('public.users') IS NOT NULL;
SELECT 'row_count prot', (SELECT count(*) FROM prot)::text WHERE to_regclass('public.prot') IS NOT NULL;
