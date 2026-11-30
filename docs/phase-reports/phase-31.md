# Phase 31: Deploy preparation (runbook, containers, client IP behind Vercel, cutover plan, small frontend fixes)

## 1. Summary

Nothing was deployed, and no production system was touched. Phase 31 prepares the backend deployment so that whoever gets access
can deploy in a few hours by following one runbook, with a backup and a rollback at every risky step.

- **Deployment kit (backend):**
  - a production image: node 24 LTS on bookworm-slim, non-root, production dependencies only, with a HEALTHCHECK and an entrypoint that also runs the migrations;
  - `docker-compose.prod.yml`: read-only filesystem, no capabilities, limits sized for 4 GB, an optional PostgreSQL 15 profile;
  - `GET /api/health`, which now also checks the database;
  - `.env.production.example`, nginx templates and seven scripts in `scripts/deploy/` (deploy with automatic rollback, backup, restore, read-only migration check, smoke test, server bootstrap, disk check);
  - systemd timers, cron and logrotate examples, and a least-privilege IAM policy.
- **The whole flow was rehearsed locally**, against a database at the Phase 01 baseline schema with demo data:
  - deploy end to end with the 4 pending migrations;
  - smoke test 16/16 against the container;
  - automatic rollback after a crashing release;
  - backup → restore into fresh databases, plain and GPG, with identical row counts;
  - the nginx template with TLS in front of the API;
  - the Vercel-simulated chain for the client IP.
- **Client IP behind Vercel:** the frontend middleware passes `x-np-client-ip` with a shared secret. The backend trusts it only when the secret matches, and tests cover spoofing, a wrong secret, a missing secret and direct calls.
- **Documents:** `docs/deploy/RUNBOOK.md` and `docs/deploy/RINGKASAN-UNTUK-BOS.md`.
- **The four frontend fixes are done:**
  - the login hint opens the plain `/forgot-password`, which now has the old-account line;
  - Krakatau appears on the 2d tier;
  - the HUD no longer covers the Aceh flag on the 2d tier;
  - a UTF-8 test runs in both repos.
- **Verification:** all tests, builds, lint and axe checks pass.

The phase is **complete**. One pre-existing local e2e failure was found (section 9): scenario 6 of the local login run fails the same way with `main`'s middleware.

## 2. Git

