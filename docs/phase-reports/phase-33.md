# Phase 33: Pre-deploy hardening and cleanup

> DRAFT: written step by step; the final version replaces this file in step 6.

## Step 0: preflight, caller inventory, plan

### Preflight (2026-11-30)

| Check | Result |
|---|---|
| Backend `main` | `66e2f0b` = `origin/main`; `git branch --no-merged main` empty |
| Frontend `main` | `dd8fe4b` (merge of PR #29, Phase 32) = `origin/main`; `git branch --no-merged main` empty |
| Working trees | clean in both repos |
| Branches | `phase-33-hardening-cleanup` created from `main` in both repos |
| Disk | C: 23 GB free, D: 336 GB free |

### Caller inventory for Part A.1 (generic `/api/upload/*`)

Routes in `src/modules/storage/upload.controller.ts`: `POST /api/upload/image`, `/avatar`, `/document`, `/video`,
`DELETE /api/upload/file` (body `{url}`; ANY kurator_daerah or admin_kpoti could delete ANY object by URL, also published
PROT media and other users' files).

| Where | Hits |
|---|---|
| Frontend code (`app/`, `components/`, `lib/`, `hooks/`) | none. The only multipart helpers left call `/prot/:id/*` and `/nfts/upload/image`; every form uses `lib/uploads/` (Phase 32). The `formData` matches in `EditProfileForm`, `EventForm`, marketplace and calendar forms are React state names, not uploads. |
| Frontend tests / e2e scripts | none (`tests/auth/api-client.test.ts` posts to a fake `http://x/upload`, unrelated) |
| Backend code | the controller itself; `app.service.ts` (+ its spec) lists `upload: '/api/upload'` in the `GET /api` endpoint index; `legacy-upload.ts` has limits for the four generic kinds |
| Backend tests | none (`test/legacy-uploads.e2e-spec.ts` covers the PROT/NFT routes only) |
| Scripts (`scripts/`, `scripts/deploy/smoke.sh`), nginx, compose | none |
| Docs | `README.md` (two lists + one curl example), `docs/frontend/storage_module.md` (old frontend guide, whole file is about these routes), CLAUDE.md Phase 14 decision (history, kept) |

**Conclusion:** nothing in the product uses them, so all five routes are removed (controller, its limits in
`legacy-upload.ts`, the index entry, README/docs). `StorageService` keeps every method other modules use.

### Cleanup list: plan per item

| # | Item | Plan |
|---|---|---|
| C1 | `verifikasi-queue.int-spec.ts` cannot build its module (AuditLogRepository) | Fix: provide the `AuditLog` repository in the test module; `test:int` fully green |
| C2 | Flaky email-order e2e (`email-flows.e2e-spec.ts`, Phase 15/29) | Fix the test: wait for both emails, compare as a set (the queue gives no order guarantee); keep the product unchanged |
| C3 | TypeORM query logging in development prints parameters (passwords, tokens, emails) | Fix: log queries without parameters (custom logger) or only errors; unit test that no parameter reaches the log |
| C4 | Unused dependencies (`@nestjs/jwt`, others) | Fix after a full import search (depcheck-style), backend and frontend |
| C5 | Lower-case `d:\` working directory breaks `db:setup` (entities loaded twice) | Fix: build the entity / migration paths from the real path (`realpathSync.native`) so both spellings resolve to one module |
| C6 | BOM in `test/admin-prot.e2e-spec.ts` | Fix: strip it; extend the encoding test to reject a BOM |
| C7 | Dead frontend helpers (`uploadFoto`, `uploadVideo`, `uploadDokumenKurikulum`, `uploadFotoAlat`, `nftsApi.uploadImage`) | Fix: remove after a caller search (tests included) |
| C8 | `/landing-page/1` and `/2` | Remove; add a 308 to `/` only if git history shows they were ever linked |
| C9 | `middleware.ts` → `proxy.ts` (Next 16.1.6: named `proxy` export, always Node.js runtime) | Fix: rename, keep every behaviour (Phase 18 gate, Phase 29 local hint, Phase 31 `/backend-api` headers); all middleware tests, both auth-mode builds, the Phase 31 header check repeated |
| C10 | Jelajah map section 1 px too tall on tall viewports | Fix: same `-1px` height on every viewport (as short viewports and the game pages already do); measure in a browser |
| C11 | nginx `client_max_body_size 512m` | Fix: about 110m in both templates (legacy requests are ≤ 100 MB since Phase 32) |
| C12 | `docs/deployment-vps.md` (old team) | Delete if the RUNBOOK covers everything in it; update the links (CLAUDE.md, INVENTORY, blockchain-next-steps) |
| C13 | PROT media stored as JSON strings in jsonb | Part A.2 |
| C14 | `gasing-match-ai.test.ts` absolute timing assertion | Fix: make it relative (compare against a baseline measured in the same run) |
| C15 | `typescript` in the backend image (typeorm → ts-node) | Not fixed: harmless, and removing it means changing how typeorm is installed (risk, no gain before the deploy) |
