# Deployment inventory (Phase 31, Step 0)

State of `main` after Phase 30 (backend `449f0de`, frontend `2091d0f`). Nothing here has been deployed.
Used by [RUNBOOK.md](RUNBOOK.md). Facts come from the code and the phase reports, not from the production server
(nobody has access to it).

## 1. Pending deployment items

Order on deploy day = the column "Step". "Mig" = needs a migration, "Env" = server env vars, "Vercel" = a Vercel
variable plus a frontend redeploy, "Admin" = a manual action by an admin_kpoti account after the deploy.

| Item | Phase | What | Mig | Env | Vercel | Admin | Step | Verify after deploy |
|---|---|---|---|---|---|---|---|---|
| 1 | 06 | `verifikasi_queue.catatan_kurator` | yes (1795000000000) | – | – | – | M1 | `migrate-check.sh` shows it applied; `\d verifikasi_queue` has the column |
| 2 | 06 | `TRUST_PROXY` | – | `TRUST_PROXY=loopback, uniquelocal` (Docker) | – | – | E | Anonymous requests are throttled per visitor (see Step 2 of the phase), not globally |
| 3 | 06 | Media ownership, race-safe stock/queue, public user shape, no PII in logs, avatar_url rule | – | – | – | – | C | `GET /api/events` shows no `supabase_user_id`; e2e smoke |
| 4 | 07 | `supabase_user_id` nullable + `user_credentials`, `refresh_tokens`, `auth_identities` | yes (1795100000000) | – | – | – | M2 | Tables exist |
| 5 | 07 | RS256 keys | – | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `JWT_KEY_ID`, `JWT_ISSUER`, `JWT_AUDIENCE` (+ optional TTLs, `AUTH_ACCEPT_SUPABASE_TOKENS=true`) | – | – | E | `GET /api/auth/jwks.json` → 200 with one key (404 = keys missing) |
| 6 | 08 | Register/login/refresh/logout, cookies, CSRF, lockout (`npm ci` adds cookie-parser) | – | `AUTH_COOKIE_PATH`, `AUTH_COOKIE_SECURE`, `FRONTEND_URLS`, `FRONTEND_ORIGIN_PATTERNS`, `LOGIN_*` | – | – | C | `POST /api/auth/login` with a wrong password → 401 generic; `POST /api/auth/refresh` without Origin → 403 |
| 7 | 06 | Redact old plain-text passwords in `audit_logs.changes` (CLAUDE.md says `audit_log`; the entity table is `audit_logs`) | – (data fix) | – | – | DB operator | D1 (after backup) | `SELECT count(*) ... LIKE '%"newPassword":"%' AND NOT LIKE '%[REDACTED]%'` = 0 |
| 8 | 09 | `auth_tokens`, `email_verifications`, email flows | yes (1795200000000) | `APP_PUBLIC_URL`, `SMTP_*`, optional TTLs | – | – | M3 + E | `POST /api/auth/forgot-password` → 200 and the email arrives at a test mailbox |
| 9 | 10 | Single domain | – | `FRONTEND_URLS=https://nusantaralegacy.org` | – | – | E | CORS preflight with `Origin: https://nusantaralegacy.org` returns ACAO |
| 10 | 15 | Rewards ledger, trigger | yes (1795300000000) | optional `POINTS_HOLD_DAYS` | – | – | M4 | `rewards:reconcile` → exit 0 |
| 11 | 18 | Landing stats published-only | – | – | – | – | C | `GET /api/stats/landing` `totalProt` equals the ARSIP_NASIONAL count |
| 12 | 25 | Admin media removal / move to REVISI | – | – | – | yes: remove the SEPANGKAL files | A1 | `curl -I <PDF URL>` → 403/404 |
| 13 | 26 | No self-review, resubmit note | – (needs M1) | – | `NEXT_PUBLIC_PROT_RESUBMIT_NOTE=true`, `NEXT_PUBLIC_PROT_SELF_REVIEW_RULE=true` | – | V1 | Pakar creator → 403 on pick |
| 14 | 29 | `login_locked` 429, `reason` on token errors | – | – | – | – | C | 5 wrong logins for a test email → 429 with `Retry-After` |
| new | 31 | Client IP from Vercel, health with DB | – | `NP_PROXY_SECRET` (server AND Vercel) | `NP_PROXY_SECRET` (server-only on Vercel) | – | E + V1 | `GET /api/health` → `{"status":"ok","db":"ok"}`; throttle per visitor |
| new | 32 | `media_uploads`, presign/confirm routes, private-until-published, legacy uploads on disk with lower limits | yes (1795400000000) | `UPLOAD_MODE` (default legacy), optional `UPLOAD_*`; the image sets `UPLOAD_SPOOL_DIR` | `NEXT_PUBLIC_UPLOAD_MODE` (default legacy) | AWS console: bucket policy, CORS, IAM (RUNBOOK D.2) | M5 + C, later U | Legacy upload of a photo works; `POST /api/uploads/presign` → 401 (404 with `uploads_disabled` while legacy) |
| new | 33 | PROT media stored as JSON strings in jsonb converted to real arrays (data migration); new writes are real arrays; generic `/api/upload/*` routes removed; PROT media index deletes only the record's own files | yes (1795500000000, changes rows: backup first) | – | – | – | M6 + C | RUNBOOK B.4 query → 0; `POST /api/upload/image` → 404 |
| later | 29 | Switch the frontend login | – | – | `NEXT_PUBLIC_AUTH_MODE=local` | – | L (separate day) | Runbook part C |

