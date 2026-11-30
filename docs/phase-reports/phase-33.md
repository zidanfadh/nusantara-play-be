# Phase 33: Pre-deploy hardening and cleanup

## 1. Summary

Part A is done. The generic `/api/upload/*` routes are removed; nothing in either repo called them, and
`DELETE /api/upload/file` let any kurator delete any S3 object. Closing that showed a second way to delete other
people's files: a kurator could PATCH another record's public URL into an own draft and remove it through the PROT
media index routes. Those routes now delete only the record's own objects.

PROT media are written as real jsonb arrays. Migration `1795500000000-NormalizeProtMediaJsonb` converts the older
string-encoded values without changing what the app reads. It was tested on the dev DB, in an integration test and in
a deploy rehearsal, and it is listed in Pending deployment as item 6b, with the verification SQL and the backup
requirement.

RUNBOOK D.2 step 4 is now a command, `media-make-private`. It is a dry run unless `--apply` is given and is
idempotent. It was tested against MinIO and not run anywhere real.

Part B: every Cleanup-list item and every item named in the brief is fixed, except `typescript` in the backend image,
which stays on the list with its reason. Verification is green everywhere. The phase is complete; open questions are
in section 10.

## 2. Git

| Repo | Branch | Base (`main`) | Diff against base |
|---|---|---|---|
| nusantara-play-be | `phase-33-hardening-cleanup` | `66e2f0b` | 40 files changed, 2184 insertions(+), 1545 deletions(-) (this report included) |
| nusantara-play-fe | `phase-33-hardening-cleanup` | `dd8fe4b` (merge of PR #29, Phase 32) | 20 files changed, 173 insertions(+), 1201 deletions(-) |

Backend commits: `c1d6570` (step 0), `01f09c1` (A.1), `429ba2f` (A.2), `764d453` (A.3), `ca6d2c4` (int-spec wiring),
`6da8c71` (email order), `6094522` and `40aabd8` (query logging; the second corrects the first, see section 5),
`6843af5` (dependencies), `8e69ae6` (drive letter), `d9ca468` (BOM), `62eee55` (nginx), `b1237ed` (old deploy doc),
`6bf6bdc` (CLAUDE.md, RUNBOOK restore note), plus the commit of this report.

Frontend commits: `dd97135` (shared 6b), `7cb55c8` (BOM test), `a91e262` and `da342ed` (shared sections),
`07100fe` (dead helpers), `992dc7e` (landing drafts), `1a9efdf` (proxy), `0366b8b` (map 1 px), `566ce3e` (gasing
timing), `a1b939b` (CLAUDE.md).

Nothing was pushed.

## 3. Changes

Backend

- `src/modules/storage/upload.controller.ts`: deleted (the five generic routes).
- `storage.module.ts`: no controller any more.
- `legacy-upload.ts` (+ spec): the generic kinds `image`, `avatar`, `document` and `video` are gone.
- `app.service.ts` (+ spec): the `/api/upload` entry is removed from the `GET /api` index.
- `README.md`: route lists and a curl example removed.
- `docs/frontend/storage_module.md`: deleted (an old guide to the removed routes).
- `src/modules/prot/prot-media.ts`: `deletableProtObjectKey()`.
- `prot.service.ts`: `deleteStoredFileAfterSave()` deletes only a key the record owns, and only when no other PROT
  references it (`isReferencedByOtherProt()`).
- Specs `prot-media.spec.ts` and `prot.service.spec.ts` updated and extended.
- `test/upload-routes-removed.e2e-spec.ts`: new, 10 tests.
- `src/modules/prot/entities/jsonb-array.transformer.ts`: new; `prot.entity.ts` uses it. Plus a unit spec.
- `src/migrations/1795500000000-NormalizeProtMediaJsonb.ts`: new data migration; it also holds the verification SQL.
- `test/integration/prot-media-jsonb.int-spec.ts`: new, 4 tests.
- `src/modules/prot/private-media-migration.ts` and `scripts/make-media-private.ts`: new D.2 step 4 command.
- `package.json`: the `media:make-private` script; `@nestjs/jwt`, `@nestjs/swagger`, `ts-loader` and `@eslint/eslintrc`
  removed (lockfile updated).
- `docker/entrypoint.sh`: the `media-make-private` command.
- `test/integration/private-media-migration.int-spec.ts`: new, 5 tests, uses MinIO.
- `test/integration/verifikasi-queue.int-spec.ts`: provides the `AuditLog` and `MediaUpload` repositories and
  `ProtMediaVisibilityService`.
- `test/email-flows.e2e-spec.ts`: compares the two emails without an order.
- `src/database/safe-query-logger.ts` (+ spec): logs without parameters or pg `detail`.
- `database.module.ts` and `config/typeorm.config.ts`: use `safeLogging()`.
- `src/scripts/db-local-setup.ts`: `loadEntityClasses()`, so `db:setup` works from a lower-case `d:\`.
- `test/admin-prot.e2e-spec.ts`: BOM removed.
- `src/repo-encoding.spec.ts`: refuses a BOM.
- `nginx/api.conf.template`: `client_max_body_size 110m`.
- `docs/deployment-vps.md`: deleted.
- `docs/blockchain-next-steps.md` and `docs/deploy/INVENTORY.md`: links to the old deploy doc updated.
- `docs/deploy/RUNBOOK.md`:
  - B.4: 6 pending migrations, the backup requirement and the verification SQL.
  - D.2 step 4: the command.
  - Troubleshooting row: the 413 limit.
  - E.3: the restore limitation.
- `docs/deploy/INVENTORY.md`: item row and migration 6.
- `CLAUDE.md`: see section 8.

Frontend

- `lib/api/prot.ts`, `lib/api/nfts.ts`: the unused multipart helpers and their imports are removed.
- `app/landing-page/1`, `app/landing-page/2`: deleted.
- Two tests that listed or excluded the drafts are updated.
- `middleware.ts` → `proxy.ts`: named export `proxy`; the matcher is unchanged.
- Seven test files import `@/proxy`.
- `tests/middleware/proxy-convention.test.ts`: new guard test.
- `components/auth/login-redirect.ts`: comment updated.
- `components/jelajah/JelajahHub.tsx`: the map section is `100dvh - 4rem - 1px` on every viewport.
- `tests/jelajah/landscape-layout.test.tsx`: updated to match.
- `tests/games/gasing-match-ai.test.ts`: the timing assertion is relative.
- `tests/repo/utf8.test.ts`: refuses a BOM.
- `CLAUDE.md`: proxy, the removed helpers and drafts, shared sections.

## 4. Decisions

1. A.1: the brief requires proof that "no remaining route can delete another user's or a published file". That showed
   the PATCH-and-delete hole, so I fixed it.
   - The rule: delete only a key of our bucket under `pending/prot/<id>/` or `prot/`, and only when no other PROT
     references it.
   - Everything else: only the stored value is removed and the object stays.
   - Trade-off: a legacy file whose URL does not match our bucket form now stays in S3 as an orphan instead of being
     deleted.
2. A.2 transformer: `null` is written as `[]`, because production's `dokumen_kurikulum` is `NOT NULL`. The old code
   stored the string `"null"` there.
3. A.2 migration rule: a string value is converted only if its decoded value is not itself a string. This keeps exactly
   what `from()` returns. Unparseable strings are skipped and stay visible to the verification SQL, so the operator is
   asked.
4. A.2: `produk.images` and `nft_catalog.gallery_urls` have the same bug. They are not touched, because the brief scopes
   A.2 to PROT media. They are now a Cleanup item.
5. A.3 matching is strict:
   - our bucket;
   - key exactly `<field's public folder>/<uuid>.<ext>`;
   - the object exists;
   - not referenced by another PROT;
   - not already in `media_uploads`.

   Moved files get `media_uploads` rows (`confirmed`, private), so the Phase 32 publish and REVISI code handles them.
6. Query logging: a custom logger that drops parameters, instead of turning development query logging off. The brief
   allows either. This keeps the logs useful.
7. `/landing-page/1` and `/2`: no redirect. Git history shows no link ever, and they were never public pages.
8. `docs/deployment-vps.md` is deleted. The runbook covers its whole path. The only thing it had beyond that was a
   GitHub Actions / GHCR auto-deploy that was never set up.
9. The proxy's session module keeps its name `@/lib/auth/impl/middleware`. Renaming it would ripple into the local-mode
   alias table and change no behaviour.
10. Gasing timing test: the reference workload is 40 × 200-step physics simulations, measured interleaved with the
    decisions. The bound is ratio < 8, which equals the old headroom (7.5 ms against about 0.85 ms).
11. axe uses the WCAG 2.1 A/AA tags, as in Phase 31. Best-practice findings are reported separately.

## 5. Deviations

1. **Query logging, corrected.** Commit `6094522` put the logger into every data source's options. TypeORM sends every
   call to a custom logger instance, so data sources with `logging: false` (`db:setup`) started printing queries.
   `40aabd8` corrects this: `SafeQueryLogger` extends `AbstractLogger` and gets each data source's own `logging` value.
2. **A frontend commit was amended.** `1a9efdf` amends a commit created moments earlier. A failed `git add` had left it
   with only the bare file rename (old content). It was a local, unpushed commit, and leaving a broken commit in the
   history was worse.
3. **Frontend dependencies: no change.** `@supabase/supabase-js` has no direct import, but it is a required peer of
   `@supabase/ssr`.
4. **Deploy rehearsal, first attempt.** The health check failed because my runner container was not on the backend
   network (`HEALTH_URL=http://api:3000`). The API itself was healthy. I recreated the rehearsal DB from the baseline and
   repeated the deploy correctly (section 6).

## 6. Verification

Disk: C: had 23 GB free at the start and 17 GB at the end. The drop is the Claude desktop app's own VM image
(`AppData\Local\Claude-Data\...\rootfs.vhdx`, 7.4 GB, written today), not output of this phase; all phase caches,
builds, profiles and Docker data are on D:. D: had 336 GB free and 337 GB at the end.

| Check | Result |
|---|---|
| Backend `npm test` | 58 suites, **700 passed** |
| Backend `npm run test:int` | **10 suites, 59 passed, 0 failed** (was 4 failed since Phase 26) |
| Backend `npm run test:e2e` | 15 suites, **107 passed, 2 skipped** (the documented events skips); run twice, green both times |
| New e2e without the A.1 fix | 3 of 10 fail (the injection tests), as expected; with the fix 10/10 |
| Backend `npm run build` | exit 0 |
| Backend lint | 218 errors, 29 warnings = Phase 32 baseline; per file vs `main`: no touched file gained a problem, every new file 0 |
| Frontend `pnpm test` | **107 files, 1374 passed** |
| Frontend `tsc --noEmit` | exit 0 |
| Frontend `pnpm lint` | 32 errors, 61 warnings = Phase 32 baseline; touched files 0 → 0 |
| `pnpm check:jelajah` | OK |
| Builds: supabase/local × legacy/presigned | 4 × exit 0; each shows "ƒ Proxy (Middleware)", no deprecation warning, no `/landing-page` route; Supabase code in client chunks only in supabase mode |
| Phase 31 `/backend-api` header check (echo backend, `next start`), both auth modes | forged `x-np-*` removed; with `VERCEL=1` + secret, `x-np-client-ip` = `x-real-ip`; none in the response |
| Proxy redirects, local mode | `/jelajah` → `/login?redirectTo=%2Fjelajah&reason=jelajah`; with the hint cookie 200; `/login` with the hint → `redirectTo` |
| Local login e2e (`auth-local.e2e.mjs`) | **64 passed, 0 failed**; 80 screenshots in `D:/dev-cache/screens/phase-33/auth` |
| Local upload e2e, legacy | **28 passed, 0 failed** |
| Local upload e2e, presigned | **37 passed, 0 failed** |
| Dev DB after the e2e runs | 0 string-typed media values; new writes are arrays |
| axe-core (WCAG 2.1 A/AA), local build | **0 violations in 44 runs**: `/jelajah` (hint cookie), `/`, `/prot`, `/prot/[id]`, `/main`, the three games, `/login`, `/signup`, `/forgot-password` × 390x844 and 1440x900 × light and dark |
| Map section (Chrome, 7 viewports) | ends exactly at the viewport bottom (was 1 px below on tall ones) |
| Gasing timing test | ratio about 1.1, 3 runs plain and 3 under 8 busy CPU threads, all pass |
| `db:setup` from `d:\` | was "this.subQuery is not a function"; now passes on the dev DB and on a fresh scratch DB; also from `D:\` |
| Migration CLI log | queries shown, 0 `PARAMETERS`; `db:setup` 0 query lines |

A.2 on the dev DB: 6 seeded rows of both shapes plus the existing rows, 17 in total.

| Step | String values (foto / video / dok / peralatan / fotoAlat) | Row by row against the decoded snapshot |
|---|---|---|
| before (`db:setup` recorded the migration as applied) | 5 / 3 / 3 / 3 / 1 | – |
| 1. `migration:revert` (no-op `down()`) | unchanged | – |
| 2. `migration:run` | 1 / 0 / 0 / 0 / 0 (the deliberately malformed seed row) | 17 rows compared; only difference: `peralatan` of the fotoAlat row, as intended |
| 3. `migration:revert` | unchanged | – |
| 4. `migration:run` | unchanged (idempotent) | same |

Seed rows and helpers were removed afterwards. One pre-existing dev row the app had saved earlier was string-shaped
and was converted.

Deploy rehearsal (Phase 31 setup: Linux runner container, self-hosted compose DB, all local):

| # | Step | Result |
|---|---|---|
| 1 | Baseline DB: `db:setup`, then `migration:revert` × 6 | 13 migrations, newest `EnableRlsOnPublicTables1776051967117`; all 6 `down()` work |
| 2 | String-shaped media seeded into 4 DEMO records; decoded snapshot saved | 4 rows with string values |
| 3 | `backup.sh`, `restore.sh` into the compose DB (typed confirmation) | row counts identical (19 tables) |
| 4 | `deploy.sh --no-pull --dry-run` | exit 0 |
| 5 | `deploy.sh` (on the backend network, image built in the first attempt) | pre-deploy backup; **6 pending** listed in order; all executed; healthy; `DEPLOYED`; exit 0 in 56 s |
| 6 | `migrate-check.sh` afterwards | 0 pending, exit 0 |
| 7 | `smoke.sh --with-account` | **16 passed, 0 failed** |
| 8 | Verification SQL (RUNBOOK B.4) | **0** |
| 9 | Decoded media, all 7 records, before vs after | **identical** |
| 10 | `POST /api/upload/image`, `DELETE /api/upload/file` | 404, 404 |
| 11 | `media-make-private` via the image entrypoint | dry run, exit 0 (all DEMO records are published) |
| 12 | nginx 1.24 with the rendered template and a self-signed certificate | `nginx -t` ok; health through TLS 200; 105,000,000-byte body reaches the API (401); 120,000,000 bytes → **413** |
| 13 | Cleanup | nginx container, rehearsal compose project and volumes, rehearsal DB and image removed; env files with throwaway secrets deleted; logs (no secrets) in `D:/dev-cache/tmp/phase-33/rehearsal/` |

The first attempt also found the `restore.sh --clean` limitation (section 8).

## 7. Manual checks

1. **Removed routes.** Backend: `npm run start:dev`, then `curl -X POST http://localhost:3000/api/upload/image`. You
   should get 404.
2. **Index deletes.** Run `npm run test:e2e -- test/upload-routes-removed.e2e-spec.ts` (needs `db:up` and
   `storage:up`). You should see 10 passed.
3. **jsonb shape.** After any PROT edit locally, run
   `SELECT jsonb_typeof("fotoKegiatan") FROM prot ORDER BY updated_at DESC LIMIT 1`. It should return `array`.
4. **The D.2 step 4 command.** Run `npm run media:make-private`. It prints a DRY RUN listing and changes nothing.
5. **Proxy.** Frontend `pnpm build`. The route list shows "ƒ Proxy (Middleware)" and no deprecation warning. Logged
   out, `/jelajah` redirects to `/login?redirectTo=%2Fjelajah&reason=jelajah`.
6. **Map.** Open `/jelajah` at 1280x900. The map ends exactly at the window's bottom edge, with no 1 px scroll.
7. **Lower-case drive.** In cmd: `cd /d d:\Project\Nusantara Legacy\nusantara-play-be && npm run db:setup`. It ends
   with `[db:setup] Done.`

## 8. Findings

Cleanup list outcome (the list as it stood after Phase 32, plus the brief's items):

| # | Item | Outcome | Commit |
|---|---|---|---|
| C1 | `verifikasi-queue.int-spec.ts` module wiring | **Fixed**; `test:int` fully green | `ca6d2c4` (be) |
| C2 | Flaky email-order e2e | **Fixed** (order-independent; 5 single runs and 2 full runs green) | `6da8c71` (be) |
| C3 | Query logging with personal data | **Fixed** (`SafeQueryLogger`) | `6094522`, `40aabd8` (be) |
| C4 | Unused dependencies | **Fixed**: backend −4 packages; frontend has none (peer of `@supabase/ssr` kept) | `6843af5` (be) |
| C5 | Lower-case `d:\` for `db:setup` | **Fixed** | `8e69ae6` (be) |
| C6 | BOM in `admin-prot.e2e-spec.ts` | **Fixed**; both encoding tests now refuse a BOM | `d9ca468` (be), `7cb55c8` (fe) |
| C7 | Dead frontend upload helpers | **Removed** | `07100fe` (fe) |
| C8 | `/landing-page/1` and `/2` | **Removed**, no redirect (never linked or public) | `992dc7e` (fe) |
| C9 | `middleware.ts` → `proxy.ts` | **Done**, all behaviour kept, Phase 31 header check repeated | `1a9efdf` (fe) |
| C10 | Map 1 px overflow on tall viewports | **Fixed**, measured on 7 viewports | `0366b8b` (fe) |
| C11 | nginx `client_max_body_size` | **110m**, 413 measured above it | `62eee55` (be) |
| C12 | Old `docs/deployment-vps.md` | **Deleted**, links updated | `b1237ed` (be) |
| C13 | PROT media as JSON strings (Phase 32) | **Fixed** by Part A.2 | `429ba2f` (be) |
| C14 | `gasing-match-ai` timing test | **Fixed** (relative) | `566ce3e` (fe) |
| C15 | `typescript` in the backend image | **Not fixed**, kept on the list: harmless, and changing how typeorm is installed carries risk before the deploy | – |

New Cleanup items from this phase (details in CLAUDE.md):
- `produk.images` and `nft_catalog.gallery_urls` have the same string-in-jsonb shape.
- `restore.sh --clean` over a database with newer dependent tables (below).
- IAM still grants `documents/*` and `videos/*`.
- A BOM in `002_replace_daerah_data.sql`.
- axe best-practice findings (heading order, a nested `<main>` on `/prot/[id]`, no `<h1>` on `/login` and `/signup`).
- The proxy's session module name.

Caller inventory for A.1 (step 0): no caller in either repo's code, tests, scripts, nginx or compose. Only docs (README,
`docs/frontend/storage_module.md`) and the `GET /api` index listed them.

Notable results:
- **A.1 hole closed.** Before the fix, PATCHing another record's public URL into your own draft and removing it
  deleted that record's file. The e2e proves this for a published record's file, another user's draft file, and a
  forged-host URL.
- **Restore limitation (rehearsal).** Restoring a pre-deploy backup with `restore.sh --clean` over the migrated database
  fails: it cannot drop `users`' primary key, because the new `media_uploads` table has a foreign key to it. Nothing
  changes (one transaction, exit 3), but RUNBOOK E.3's "real restore" path does not work for the most likely rollback.
  The runbook now says to restore into an empty database instead (section 10, question 2).
- **Proxy runtime.** Next 16's proxy always runs on the Node.js runtime. On Vercel every `/backend-api` call now passes
  a Node function where the Edge middleware used to run. This is recorded in Risks (section 10, question 1).

CLAUDE.md, both repos:
- Backend-specific: commands, entrypoint, storage module, the PROT media convention, Uploads (Phase 32) with the new
  bullet, Local machine.
- Frontend-specific: Architecture and Auth (proxy), Key conventions (fetch list), gate sections.
- Shared, identical in both files (checked with `diff`): Current direction (cookie note), Deployment (client IP),
  Pending deployment (6b, 7, 15), Risks (proxy runtime, D.2 step 4), Cleanup list, Lint baseline, Decisions log,
  Local machine (drive letter).

## 9. Out-of-scope observations

1. `/` at 1440 px never reaches the browser's `load` event locally. The DEMO record "DEMO PROT Sumsel 1" points its
   photo at `localhost:3101`, which nothing serves in this setup. axe ran on `domcontentloaded`; local-only, not changed.
2. RUNBOOK B.4 said "4 pending migrations" since Phase 32 added 6a. Corrected to 6 while adding 6b.
3. In the rehearsal, `restore.sh` asks two questions with `--allow-production` (the typed confirmation and `[y/N]`).
   With piped input, a missing second answer makes it exit 1 without a message (`set -e` on `read`).

## 10. Open questions

1. **Vercel and the Node-runtime proxy.** On the first Vercel preview, please run RUNBOOK D.2 step 3 (a 20 MB and a
   60 MB POST through `/backend-api`). If Vercel applies a Function body limit to requests that pass the proxy, legacy
   uploads above that size fail there. The options are then to keep presigned mode on, or to exclude `/backend-api`
   from the proxy matcher (which loses the Phase 31 client-IP header). Which do you prefer if it happens?
2. **The way back from migration 6b (and the whole deploy).** RUNBOOK E.3's `--clean` restore cannot restore the
   pre-deploy backup over the migrated database. Should a later phase add a scripted "restore into a new database and
   switch `DATABASE_*`" path, or a `restore.sh` mode that empties the `public` schema first (after its own backup)?
3. Should `produk.images` and `nft_catalog.gallery_urls` get the same fix and data migration as the PROT media?
4. Should the IAM policy drop `documents/*` and `videos/*` on deploy day? No code writes there any more, but old files
   may exist there.

## 11. Ready for next phase?

Yes, once both phase branches are merged into `main`. Nothing blocks it. Question 1 matters before the frontend
release that contains `proxy.ts` reaches Production with legacy uploads larger than a few MB.
