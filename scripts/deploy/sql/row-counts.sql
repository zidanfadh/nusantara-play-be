-- Exact row count of every table in the public schema, sorted (Phase 31). Read-only.
-- Output: "schema.table<TAB>count". backup.sh stores it next to the dump; restore.sh compares after a restore.
SELECT table_schema || '.' || table_name,
       (xpath('/row/c/text()',
              query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name),
                           false, true, '')))[1]::text
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY 1;