Steps: M = migrations (all six in one `migration:run`, before the new code starts), E = server env file, C = the new
code itself, D = data fix, A = admin action, V = Vercel flags, L = login cutover, U = the upload switch (RUNBOOK D.2,
its own day after B).

## 2. Migrations

`src/migrations/` (TypeORM, table `migrations`). Production baseline = everything up to and including
`1776051967117-EnableRlsOnPublicTables` (written by the original team before Phase 01; Phase 01 recorded the repo,
NOT a production dump). **The production schema is NOT known**: no dump exists, nobody has read the production
`migrations` table. Phase 05 decided the entities are the local source of truth until a dump is available.

| # | Migration | Phase | Additive? | down() | Revert tested |
|---|---|---|---|---|---|
| 1 | `1795000000000-AddCatatanKuratorToVerifikasiQueue` | 06 | yes (`ADD COLUMN IF NOT EXISTS`, nullable text) | drops the column | yes, Phase 06 (run/revert/run/revert) and Phase 31 rehearsal |
| 2 | `1795100000000-CreateSelfHostedAuthTables` | 07 | yes, except `users.supabase_user_id DROP NOT NULL` (explicitly allowed by Phase 07) | drops 3 tables; restores NOT NULL only if no user lacks a Supabase id | yes, Phase 07 and Phase 31 |
| 3 | `1795200000000-CreateEmailAuthTokens` | 09 | yes (2 new tables) | drops both | yes, Phase 09 and Phase 31 |
| 4 | `1795300000000-CreateRewardsLedger` | 15 | yes (4 tables, function, 2 triggers, index) | drops all of them | not recorded in the Phase 15 report; tested in the Phase 31 rehearsal |
| 5 | `1795400000000-CreateMediaUploads` | 32 | yes (1 table `media_uploads`, 4 indexes, text + CHECK, FK to `users`) | drops the table | yes, Phase 32 (revert/run/revert/run on the dev DB; migrated = synchronized schema) |
| 6 | `1795500000000-NormalizeProtMediaJsonb` | 33 | no schema change; a DATA migration: PROT media values stored as a JSON string become the array/object they hold (only those rows; same decoded value; unparseable strings left alone; idempotent) | documented no-op (readers accept both shapes; the way back is the pre-deploy backup) | yes, Phase 33 (dev DB with seeded rows of both shapes: revert/run/revert/run, counts and a row-by-row comparison; integration test `test/integration/prot-media-jsonb.int-spec.ts`) |

Requirements: `uuid_generate_v4()` (extension `uuid-ossp`; already used by older tables, and Supabase has it in
schema `extensions`, which is on the search path there). Migrations 1 to 5 use `IF NOT EXISTS` and migration 6 converts only string-typed values, so running any of them twice is a no-op.

How the runbook detects the real schema before migrating (`scripts/deploy/migrate-check.sh`, read-only, one
`psql` session with `default_transaction_read_only=on`):