| | Backend `nusantara-play-be` | Frontend `nusantara-play-fe` |
|---|---|---|
| Branch | `phase-31-deploy-prep` | `phase-31-deploy-prep` |
| Base (`main` = `origin/main`) | `449f0de` | `2091d0f` (merge of PR #27) |
| Preflight | Phase 30 merged (fast-forward); no unmerged branch | Phase 30 merged (PR #27); no unmerged branch |
| Pushed | no | no |

Backend commits:

| Commit | Step |
|---|---|
| `8ce6f10` | Step 0: `docs/deploy/INVENTORY.md` |
| `b59f3dc` | Step 1: Dockerfile, entrypoint, compose, health with DB, `.env.production.example` |
| `ff99c2e` | Step 1: lint-clean health spec |
| `28dc299` | Step 2: `client-ip.ts`, wiring, unit + e2e tests |
| `cc3a2f1` | Step 3: nginx templates, scripts, timers, IAM policy; old `nginx/nginx.conf` removed |
| `05dbe7c` | Step 4 fix: restore via `pg_restore -f - \| psql`, dry-run schema check, `die` message |
| `5701e02` | Step 4: `smoke.sh`; env wins over `deploy.env` |
| `374dee9` | Step 5: RUNBOOK, RINGKASAN-UNTUK-BOS, old VPS doc marked superseded |
| `1956363` | Step 6.4: UTF-8 test |
| `908a302` | Step 7: CLAUDE.md |
| `efee574` | Step 7: CLAUDE.md cleanup-list note (e2e scenario 6) |
| (this report) | Step 7: `docs/phase-reports/phase-31.md` |

Frontend commits:

| Commit | Step |
|---|---|
| `652d2e5` | Step 2: middleware for `/backend-api`, `lib/http/backend-proxy-headers.ts`, tests |
| `c9b6cc7` | Step 6.1: login hint → plain `/forgot-password` with the old-account line |
| `cda5f67` | Step 6.2: Krakatau islet on the 2d tier |
| `d3c9525` | Step 6.3: 2d tier keeps the HUD off the Aceh flag |
| `c936ded` | Step 6.4: UTF-8 test |
| `ad36364` | Step 7: CLAUDE.md |
| `02571d5` | Step 7: CLAUDE.md cleanup-list note |

`git diff --stat main..HEAD`, backend (before this report): 42 files changed, 3116 insertions(+), 317 deletions(-), plus
the cleanup-list commit (CLAUDE.md +3). Frontend: 16 files changed, 645 insertions(+), 162 deletions(-), plus the
cleanup-list commit (CLAUDE.md +3). Per file: section 3.

## 3. Changes

Backend:

| File | Why |
|---|---|
| `docs/deploy/INVENTORY.md` (new) | Step 0: pending items, migrations, env vars, Vercel vars, existing deploy files |
| `Dockerfile` (rewritten) | node 24 LTS bookworm-slim (was node 23 alpine), 3 stages, `npm ci --omit=dev --ignore-scripts`, non-root `node`, HEALTHCHECK, entrypoint |
| `docker/entrypoint.sh` (new) | `serve`, `migrate`, `migrate-show`, `migrate-revert`, `reconcile`, `generate-keys` in the same image |
| `docker-compose.prod.yml` (rewritten) | Tagged image, read-only fs + tmpfs, `cap_drop: ALL`, `no-new-privileges`, init, limits (API 1.5 GB/1.5 CPU, DB 1.25 GB/1 CPU), log rotation, loopback port, optional `db` (profile `selfhosted-db`, `PG_SELFHOSTED_MAJOR`), env from `/etc/nusantara/*.env` |
| `.env.production.example` (new) | Every variable with production values or placeholders, no secrets |
| `src/app.controller.ts`, `src/app.controller.spec.ts` | `/api/health` with `SELECT 1` (2 s), 503 on failure, no version; 5 unit tests |
| `src/common/http/client-ip.ts`, `client-ip.spec.ts` (new) | Secret-gated client IP, header removal, `clientIpOf()`; 12 unit tests |
| `src/main.ts`, `test/e2e-app.ts` | Install `clientIpMiddleware(NP_PROXY_SECRET)` |
| `src/common/guards/user-throttler.guard.ts`, `src/modules/audit/audit.interceptor.ts`, `src/modules/auth-core/local-auth.controller.ts`, `src/modules/auth-core/email-flows.controller.ts` | Use `clientIpOf()` instead of `req.ip` |
| `test/client-ip.e2e-spec.ts` (new) | Match, spoofing, wrong secret, direct call, per-visitor throttling behind one Vercel IP, spoofer cannot escape the limit |
| `nginx/api.conf.template`, `nginx/api-http-only.conf.template` (new); `nginx/nginx.conf` (deleted) | New site for api.nusantaralegacy.org; the old file targeted the dead kpoti.id host |
| `scripts/deploy/{lib,deploy,backup,restore,migrate-check,smoke,server-bootstrap,disk-check}.sh`, `scripts/deploy/sql/{schema-state,row-counts}.sql` (new) | Deployment scripts (executable bit set in git) |
| `deploy/{deploy.env.example, systemd/*, cron/nusantara.cron, logrotate/nusantara}` (new) | Settings template, daily backup + hourly disk timers, cron alternative, log rotation |
| `docs/deploy/iam-policy-s3.json` (new) | Put / put-ACL / delete in the one bucket, ACL limited to `public-read`/`private` |
| `docs/deploy/RUNBOOK.md`, `docs/deploy/RINGKASAN-UNTUK-BOS.md` (new) | Step 5 |
| `docs/deployment-vps.md` | Banner: superseded by the runbook |
| `src/repo-encoding.spec.ts` (new) | Step 6.4 |
| `CLAUDE.md` | Overview, commands, `client-ip.ts`, health, `NP_PROXY_SECRET`; shared: Phase 31 bullet, "Deployment (Phase 31)", Pending deployment as one ordered list, deployment facts, risks, cleanup list, lint baseline, decisions |
| `docs/phase-reports/phase-31.md` (new) | This report |

Frontend:

| File | Why |
|---|---|
| `middleware.ts` | Runs for `/backend-api` too (matcher `/backend-api/:path*`), only to set request headers; no session check or redirect there |
| `lib/http/backend-proxy-headers.ts` (new) | Removes incoming `x-np-*`, adds `x-np-client-ip` (Vercel `x-real-ip`, strict IPv4/IPv6) + `x-np-proxy-secret` on Vercel with `NP_PROXY_SECRET` |
| `tests/middleware/backend-proxy.test.ts` (new), `tests/middleware/matcher.test.ts` | Header logic, IP validation, middleware branch (no session call, overridden request headers, no secret in the response); matcher now matches `/backend-api` |
| `components/auth/LoginForm.tsx` | Hint link → `LEGACY_ACCOUNT_HINT_HREF = '/forgot-password'` |
| `components/auth/local/ForgotPasswordForm.tsx` | Plain page: "Punya akun dari sistem lama? Langkah ini juga berlaku untukmu." (`data-legacy-note`); `?legacy=1` unchanged |
| `tests/auth/local-pages.test.tsx`, `tests/e2e-local/auth-local.e2e.mjs`, `tests/e2e-local/README.md` | The new link and line |
| `components/jelajah/Map2D.tsx`, `tests/jelajah/paper-map2d.test.tsx` | Krakatau islet on the 2d tier (aria-hidden, not interactive) |
| `lib/jelajah/map-layout.ts`, `components/jelajah/JelajahHub.tsx`, `tests/jelajah/hud-aceh-2d.test.tsx` (new) | `reservesFrameTop()`: 2d tier from 768 px keeps the overlay height free; the hub re-measures on tier change |
| `tests/repo/utf8.test.ts` (new) | Step 6.4 |
| `CLAUDE.md` | Architecture (middleware), env (`NP_PROXY_SECRET`), login pages, go-live checklist pointer, Krakatau 2d, 2d desktop framing; shared sections identical to the backend |

## 4. Decisions

1. **One image for API and migrations.** `nest build` already compiles `src/migrations` and `typeorm.config.ts` into
   `dist/`, and `typeorm`, `pg` and `dotenv` are production dependencies. So the image runs
   `typeorm migration:run -d dist/config/typeorm.config.js` (`entrypoint.sh migrate`), with no ts-node on the server.
2. **Debian slim, not alpine.** `@node-rs/argon2` resolves its glibc binary there; `--ignore-scripts` works, and argon2
   was checked inside the image.
3. **Rollback scope.** `deploy.sh` rolls back the container, never a migration. All four pending migrations are
   additive and the old code ignores them. A pre-deploy backup is mandatory (`--skip-backup` exists but warns).
4. **Database access from the scripts.** The scripts reach the database through a throwaway
   `postgres:<server major>-alpine` client container with a temporary env file holding only the `DATABASE_*` lines
   (mode 600). Data goes in and out over stdin/stdout, so no host path has to match the Docker daemon and no secret
   appears on a command line. The version is read with psql 17 first, so pg_dump is never older than the server.
5. **What the backups contain.** Only the `public` schema (`BACKUP_SCHEMAS`), because Supabase's own schemas are not
   the app's. Restores run `pg_restore -f - | sed (drop CREATE SCHEMA public) | psql --single-transaction`: the first
   rehearsal attempt showed that pg_dump writes `CREATE SCHEMA public` with `--schema=public`. Row counts are stored
   at backup time and compared after a restore.
6. **Read-only migration check without the TypeORM CLI.** `migrate-check.sh` does not use the CLI, because
   `migration:show` creates the `migrations` table when it is missing. It compares `dist/migrations` in the image with
   the table using read-only SQL. It stops (exit 2) when the table is missing, a baseline migration is missing, a
   needed table is missing, or `uuid_generate_v4()` is missing.
7. **Client IP.** The secret needs at least 32 characters, on both sides. The frontend adds headers only on Vercel
   (`VERCEL=1`), because elsewhere `x-real-ip` is client-controlled. The backend validates a single plain IP
   (`net.isIP`, no zone), ignores duplicated headers, and removes both headers right after the check. The middleware
   runs for every `/backend-api` path, including image-like endings, so a visitor cannot dodge the header cleanup
   (`/backend-api/x.png` is tested).
8. **nginx.**
   - `client_max_body_size 512m`, because the Phase 26 form allows 10 × 50 MB videos per request; bodies are
     spooled to disk.
   - 120 s timeouts, the same as the Vercel rewrite.
   - A coarse flood limit of 50 r/s (burst 200) per connecting address; per-visitor limits live in the API.
   - `listen 443 ssl http2` for nginx 1.24 (Ubuntu 24.04).
   - The app's own security headers are hidden so nginx sends each one exactly once.
   - Inline TLS settings (Mozilla intermediate), so the template validates without certbot's files.
   - `X-Forwarded-For` is overwritten, not appended.
9. **Health endpoint.** 2 s database timeout, 503 on failure, and no `version` field. The old static `1.0.0` was
   dropped, as the brief asks: no versions.
10. **Krakatau on the 2d tier.** A muted slab, like a decorative province, inside one `aria-hidden` group.
11. **HUD and the Aceh flag.** The fix applies to the 2d tier from 768 px wide only. The 2D map is width-limited there,
    so reserving `frameTop` moves the map down without shrinking it (tested: same scale up to a 300 px overlay; in the
    real run the overlay bottom was at 233 px). The 3D tiers and phones are unchanged.
12. **UTF-8 test.** It covers the files git tracks, which excludes generated output, and falls back to a folder walk
    without git. It also rejects double-encoded text. Each repo tests its own files.
13. **Env precedence.** `deploy.env` is parsed, not sourced (nothing in it can run commands), and a variable already
    set in the environment wins. This was found in the rehearsal: `HEALTH_TIMEOUT=30` had been overridden.

## 5. Deviations

1. **The rehearsal baseline is not a production dump.** Nobody has one. "The production baseline schema" was built
   as a `db:setup` database (entities and demo data) with the four post-baseline migrations reverted. That is the
   closest available approximation; the real production schema is still unknown, and `migrate-check.sh` decides on
   deploy day.
2. **The Step 4 e2e smoke is a curl script** (`smoke.sh`, reused on deploy day) run against the running container,
   not the Jest e2e suite. The Jest suite builds the app in-process and cannot target a container. The Jest e2e suite
   was run separately: 75 passed, 2 skipped.
3. **The NP_PROXY_SECRET check on deploy day** (RUNBOOK B.5 step 1) uses `audit_logs.ip_address` after an admin
   action, because the throttler keys are not logged.
4. **`audit_log` is `audit_logs`.** The runbook uses the real table name and says so.
5. **No live check on Vercel.** That headers set in middleware reach the external rewrite was verified with
   `next start` and the local backend (and through nginx). Vercel itself is verified only after the deploy; the
   runbook says so.
6. **Backend `npm run test:int` was not run.** The brief asks for tests, build, lint and e2e; one integration test
   is a known failure (Cleanup list, Phase 29).

## 6. Verification

Free disk at the start: C: 8.2 GB, D: 342 GB. At the end: C: 23 GB, D: 345 GB. C: gained space during the phase from
something outside this work; nothing was written to C:. Caches, temp files, Docker and screenshots were all on D:.

| Command | Exit | Result |
|---|---|---|
| Backend `npm test -- --cacheDirectory D:/dev-cache/jest` | 0 | 51 suites, **652 passed** |
| Backend `npm run build` | 0 | `nest build` |
| Backend `npm run lint` | 1 (baseline) | **218 errors, 29 warnings** (baseline 219/29; `audit.interceptor.ts` 26 → 25 problems on the same comparison with `main`'s copy) |
| Backend `npx eslint` on every new/touched file except `audit.interceptor.ts` | 0 | clean |
| Backend `npm run test:e2e` | 0 | 11 suites, **75 passed, 2 skipped** (the known events tests); `client-ip.e2e-spec.ts` 6/6 |
| `koalaman/shellcheck:stable -x -S warning` on all 8 scripts | 0 | clean |
| `nginx -t` (rendered templates) in `nginx:1.24-alpine` and `nginx:1.27-alpine` | 0 | syntax ok (1.27 warns that `listen … http2` is deprecated) |
| `server-bootstrap.sh --dry-run --deploy-key …` in `ubuntu:24.04` | 0 | all steps printed (after a fix: `getent` under pipefail) |
| `docker compose -f docker-compose.prod.yml --profile selfhosted-db config -q` | 0 | valid |
| `docker build` (production image) | 0 | 586 MB, user `node` (uid 1000), node v24.22.3, argon2 loads, `generate-keys` works |
| Frontend `pnpm test` | 0 | 104 files, **1356 passed** |
| Frontend `npx tsc --noEmit` | 0 | – |
| Frontend `pnpm lint` | 1 (baseline) | **43 errors, 64 warnings** (unchanged); every touched/new file 0 problems |
| Frontend `pnpm check:jelajah` | 0 | OK (every province 195.6 KB, textures ≤ 1024) |
| Frontend `pnpm build`, supabase mode (default `BACKEND_ORIGIN`, placeholder Supabase values) | 0 | `✓ Compiled successfully`, `ƒ Proxy (Middleware)` |
| Frontend `pnpm build`, local mode (`start-frontend.ps1`) | 0 | `✓ Compiled successfully in 14.9s`, 60/60 static pages |
| axe-core 4.11.1 (wcag2a/2aa/21aa), local-mode build + local backend: `/login` with the hint, `/forgot-password`, `/forgot-password?legacy=1`, `/jelajah` 2d and full × 390x844, 1440x900, 844x390 × light/dark | – | **30 runs, 0 violations, horizontal overflow 0 px**; "incomplete" contrast nodes only over the map (14–22, as in Phase 30) |
| axe run, 2d tier geometry | – | 1440x900: Aceh flag top 290 px, overlay bottom 233 px, not covered. 844x390: 127 vs 113. 390x844: 382 vs 211. Krakatau islet present, `aria-hidden="true"` (12×19 px at 1440) |
| `node tests/e2e-local/auth-local.e2e.mjs --only=4` | 0 | 6 passed (hint → plain page with the new line → reset → sign in) |
| `node tests/e2e-local/auth-local.e2e.mjs` (all) | 1 | **63 passed, 1 failed**: scenario 6 "tab B shows the signed-in user without a reload". Alone, 3 of 3 runs fail. With `main`'s `middleware.ts` restored and rebuilt, it fails the same way (2 of 2). Pre-existing; section 9 |
| `next start` + header echo backend (`VERCEL=1`, `NP_PROXY_SECRET` set) | – | Rewritten request carries `x-np-client-ip: 203.0.113.7` (from `x-real-ip`) and the configured secret; the forged `x-np-client-ip: 6.6.6.6` / `x-np-proxy-secret: forged` replaced; Cookie, Origin, X-Requested-With kept; **no `x-np-*` / `x-middleware-*` header in the browser response**; `/backend-api/x.png` forged header removed; 6 MB multipart body 6,291,668 bytes intact |
| Encoding scan (`git ls-files`) | – | frontend 552 files, backend 392 files: 0 invalid, 0 double-encoded; one BOM (section 9). A staged cp1252 probe file made the test fail, then it was removed |
| Item 7 redaction SQL on a temp table in the dev DB (rolled back) | 0 | 2 rows to fix → 0 left; other keys and non-object rows untouched |

The rehearsal log is in section 8.3.

## 7. Manual checks

1. **Runbook readability.** Open `nusantara-play-be/docs/deploy/RUNBOOK.md`. Parts A (access) to E (operations)
   exist, every deploy-day step has a "Check" and a "Rollback", and C.8 has the Indonesian announcement draft.
   `RINGKASAN-UNTUK-BOS.md` fits on one page in plain Indonesian.
2. **Image.**
   - Run `docker build -t nusantara-api:test .` in `nusantara-play-be`, then
     `docker run --rm nusantara-api:test sh -c 'id; node -v'` → `uid=1000(node)`, `v24.x`.
   - Run `docker run --rm nusantara-api:test generate-keys` → three `JWT_*` lines (throwaway).
3. **Scripts.** `scripts/deploy/deploy.sh --help` (any script) prints its usage. A rehearsal like section 8.3 needs
   Docker and about 30 minutes.
4. **Client IP, frontend.**
   - Build the frontend (any mode) with `BACKEND_ORIGIN=http://localhost:3999`.
   - Start a header echo on port 3999:
     `node -e "require('http').createServer((q,r)=>r.end(JSON.stringify(q.headers,null,1))).listen(3999)"`.
   - Run `VERCEL=1 NP_PROXY_SECRET=<32+ chars> npx next start -p 3001`.
   - `curl -H 'x-real-ip: 203.0.113.7' -H 'x-np-client-ip: 6.6.6.6' http://127.0.0.1:3001/backend-api/x` → the echo
     shows `x-np-client-ip: 203.0.113.7`.
   - `curl -D - ...` → no `x-np-*` header in the response.
5. **Client IP, backend.** `npm run test:e2e -- test/client-ip.e2e-spec.ts` (needs `npm run db:up`) → 6 passed.
6. **Frontend fixes (local mode, `tests/e2e-local` setup).**
   - A wrong password on `/login` → the hint links to `/forgot-password`.
   - That page shows "Punya akun dari sistem lama? Langkah ini juga berlaku untukmu.".
   - `/forgot-password?legacy=1` still shows "Atur kata sandi baru".
   - On `/jelajah`: Tampilan → 2D. At 1440x900 the "★ Desa" flag on Aceh is fully visible below the HUD, and a small
     islet with a cone sits in the Sunda Strait (not clickable, not reachable with Tab). Screenshots are in
     `D:/dev-cache/screens/phase-31/`.
7. **Encoding test.** Save any `.ts` file as Windows-1252 with an "–" and stage it: `pnpm test tests/repo` (or
   `npx jest src/repo-encoding.spec.ts`) fails and names the file. Undo it afterwards.

## 8. Findings

### 8.1 Inventory (Step 0; also `docs/deploy/INVENTORY.md`)

#### 1. Pending deployment items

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
| later | 29 | Switch the frontend login | – | – | `NEXT_PUBLIC_AUTH_MODE=local` | – | L (separate day) | Runbook part C |

Steps: M = migrations (all four in one `migration:run`, before the new code starts), E = server env file, C = the new
code itself, D = data fix, A = admin action, V = Vercel flags, L = login cutover.

#### 2. Migrations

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

Requirements: `uuid_generate_v4()` (extension `uuid-ossp`; already used by older tables, and Supabase has it in
schema `extensions`, which is on the search path there). All four use `IF NOT EXISTS`, so running one twice is a no-op.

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

#### 3. Backend env vars

Source: `src/config/*.ts`, `src/modules/**`. "Req" = the app needs it for that feature in production.

| Name | Req | Example | Secret | Used in |
|---|---|---|---|---|
| `NODE_ENV` | yes | `production` | no | config, cookies (Secure default), logs |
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

#### 4. Vercel (frontend) env vars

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

#### 5. What already existed for deployment (before Phase 31)

| File | State before Phase 31 |
|---|---|
| `Dockerfile` | multi-stage, `node:23-alpine` (not LTS), non-root, `npm ci --omit=dev`, no HEALTHCHECK, no migrations in the image |
| `docker-compose.prod.yml` | one service, `build:`, port `127.0.0.1:3000`, `env_file: .env`, healthcheck `curl /api/health`, log rotation 10m x 3; no resource limits, no read-only fs, no image tag, no database |
| `.dockerignore` | present (excludes .env, tests, docs) |
| `nginx/nginx.conf` | for the old host `api-nusantaraplay.kpoti.id`; TLS by certbot, 50 MB body, 60 s timeouts, `limit_req 10r/s` per `$binary_remote_addr` (= Vercel IPs), `X-XSS-Protection` (obsolete), no gzip |
| `docs/deployment-vps.md` | Indonesian walk-through (Ubuntu 22.04, Docker, nginx, certbot, GitHub Actions); env list out of date (no JWT, SMTP, TRUST_PROXY) |
| pm2 / systemd / scripts | none |
| Health | `GET /api/health` (static `{status, message, timestamp, version}`, no DB check) and `GET /api/auth/health` |
| Backups | none |

### 8.2 Client IP behind Vercel

| Case | Header from the visitor | Secret header | Backend uses | Test |
|---|---|---|---|---|
| Via Vercel middleware, secret on both sides | removed by the middleware | set by the middleware | `x-np-client-ip` (Vercel `x-real-ip`) | frontend unit, backend e2e, rehearsal chain (`203.0.113.77` stored) |
| Direct call to nginx, forged IP | passed through by nginx | none | proxy chain (`req.ip`), header removed | backend unit + e2e, rehearsal (`172.19.0.1` stored, not `203.0.113.88`) |
| Direct call, forged IP + guessed secret | passed through | wrong | proxy chain | unit + e2e, rehearsal |
| Server without secret / secret < 32 chars | – | any | proxy chain (warning at start for a short one) | unit |
| Duplicated headers, IP lists, ports, zones | – | correct | proxy chain | unit |
| Throttling: two visitors behind one Vercel IP | – | correct | separate buckets; a spoofer without the secret stays in one bucket | e2e |
| Outside Vercel (no `VERCEL=1`) | removed | not added | proxy chain | frontend unit |

Next.js forwards headers set in the middleware (`NextResponse.next({ request: { headers } })`) to an external
`next.config.ts` rewrite; checked with `next start` 16.1.6, and no other approach was needed. On Vercel this is the
documented way as well, but it was verified only locally (no Vercel access in this phase).

Why nginx does not strip the headers: nginx cannot tell Vercel from a direct caller, because Vercel's egress addresses
are not a stable published list. Stripping would also remove Vercel's legitimate headers. The secret check already
makes a forged header useless, and the API removes both headers after the check.

### 8.3 Rehearsal log (Step 4, all local, Docker Desktop with data on D:)

Setup: the scripts ran in a Linux runner container (`docker:29-cli` + bash, GNU coreutils, util-linux, gnupg; Docker
socket mounted; repo mounted read-only at `/opt/nusantara/app`). The settings `deploy.env` used `DB_MODE=selfhosted`,
`HEALTH_URL=http://api:3000/api/health` and `HEALTH_TIMEOUT=60`. Env files with throwaway secrets lived in
`D:/dev-cache/tmp/phase-31/rehearsal/` and were deleted afterwards. Logs are in `D:/dev-cache/tmp/phase-31/logs/`.

| # | Command (shortened) | Result |
|---|---|---|
| 1 | `createdb nusantara_play_rehearsal_dev` + `npm run db:setup -- --database=…` | exit 0: daerah (34/416/98/7230/74952/8487), DEMO: 1 user, 7 PROT, 1 event |
| 2 | `npm run migration:revert` × 4 | Each "reverted successfully": after 1 rewards tables gone (16 rows); 2 auth_tokens gone (15); 3 user_credentials gone (14); 4 catatan_kurator gone → **13 rows, newest `EnableRlsOnPublicTables1776051967117`** = baseline. All four `down()` work (Phase 15's had no recorded revert test before) |
| 3 | `compose --profile selfhosted-db up -d --wait db` | `nusantara-db-1 Healthy`, network `nusantara-backend` |
| 4 | `backup.sh --env-file baseline-src.env --label production-baseline` | exit 0: client `postgres:15-alpine` (server 15), 19 tables, 3.3 MB dump + counts + sha256 |
| 5 | `restore.sh` into the compose DB with the target = the API's database, no flag | refused: "the target is the PRODUCTION database …" (exit 1) |
| 6 | same with `--allow-production` and answer "yes" | refused: "not confirmed" (exit 1) |
| 7 | same with "RESTORE PRODUCTION" | first attempt **failed**: `schema "public" already exists` (single transaction, nothing left behind: the next try found 0 tables). Fixed `restore.sh` (`05dbe7c`); then: restore finished, **row counts identical (19 tables)** |
| 8 | `deploy.sh --no-pull --dry-run` | exit 0: every changing command printed; schema state read-only (server 15.20, 26 MB, migrations table present, 9 new objects "no", `supabase_user_id` nullable NO, `uuid_generate_v4()` available, users 1, prot 7) |
| 9 | **`deploy.sh --no-pull`** | exit 0 in **3 min 43 s**: build `nusantara-api:202611300325-05dbe7cc8600`, pre-deploy backup, migrate-check listed **4 pending**, `migration:run` executed the four, container switched, `healthy: {"status":"ok","db":"ok"}`, `DEPLOYED … (previous: none)` |
| 10 | `migrate-check.sh` after the deploy | 0 pending, exit 0 |
| 11 | **`smoke.sh --base http://api:3000 --origin http://localhost:3001 --with-account`** | **16 passed, 0 failed** (health+DB, no-store, JWKS, PROT, stats, daerah, events without private fields, CORS, CSRF 403, generic 401, 401 without token, register 201, login 200, users/me, refresh with cookie + CSRF, logout 204) |
| 12 | Broken release: an image `FROM` the deployed one whose start command exits 1; `deploy.sh --tag rehearsal-broken` | backup ✓, 0 pending, migrate no-op, switch, "simulated startup failure" crash loop → `health check FAILED` → **`ROLLBACK to nusantara-api:202611300325-05dbe7cc8600`** → `healthy` 7 s later → exit 1; `current` still the good tag |
| 13 | `backup.sh --label rehearsal-check` → `restore.sh` into a fresh database `restore_check` | 28 tables, 3.3 MB; checksum ok; **row counts identical (28 tables)** |
| 14 | Same with a throwaway GPG key (`BACKUP_GPG_RECIPIENT`) into `restore_check_gpg` | `.dump.gpg` written (OpenPGP binary), decrypted, **row counts identical (28 tables)** |
| 15 | `restore.sh` into the now non-empty `restore_check` without `--clean` | refused: "the target database is not empty …" |
| 16 | `nginx:1.24-alpine` with the rendered template (`API_UPSTREAM=api:3000`), self-signed certificate | HTTP → 301 https; health through TLS 200; **TLSv1.3**, ALPN **h2**, TLS 1.1 refused by the server (alert 70); `Server: nginx` (no version); HSTS, nosniff, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, CSP each **exactly once**; `Content-Encoding: gzip` on JSON; 6 MB multipart passed (401 from the API, 6,291,668 bytes uploaded); `smoke.sh` through nginx 11/11 |
| 17 | Vercel-sim chain: `next start` (`VERCEL=1`, the server's secret, `NODE_EXTRA_CA_CERTS`) → nginx TLS → API | Register/login through `/backend-api` with `x-real-ip: 203.0.113.77` and a forged `x-np-client-ip: 6.6.6.6` → `refresh_tokens.ip` **203.0.113.77**. Direct to nginx with a forged IP → **172.19.0.1** (the connecting address). With a forged IP + guessed secret → **172.19.0.1** |
| 18 | `docker stats` / `docker inspect` | API 81 MiB / 1.5 GiB, DB 112 MiB / 1.25 GiB; `readonly=true user=node caps_drop=[ALL] init=true restart=unless-stopped ports=127.0.0.1:3000` |
| 19 | Cleanup | `compose down -v`, nginx container removed, rehearsal DB dropped, rehearsal images removed, env files with throwaway secrets deleted |

Also found and fixed during the rehearsal: the dry run could not list pending migrations without a built image (now
`--schema-only`), `die` printed its exit code in the message, and `deploy.env` overrode the environment.

### 8.4 Frontend fixes

| Fix | Result |
|---|---|
| 6.1 Login hint | Link `/forgot-password` (was `?legacy=1`); the plain page shows the new line; `?legacy=1` keeps its own heading and text (e2e scenario 4: 6/6) |
| 6.2 Krakatau 2d | Islet + cone at the GVP position, muted slab, `aria-hidden`, `pointer-events: none`, no role / tabindex / label; button count unchanged |
| 6.3 HUD vs Aceh flag | `reservesFrameTop()`: short viewports (as before) or 2d tier ≥ 768 px wide. Real run at 1440x900: flag top 290 px, overlay bottom 233 px, not covered, same map size |
| 6.4 UTF-8 | Test in both repos; 552 + 392 files clean; a cp1252 probe fails it |

## 9. Out-of-scope observations

1. **Local login e2e scenario 6 fails** ("tab B shows the signed-in user without a reload"). Full run: 63 passed,
   1 failed. Run alone it fails every time, and then it also times out later on `/profile`. With `main`'s
   `middleware.ts` restored and rebuilt it fails the same way, so the Phase 31 middleware is not the cause. Phase 29
   had it green and Phase 30 ran only scenario 4. Added to the Cleanup list; not investigated further.
2. **UTF-8 BOM.** `nusantara-play-be/test/admin-prot.e2e-spec.ts` starts with a byte order mark (valid UTF-8; Cleanup
   list).
3. **Upload memory.** Multer keeps uploads in memory. With the form's 10 × 50 MB per request, two maximum uploads at
   once could exhaust the API container's 1.5 GB (Risks).
4. **`typescript` in the image.** The production image contains `typescript` because `typeorm` depends on `ts-node`
   at runtime (about 20 MB, harmless).
5. **AWS region in `.env.example`.** It says `AWS_REGION=ap-southeast-1`, but the bucket is in `ap-southeast-2`;
   `.env.production.example` has the right one. Not changed, since `.env.example` is for development.
6. **Uploads are public.** The API uploads with `ACL: public-read`. If the bucket owner ever switches Object
   Ownership to "bucket owner enforced", every upload fails (RUNBOOK A.3).
7. **Old docs.** `docs/deployment-vps.md` (old team, Indonesian) is kept with a "superseded" banner and still
   describes GitHub Actions auto-deploy. Not deleted.

## 10. Open questions

1. **Server.** The old server (if access can be obtained) or a new VPS? Which provider, and who pays?
2. **Database.** Is the production database really Supabase project `gaxqjymjpsevhmgbdiwh`? Who can give a
   connection string or read-only access, if only for the schema check?
3. **Email.** Which SMTP provider, and who adds the SPF/DKIM records for nusantaralegacy.org?
4. **Announcement.** Does the boss approve the email draft (RUNBOOK C.8), and when should the login cutover happen?
5. **Previews.** Should login work on Vercel preview deployments permanently (then `NP_PROXY_SECRET` for Preview too
   and a permanent preview origin pattern), or only during the C.4 test?
6. **Upload limits.** Lower the per-request upload total (or stream uploads to S3) before the deploy, given the memory
   risk?
7. **Off-server backups.** Where should backup copies go (another server, an S3 bucket in another account, the
   owner's machine)? And should a GPG key be used (who keeps the private key)?
8. **Contacts.** Who fills in the "who to call" table (RUNBOOK E.6)?

## 11. Ready for next phase?

**Yes.** Nothing blocks a next development phase. Deploying itself is blocked only by access (section 10, questions 1
to 3), and the runbook covers the rest. A later phase could look into local e2e scenario 6 (section 9).