1. Does `public.migrations` exist? Which rows (`name`, `timestamp`)? Is the newest one `EnableRlsOnPublicTables1776051967117`?
2. Do the objects the four migrations create already exist (`verifikasi_queue.catatan_kurator`, `user_credentials`,
   `refresh_tokens`, `auth_identities`, `auth_tokens`, `email_verifications`, `reward_ledger`, ...)?
3. Is `users.supabase_user_id` nullable? Does `uuid_generate_v4()` resolve?
4. The tables the four migrations reference exist: `users`, `verifikasi_queue`.
5. Server version (`SHOW server_version`), database size, row counts of the main tables (kept as the "before" record).

If the `migrations` table is missing or its newest row is not the baseline, STOP (runbook A.4): the database was not
built from these migrations and needs a person to compare it first.

## 3. Backend env vars

Source: `src/config/*.ts`, `src/modules/**`. "Req" = the app needs it for that feature in production.

| Name | Req | Example | Secret | Used in |
|---|---|---|---|---|
| `NODE_ENV` | yes | `production` | no | config, cookies (Secure default), logs |
| `UPLOAD_MODE` | no (`legacy`) | `presigned` only after RUNBOOK D.2 step 1 | no | `config/uploads.config.ts` (Phase 32) |
| `UPLOAD_PRESIGN_TTL_SECONDS`, `UPLOAD_VIEW_TTL_SECONDS`, `UPLOAD_MAX_PENDING_PER_USER`, `UPLOAD_LEGACY_MAX_REQUEST_MB` | no (600, 900, 30, 100) | – | no | same |
| `UPLOAD_SPOOL_DIR` | set by `docker-compose.prod.yml` | `/var/spool/nusantara-uploads` | no | `storage/legacy-upload.ts` |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE` | **never in production** (local MinIO only) | – | no | `config/aws.config.ts` |
| `PORT` | no (3000) | `3000` | no | `main.ts` |
| `APP_NAME` | no | `Nusantara Legacy` | no | app config, emails |
| `TRUST_PROXY` | yes | `loopback, uniquelocal` | no | `common/http/trust-proxy.ts` |
| `NP_PROXY_SECRET` | yes (Phase 31) | 32+ random chars | **yes** | `common/http/client-ip.ts` |
| `FRONTEND_URLS` | yes | `https://nusantaralegacy.org` | no | CORS, CSRF |
| `FRONTEND_URL` | no (fallback) | – | no | CORS fallback |
| `FRONTEND_ORIGIN_PATTERNS` | no | `https://<project>-git-[a-z0-9-]+-<team>\.vercel\.app` (placeholder) | no | CSRF |
| `DATABASE_URL` or `DATABASE_HOST/PORT/USER/PASSWORD/NAME` | yes | `postgres://...` | **yes** (password) | `config/data-source-options.ts` |
| `DATABASE_SSL` | yes for Supabase | `true` | no | same |
| `SUPABASE_URL` | yes while Supabase tokens are accepted | `https://<ref>.supabase.co` | no | legacy strategy, admin client |
| `SUPABASE_ANON_KEY` | yes (read at start) | – | semi | `supabase.config.ts` |
| `SUPABASE_SERVICE_ROLE_KEY` | yes (legacy path) | – | **yes** | legacy strategy, admin client |
| `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_PUBLIC_KEY_JWK` | no (read, unused) | – | yes | config only |
| `JWT_PRIVATE_KEY` | yes | base64 PEM | **yes** | `auth.config.ts` |
| `JWT_PUBLIC_KEY` | yes | base64 PEM | no | same |
| `JWT_KEY_ID` | yes | `np-2026-12` | no | same |
| `JWT_ISSUER` | yes | `https://api.nusantaralegacy.org` | no | same |
| `JWT_AUDIENCE` | yes | `nusantara-play` | no | same |
| `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_REUSE_GRACE_SECONDS` | no (900 / 30 / 20) | – | no | same |
| `AUTH_ACCEPT_SUPABASE_TOKENS` | no (true) | `true` | no | same |
| `AUTH_COOKIE_PATH` | no (`/backend-api/auth`) | – | no | same |
| `AUTH_COOKIE_SECURE` | no (true in production) | – | no | same |
| `LOGIN_MAX_FAILED`, `LOGIN_LOCK_MINUTES` | no (5 / 15) | – | no | same |
| `APP_PUBLIC_URL` | yes | `https://nusantaralegacy.org` | no | email links |
| `EMAIL_VERIFICATION_TTL_HOURS`, `PASSWORD_RESET_TTL_MINUTES` | no (24 / 60) | – | no | email tokens |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_FROM` | yes | `smtp.example.com`, `587`, `false` | no | `notifications/` |
| `SMTP_PASS` | yes | – | **yes** | same |
| `USER_CREDENTIAL_EMAIL_ENABLED` | no (false) | – | no | admin-created users |
| `POINTS_HOLD_DAYS` | no (7) | – | no | rewards |
| `AWS_REGION` | yes | `ap-southeast-2` | no | `storage/` (also builds public URLs) |
| `AWS_ACCESS_KEY_ID` | yes | `AKIA...` | semi | same |
| `AWS_SECRET_ACCESS_KEY` | yes | – | **yes** | same |
| `AWS_S3_BUCKET` | yes | `nusantara-play-storage` | no | same |
| `BLOCKCHAIN_RPC_URL`, `BLOCKCHAIN_CONTRACT_ADDRESS`, `BLOCKCHAIN_NETWORK` | no (deprioritized; empty = inactive) | – | no | `blockchain/` |
| `BLOCKCHAIN_PRIVATE_KEY` | no | – | **yes** | same |
| `DB_*` | no (deprecated, CLI only) | – | – | `typeorm.config.ts` |

Note: `.env.example` says `AWS_REGION=ap-southeast-1`, but the bucket the frontend loads photos from is in
`ap-southeast-2` (`next.config.ts` `remotePatterns`). `StorageService` builds stored URLs from `AWS_REGION`, so a
wrong region would store URLs the frontend cannot optimize. Production must use `ap-southeast-2`.

## 4. Vercel (frontend) env vars

All `NEXT_PUBLIC_*` are inlined at BUILD time: changing one needs a redeploy.

| Name | Today on production | Target | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_BACKEND_API_URL` | `https://api.nusantaralegacy.org/api` | same | server-side calls |
| `BACKEND_ORIGIN` | unset (default `https://api.nusantaralegacy.org`) | unset | rewrite target |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | set | keep until the Supabase mode is retired | supabase mode only |
| `NEXT_PUBLIC_AUTH_MODE` | unset (= supabase) | `local` on login cutover day | rollback = unset |
| `NEXT_PUBLIC_SHOW_PROT_DOCUMENTS` | unset (off) | off until the curator decides | Phase 25 |
| `NEXT_PUBLIC_PROT_RESUBMIT_NOTE` | unset | `true` after the backend deploy | Phase 26, item 13 |
| `NEXT_PUBLIC_PROT_SELF_REVIEW_RULE` | unset | `true` after the backend deploy | Phase 26, item 13 |
| `NP_PROXY_SECRET` | – | same value as the server, **not** `NEXT_PUBLIC`, Production (and Preview if previews log in) | Phase 31, read by the middleware at runtime |

## 5. What already existed for deployment (before Phase 31)

| File | State before Phase 31 |
|---|---|
| `Dockerfile` | multi-stage, `node:23-alpine` (not LTS), non-root, `npm ci --omit=dev`, no HEALTHCHECK, no migrations in the image |
| `docker-compose.prod.yml` | one service, `build:`, port `127.0.0.1:3000`, `env_file: .env`, healthcheck `curl /api/health`, log rotation 10m x 3; no resource limits, no read-only fs, no image tag, no database |
| `.dockerignore` | present (excludes .env, tests, docs) |
| `nginx/nginx.conf` | for the old host `api-nusantaraplay.kpoti.id`; TLS by certbot, 50 MB body, 60 s timeouts, `limit_req 10r/s` per `$binary_remote_addr` (= Vercel IPs), `X-XSS-Protection` (obsolete), no gzip |
| `docs/deployment-vps.md` | Indonesian walk-through (Ubuntu 22.04, Docker, nginx, certbot, GitHub Actions); env list out of date (no JWT, SMTP, TRUST_PROXY). Deleted in Phase 33: RUNBOOK.md replaces it (its GitHub Actions / GHCR auto-deploy was never set up) |
| pm2 / systemd / scripts | none |
| Health | `GET /api/health` (static `{status, message, timestamp, version}`, no DB check) and `GET /api/auth/health` |
| Backups | none |
