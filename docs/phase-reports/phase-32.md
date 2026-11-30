# Phase 32: Direct-to-storage uploads (presigned), private until published, lower legacy limits, local e2e scenario 6

## 1. Summary

**The phase is complete. Nothing was deployed, nothing was pushed, and no production system was contacted.** All S3
work ran against a local MinIO.

- **Direct uploads:** browsers can now send PROT files and NFT images straight to S3 with a 10-minute presigned POST
  that the API issues for one exact key.
  - The policy fixes the content type and the size range. The API never sees the bytes.
  - `POST /api/uploads/confirm` checks size, type and the file signature (the first 16 bytes) before it attaches the file.
- **Private until published:** new files stay private until the record is published (ARSIP_NASIONAL).
  - Owners and reviewers see them through presigned GET URLs that expire within 15 minutes. Anonymous and `publik`
    viewers never get them.
  - Publishing copies them to the existing public layout, so every public reader is unchanged.
  - The Phase 25 REVISI route makes them private again. Both moves are safe to retry, and partial failures are tested.
- **Switches:** `UPLOAD_MODE` (backend) and `NEXT_PUBLIC_UPLOAD_MODE` (frontend) control the new path; both default to
  `legacy`.
- **Legacy mode keeps working** with bounded memory:
  - files are spooled to a disk volume;
  - at most 2 videos or 100 MB per request;
  - the frontend now sends one file per request.
- **Memory measurement (A/B, same session):** four concurrent maximum requests use +68 MB instead of +513 MB. This also
  turned up an AWS SDK default that buffered every streamed upload in memory; that default is now off.
- **One upload helper** now serves every form: per-file progress, cancel, retry and Indonesian error messages.
- **Local login e2e scenario 6:** the app was right; the failure was a race in the test helper, now fixed. The full run
  is 64/0.
- **Verification:**
  - both test suites, builds of all four mode combinations, and lint with no new problems;
  - a browser run against MinIO in both upload modes: presigned 37/0, legacy 28/0, with screenshots.

## 2. Git

| | Backend `nusantara-play-be` | Frontend `nusantara-play-fe` |
|---|---|---|
| Branch | `phase-32-direct-uploads` | `phase-32-direct-uploads` |
| Base (`main` = `origin/main`) | `099793f` | `f803354` (merge of PR #28) |
| Preflight | Phase 31 merged; no unmerged branch | Phase 31 merged (PR #28; the local `main` was only stale, fast-forwarded); no unmerged branch |
| Pushed | no | no |
| Diff against base | 58 files changed, 4525 insertions(+), 132 deletions(-) (before this report's commit) | 23 files changed, 1820 insertions(+), 169 deletions(-) |

Backend commits:

| Commit | Step |
|---|---|
| `b3bedfe` | 0: preflight and upload inventory |
| `0933c8d` | 1: MinIO dev profile, S3 endpoint / path-style option, tests |
| `142de6c` | 2: presign / confirm / view URLs, `media_uploads`, cleanup, tests |
| `7b12baf` | 3: publish / REVISI moves, bucket policy, CORS and IAM JSON, tests |
| `ed80f0c` | 4: legacy uploads on disk, lower limits, SDK checksum setting, tests |
| `0ff8200` | 7: two lint errors in new files fixed (back to the baseline) |
| `d8d52b7` | 8: RUNBOOK D.2, INVENTORY, env templates |
| `bbec3b5` | 8: CLAUDE.md |
| (this report) | 8: the last commit on the branch |

Frontend commits:

| Commit | Step |
|---|---|
| `a64ac37` | 5: upload helper, panel, all four forms, tests |
| `c1cb7a3` | 6: scenario 6 fix |
| `e55acd1` | 7: browser upload run, `-UploadMode` for the start scripts, KB sizes |
| `bfafc4a` | 8: CLAUDE.md |

## 3. Changes

Backend:

| File | Why |
|---|---|
| `docker-compose.dev.yml`, `docker/minio-init.sh`, `package.json` (`storage:up` / `storage:down`) | Local MinIO under the `storage` profile; buckets private except `prot/` and `images/` |
| `src/config/aws.config.ts`, `src/modules/storage/s3-location.ts` | `S3_ENDPOINT` / `S3_FORCE_PATH_STYLE`; public URL ⇄ key; object-key detection; checksum setting |
| `src/config/uploads.config.ts`, `src/config/config.module.ts` | `UPLOAD_MODE` and limits (pure parser) |
| `src/modules/storage/storage.service.ts` | Endpoint option; presigned POST / GET, HEAD, ranged read, copy, delete by key; disk-file streaming |
| `src/modules/storage/upload-rules.ts`, `file-signature.ts` | Per-field types and sizes; key layout; signature check |
| `src/modules/storage/legacy-upload.ts`, `upload.controller.ts`, `src/modules/nfts/nfts.controller.ts` | Multer disk storage, per-request limits, spool cleanup, applied to every multipart route |
| `src/modules/storage/entities/media-upload.entity.ts`, `src/migrations/1795400000000-CreateMediaUploads.ts` | The `media_uploads` table (additive) |
| `src/modules/uploads/*` (module, controller, service, DTOs, error filter, cleanup scheduler) | Presign / confirm, pending cap, replay protection, 24 h cleanup |
| `src/modules/prot/prot-media.ts`, `prot-media.service.ts` | Media mapping, viewer resolution, PATCH normalization |
| `src/modules/prot/prot-media-visibility.service.ts` | Publish / REVISI moves (prepare / apply / finish / abort / sweep) |
| `src/modules/prot/prot.controller.ts`, `verifikasi.controller.ts` | Every PROT response through `forViewer()` |
| `src/modules/prot/prot.service.ts` | Exported edit rule; create / PATCH normalization; publish in a row-locked transaction with the move |
| `src/modules/prot/prot-admin.service.ts` | REVISI move and sweep; removal by key or view URL |
| `src/modules/prot/prot.module.ts`, `src/app.module.ts` | Wiring |
| `src/modules/prot/prot.service.spec.ts`, `prot-admin.service.spec.ts` | Mocks for the new collaborators |
| `src/modules/**/__tests__/*` (5 new spec files) | Unit tests |
| `test/test-env.ts`, `test/minio.ts`, `test/uploads-helpers.ts` | Tests use the local MinIO test bucket, presigned mode |
| `test/integration/storage-minio.int-spec.ts`, `test/uploads.e2e-spec.ts`, `test/uploads-publish.e2e-spec.ts`, `test/legacy-uploads.e2e-spec.ts` | Integration and e2e against MinIO |
| `Dockerfile`, `docker-compose.prod.yml` | Spool directory and a disk volume (`nusantara-api-upload-spool`) |
| `.env.example`, `.env.local.example`, `.env.production.example` | S3 endpoint (local only), `UPLOAD_*` |
| `docs/deploy/s3-bucket-policy.json`, `s3-cors.json`, `iam-policy-s3.json` | Bucket policy, CORS, least-privilege IAM |
| `docs/deploy/RUNBOOK.md`, `INVENTORY.md` | D.2 Uploads; inventory rows |
| `package-lock.json` | `@aws-sdk/s3-presigned-post` 3.978.0 (same line as `client-s3`) |
| `CLAUDE.md`, this report | Documentation |

Frontend:

| File | Why |
|---|---|
| `lib/uploads/*` (mode, errors, transport, upload, queue, use-upload-queue, prot-jobs, default-deps) | The one upload helper |
| `components/uploads/UploadPanel.tsx` | Progress, cancel, retry, reasons |
| `app/prot/create/page.tsx`, `app/prot/[id]/edit/page.tsx` | Save, then upload through the queue; the panel replaces the form |
| `app/(protected)/admin/nfts/create/page.tsx`, `[id]/edit/page.tsx` | Images through the queue; save after all arrived |
| `next.config.ts`, `.env.example` | `NEXT_PUBLIC_UPLOAD_MODE` (always defined) |
| `tests/uploads/upload-flow.test.ts`, `upload-queue.test.tsx` | Unit and component tests, plus the one-helper guard |
| `tests/e2e-local/auth-local.e2e.mjs` | Scenario 6 fix |
| `tests/e2e-local/uploads-local.e2e.mjs`, `start-backend.ps1`, `start-frontend.ps1`, `README.md` | Browser upload run; `-UploadMode` |
| `CLAUDE.md` | Documentation (shared sections identical to the backend) |

## 4. Decisions

- **Public read through a bucket policy** on `prot/*` and `images/*`, not object ACLs.
  - The new flow needs no `s3:PutObjectAcl`.
  - Moving an object out of `prot/` makes it private by itself, and the same setup can be mirrored in MinIO.
  - Legacy mode keeps its `public-read` ACL, so a rollback works with today's bucket.
  - Block Public Access settings follow from this (RUNBOOK table, section 8.5).
- **Stored values:** private media are bare keys; published media are full public URLs in the existing
  `prot/<folder>/<uuid>.<ext>` layout.
  - So the public pages, `ProtPhoto`, `remotePatterns`, the 31-day cache and the denylist stay unchanged, and no
    migration of the jsonb columns is needed.
  - The "object key and kind" are recorded in the new `media_uploads` table. The kind is the field plus the content type.
- **`media_uploads` table:** one row per upload. It serves replay protection, the pending cap, the 24 h cleanup, and
  the question "which public files may REVISI move" (only those with a row; legacy URLs are never moved).
- **Resolution at the API boundary:** every PROT controller response, the review queue and the publish answer go
  through `ProtMediaService.forViewer()`.
  - Defence in depth: only keys with the record's own prefix are ever presigned, and create / PATCH drop keys the
    record does not already hold.
- **Move order:** copy, then the transaction, then delete. Each failure undoes its own copies. A repeated REVISI call
  sweeps public copies that a failed delete left behind (public keys are deterministic).
- **One file per request in both modes.** This gives per-file progress, errors and retry, and keeps legacy requests
  small. The record is saved first and the form is replaced by the panel, so a second save cannot duplicate it.
- **NFT images** go through `pending/nft/<uploadId>/` and are copied to `images/nfts/` after the checks. The catalog is
  public and has no review step; nothing is public before the signature check.
- **Limits and rates:**
  - per-request totals by file count per route, plus a `Content-Length` pre-check: 10 photos / 2 videos / 5 PDFs;
  - 60 presigns per minute per user (a form save may need about 30);
  - at most 30 open uploads per user.
- **Cleanup schedule:** a second `@Cron` with the same 03:15 schedule in the uploads module, instead of injecting
  uploads into `AuthCleanupScheduler`. That avoids an auth-core → uploads dependency; it is the same daily job time.
- **Local S3 image:** `bitnamilegacy/minio:2025.4.22`, pinned by digest. The official `minio/minio` images are no
  longer published (Docker Hub: access denied; quay.io: 401). Dev only.
- **SDK checksums:** the S3 client uses `requestChecksumCalculation: 'WHEN_REQUIRED'` after the measurement in 8.3. SigV4
  still signs every request.

## 5. Deviations

- **The daily cleanup is a separate scheduler** on the same schedule, not a change to `AuthCleanupScheduler` (see 4).
- **Generic `/api/upload/image|avatar|document|video` routes:** they are not used by the frontend and got no presigned
  variant. They got the legacy limits and disk spooling.
- **Existing public files were not migrated** (as asked). The optional later migration is in RUNBOOK D.2 step 4.
- **Legacy mode keeps new files public at once**, as before. "Private until approved" applies to presigned mode only;
  the prompt puts both behind the switch.
- **MinIO image:** the Bitnami build instead of the official image, because the official one is unavailable (see 4).
- **The multer file-count limit answers 400 "Too many files"**, not 413. That is how Nest maps multer's
  `LIMIT_FILE_COUNT`; the tests assert that answer.
- **`verifikasi-queue.int-spec.ts` still fails** (the known AuditLogRepository wiring, cleanup list since Phase 29). It
  was not fixed, per the "do not fix in passing" rule.

## 6. Verification

Disk before: C: 23 GB, D: 345 GB free. After: C: 23 GB, D: 336 GB free.
| Command | Result |
|---|---|
| Backend `npm test` (jest, cache on D:) | exit 0: 56 suites, 678 passed |
| Backend `npm run test:int` | 7 of 8 suites passed, 46 passed / 4 failed: all 4 in `verifikasi-queue.int-spec.ts`, which fails to build its module ("Nest can't resolve dependencies of the VerifikasiService (… ?). … argument "AuditLogRepository" at index [5]"). Known since Phase 29 (cleanup list). `storage-minio.int-spec.ts` 2/2 passed |
| Backend `npm run test:e2e` | exit 0: 14 suites, 97 passed, 2 skipped (the two known events skips); includes uploads 10/10, publish 5/5, legacy 7/7 |
| Backend `npm run build` | exit 0 |
| Backend `npm run lint` | 218 errors, 29 warnings = the Phase 31 baseline. A per-file diff against `099793f` first showed +2 errors in two new files; fixed in `0ff8200` |
| Migration `1795400000000` on the dev DB | after `db:setup`: revert (`media_uploads` gone), run (table + 5 indexes incl. PK), revert, run: all succeeded. `pg_dump -s -t media_uploads` of the migrated (dev) and the synchronized (test) DB are identical except pg_dump's random `\restrict` token |
| `docker compose -f docker-compose.prod.yml config -q` (dummy env file) | valid |
| Frontend `pnpm test` (vitest) | exit 0: 106 files, 1372 passed (16 new in `tests/uploads/`) |
| Frontend `tsc --noEmit` | exit 0 |
| Frontend lint (whole repo, JSON, per file vs `f803354`) | 32 errors, 61 warnings (baseline 43 / 64). Changed files only improved: PROT create 5e/3w → 0/0, PROT edit 4e/2w → 0e/2w, NFT create 1e → 0, NFT edit 1e/3w → 0e/3w; new files clean |
| Frontend `next build` × 4 | supabase/legacy 54 s, supabase/presigned 48 s, local/legacy 48 s, local/presigned 46 s: all exit 0 |
| Browser upload run, presigned (`uploads-local.e2e.mjs --mode=presigned`, backend + frontend in presigned mode, MinIO) | 37 passed, 0 failed (final runs: 37/0 four times). One earlier run right after a restart failed at `submit-kurasi`; cause: the script's API tokens had expired (start-backend issues 20 s tokens, and a cold `next start` made scenario 1 longer). The script now logs in again after a 401 |
| Browser upload run, legacy | 28 passed, 0 failed (final script, twice) |
| Local login e2e, scenario 6 alone, before the fix | 4/5 runs green, 1/5 failed; instrumented failing run in 8.6 |
| Scenario 6 alone, after the fix | 10/10 green |
| Full local login e2e (`auth-local.e2e.mjs`, with screenshots) | 64 passed, 0 failed in 297 s (80 screenshots in `D:/dev-cache/screens/phase-32/auth-local/`) |
| Memory A/B | section 8.3 |

Screenshots of the upload UI: `D:/dev-cache/screens/phase-32/`:
- `upload-progress-{390,1440}-{presigned,legacy}.png`
- `upload-error-{390,1440}-{presigned,legacy}.png`
- `upload-retry-390-{presigned,legacy}.png`
- `published-detail-1440-{presigned,legacy}.png`

All under 390x844 and 1440x900; the KB size display was fixed and every screenshot retaken after it.

## 7. Manual checks

1. **Local S3:** in `nusantara-play-be`, `npm run db:up`, `npm run storage:up`. Open http://localhost:9001 and log in
   with `localminio` / `localminio-dev-only` (local-only). Bucket `nusantara-play-dev` should exist.
2. **Presigned mode:**
   1. In `nusantara-play-fe`, run `start-backend.ps1 -UploadMode presigned` and `start-frontend.ps1 -UploadMode presigned`
      (both in `tests/e2e-local`).
   2. Register, then set the role to `kurator_daerah` in the dev DB.
   3. Open http://localhost:3001/prot/create, fill the name and the region, add a photo, a video and a PDF, then Simpan.
   4. Expected: the panel shows one row per file with a progress bar, then the detail page opens and the photo shows.
   5. In the MinIO console, the files are under `pending/prot/<id>/`. Opening
      `http://127.0.0.1:9000/nusantara-play-dev/pending/prot/<id>/<file>` in a private window gives AccessDenied.
3. **Errors:** add a text file renamed to `.png` and save.
   - Expected: "Isi file tidak sesuai dengan jenisnya …" for that row.
   - "Coba lagi" retries; "Lihat data tanpa file yang gagal" opens the record.
4. **Publish and back:** or run `node tests/e2e-local/uploads-local.e2e.mjs --mode=presigned`, which does all of this.
   - Submit, approve as a pakar, publish as admin. The detail page now shows public URLs and the `pending/` copies are gone.
   - POST `/api/admin/prot/<id>/revisi` as admin. The files move back to `pending/` and the old URLs answer 404.
5. **Legacy:** the same with `-UploadMode legacy` on both scripts.
   - Files land under `prot/` and are public at once (as before).
   - Selecting 3 videos still uploads them, one request each.

## 8. Findings

### 8.1 Step 0 inventory (before any change)

Preflight: both repos had every phase branch merged into `origin/main` (frontend `phase-31-deploy-prep` = PR #28, local
`main` was only stale); branches `phase-32-direct-uploads` from backend `099793f`, frontend `f803354`. C: 23 GB free,
D: 345 GB free.

**Upload paths (backend, all multer memory storage, `StorageService.uploadFile()`, `ACL: public-read`, MIME allow-list
jpeg/jpg/png/webp/pdf/mp4/quicktime, 100 MB per file, no per-request total):**

| Route | Roles | Multer field / count | Key layout | Frontend caller |
|---|---|---|---|---|
| `POST /api/prot/:id/foto-kegiatan` | kurator_daerah, admin_kpoti (owner or admin, DRAFT/REVISI) | `files` × 10 | `prot/foto-kegiatan/<uuid>.<ext>` | `app/prot/create`, `app/prot/[id]/edit` via `protApi.uploadFoto` |
| `POST /api/prot/:id/video-kegiatan` | same | `files` × 10 | `prot/video-kegiatan/<uuid>.<ext>` | same, `uploadVideo` |
| `POST /api/prot/:id/dokumen-kurikulum` | same | `files` × 10 | `prot/dokumen-kurikulum/<uuid>.<ext>` | same, `uploadDokumenKurikulum` |
| `POST /api/prot/:id/peralatan/:i/foto-alat` | same | `files` × 10 | `prot/peralatan/<uuid>.<ext>` | same, `uploadFotoAlat` |
| `POST /api/nfts/upload/image` | admin_kpoti (audited) | `file` × 1 | `images/nfts/<uuid>.<ext>` | `app/(protected)/admin/nfts/create` and `[id]/edit` via `nftsApi.uploadImage` (cover + gallery) |
| `POST /api/upload/image` | any logged-in user | `file` × 1 | `images/<uuid>.<ext>` | none |
| `POST /api/upload/avatar` | any logged-in user | `file` × 1 | `images/avatars/<uuid>.<ext>` | none (avatar_url is a typed https URL, Phase 06 P4) |
| `POST /api/upload/document` | kurator_daerah, pakar, admin_kpoti | `file` × 1 | `documents/<uuid>.<ext>` | none |
| `POST /api/upload/video` | kurator_daerah, admin_kpoti | `file` × 1 | `videos/<uuid>.<ext>` | none |
| `DELETE /api/upload/file {url}` | kurator_daerah, admin_kpoti | – | any key (no ownership check) | none |

Events (`banner_url`) and marketplace products (`images`) store typed URLs; there is no upload for them. Avatars have no
upload in the frontend.

**Stored format:** the full public URL `https://<AWS_S3_BUCKET>.s3.<AWS_REGION>.amazonaws.com/<key>` (built in
`uploadFile()`; production `nusantara-play-storage`, `ap-southeast-2`; the config default region `ap-southeast-1` is
never used in production). PROT keeps the URLs in jsonb string arrays `fotoKegiatan`, `videoKegiatan`,
`dokumenKurikulum`, `peralatan[i].fotoAlat`; NFT in `image_url` / gallery. The DEMO seed uses
`http://localhost:3001/jelajah/demo/foto-contoh.svg`.

**Readers of those URLs:**
- Frontend renderers: `ProtPhoto` (next/image, optimizes only `https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/**`
  without a query string; anything else unoptimized), `/prot/[id]` (gallery, `<video>`, documents, equipment),
  `ProtCard`, landing featured cards, `lib/jelajah/data.ts`, `lib/jelajah/engine/scene-prot.ts`, the bumper strip,
  `lib/prot/review-media.ts` (review page), `ProtForm` (edit previews; the edit page deletes by index after comparing
  URLs of the same load).
- `next.config.ts` `images.remotePatterns`: one entry, the bucket host + `/prot/**`, `search: ''`.
- Hidden-media denylist `lib/prot/hidden-media.ts`: 13 exact public URLs (compared without query string) + 1 field rule.
- Admin media removal (Phase 25, `prot-admin.service.ts`): removes the exact stored string; deletes the S3 object only
  when `isOwnProtUpload(url)` (https, host ending `.amazonaws.com`, path `/prot/`) and nothing else references it.
- `StorageService.deleteFile()` extracts the key by splitting on `.amazonaws.com/`.

**Memory and limits:** nginx `client_max_body_size 512m` (Phase 31), API container 1536 MB, read-only filesystem with a
64 MB tmpfs `/tmp` (RAM-backed). Frontend form: 10 files per save per field, photos 10 MB, videos 50 MB, PDF 20 MB.
The Vercel rewrite body limit is undocumented for external rewrites (CLAUDE.md Risks).

**Publish / unpublish:** `PROTService.publishToArsipNasional()` (DIVERIFIKASI → ARSIP_NASIONAL, `POST
/api/verifikasi/prot/:id/publish`, admin); `ProtAdminService.moveToRevisi()` (ARSIP_NASIONAL or DIVERIFIKASI → REVISI,
Phase 25). Review decisions REJECTED → DRAFT and REVISION_NEEDED → REVISI happen before publication.

**Daily cleanup cron:** `AuthCleanupScheduler` (03:15, refresh and email tokens).

### 8.2 What changed for a file, by mode

| | Legacy (default) | Presigned |
|---|---|---|
| Path of the bytes | browser → Vercel rewrite → nginx → API (disk spool) → S3 | browser → S3 directly (presigned POST) |
| Request size through Vercel / nginx | one file (≤ 50 MB) | none (JSON only) |
| Visible to the public | at once (as before) | only after ARSIP_NASIONAL |
| Owner / reviewer view | public URL | presigned GET (≤ 15 min) |
| REVISI after publishing | file stays public (denylist) | file private again |
| Checks | per-field type and size (multer) | type, size and first-bytes signature (confirm) |

### 8.3 Peak memory of the API during legacy uploads (A/B, same session)

Harness (scratch, not committed): the API runs on port 3100 against the dev DB and the local MinIO, with
`--max-old-space-size=1024` (the container setting), a fresh process per case. The process working set is polled every
100 ms with `tasklist`.
- A = base `099793f`, in a worktree, with one uncommitted harness line that points its S3 client at MinIO, so the old
  code never contacts AWS.
- B = this branch, `UPLOAD_MODE=legacy`.

| Request (video route) | A: status | A: peak above idle | B: status | B: peak above idle |
|---|---|---|---|---|
| 2 × 50 MB | 201 | +152 MB | 201 | **+32 MB** |
| 2 such requests at once | 201/201 | +256 MB | 201/201 | **+70 MB** |
| 4 such requests at once | 201 ×4 | +513 MB | 201 ×4 | **+68 MB** |
| 10 × 50 MB (the old maximum) | 201 | +552 MB | 413 in 0.1 s | 0 |

Two findings along the way:
1. **The AWS SDK default buffered every streamed upload.** The first B run still grew ~95 MB per request. An isolated
   test (a 100 / 300 MB file stream, PutObject to MinIO, RSS polled every 20 ms, 3 runs each) showed:

   | Checksum setting | 100 MB stream | 300 MB stream |
   |---|---|---|
   | default `WHEN_SUPPORTED` | +86 to 97 MB | +271 MB |
   | `WHEN_REQUIRED` | +38 MB every run | +68 MB |

   The client now uses `WHEN_REQUIRED`.
2. **Busboy treats a file of exactly the limit as too large.** A 50 MiB video (which the form allows) was refused.
   Multer's limit is now `max + 1`, and an e2e test uploads a photo of exactly 10 MB.

A spooled file that was still being written when multer stopped with an error was left on disk (found in the
measurement spool). Every spooled path is now recorded on the request and deleted when the response closes. An e2e
test covers two oversized photos in one request, and the daily cleanup also sweeps spool files older than 1 h.

### 8.4 Storage checks proven against MinIO (backend e2e)

- **Refused at presign or at the storage:**
  - wrong type at presign (400 `type_not_allowed`), and a different type at the storage (403);
  - too large declared (400 `too_large`, per field), and too large actually sent (storage 400 `EntityTooLarge`);
  - empty (400).
- **Wrong key or wrong user:**
  - a different key posted with the signed policy (403; nothing stored);
  - someone else's upload id at confirm (404);
  - someone else's record, a pakar, a non-editable record or a bad equipment index at presign (403 / 403 / 400 / 400).
- **Confirm results:**
  - signature mismatch → 400, object deleted, a second confirm 409 `rejected`;
  - not arrived → 400 `upload_missing`;
  - replay → 409 `already_confirmed`, and the key is attached once.
- **Expiry and limits:**
  - a 1 s policy after expiry → storage 403;
  - confirm after 24 h → 410, and the cleanup removes row and object;
  - pending cap → 429 `too_many_pending`.
- **Views:** owner and admin get presigned GETs (`X-Amz-Expires` ≤ 900) that load; anonymous gets 404 for the DRAFT and
  403 for the object.
- **PATCH:** the edit form's PATCH with view URLs keeps the stored keys; foreign keys are dropped (unit).
- **Publish:** public URLs 200, pending copies gone, a repeated publish 400 with nothing changed.
  - A failing 3rd copy → 503: the record stays DIVERIFIKASI with working private files and no public copy, and a retry
    succeeds.
  - A failing DB step → 500: the public copies are deleted again.
- **REVISI:** files private again, old URLs 404, a legacy URL in the same record stays public.
  - A failing copy → 503, the record stays published, and a retry succeeds.
  - A leftover public copy is removed by the repeated call.
- **Admin removal** by a presigned view URL removes the key and deletes the object.

### 8.5 Bucket, IAM and CORS configuration for production

RUNBOOK D.2 has the flip order, the checks and the rollback. Below are the files.

`docs/deploy/s3-bucket-policy.json`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadPublishedMediaOnly",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": [
        "arn:aws:s3:::nusantara-play-storage/prot/*",
        "arn:aws:s3:::nusantara-play-storage/images/*"
      ]
    }
  ]
}
```

`docs/deploy/s3-cors.json`:

```json
[
  {
    "AllowedOrigins": ["https://nusantaralegacy.org"],
    "AllowedMethods": ["POST", "PUT", "GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag", "Location"],
    "MaxAgeSeconds": 3000
  }
]
```

`docs/deploy/iam-policy-s3.json` (least privilege):
- `s3:PutObject`, `GetObject`, `DeleteObject`, `PutObjectAcl` on `pending/*`, `prot/*`, `images/*`, `documents/*`,
  `videos/*`. CopyObject is not its own IAM action: it needs `GetObject` on the source and `PutObject` on the target.
- `s3:ListBucket` on the bucket, so a HEAD on a missing object answers 404 instead of 403.
- A Deny for any ACL other than `public-read` / `private`.
- A Deny for `public-read` under `pending/`.
- `PutObjectAcl` is needed only for legacy uploads. Remove it once legacy is retired and Object Ownership is
  "Bucket owner enforced".

Block Public Access (bucket):

| Setting | Value now | Why |
|---|---|---|
| New ACLs | Off | legacy uploads still send `public-read` |
| Any ACLs | Off | existing files may rely on their ACL |
| New public bucket policies | Off | the bucket policy is public by design |
| Any public bucket policies | Off | same |

Later the two ACL settings can be turned On; RUNBOOK D.2 step 1 describes when.

### 8.6 Scenario 6 (local login e2e)

Instrumented failing run (tab A signs in while tab B shows `/prot`):

| Time (ms) | Event |
|---|---|
| 3513 | A `POST /auth/login` → 200 |
| 3625 | A navigates to `/menu` |
| 3759 | B `POST /auth/refresh` → 200 (picks up the session from the BroadcastChannel event) |
| 3810 to 3817 | B `GET /users/me` → 200 (×3) |
| +3 s | B's account button reads "Menu akun E2E tabs" |

The check had already read **"Menu akun"**: the signed-out button's exact label, which also matched the helper's
`^="Menu akun"` selector. So the check ran before B's pickup finished.
- When B was late, its pickup refresh also overlapped the held refreshes of the next step: the 20 s `/profile` timeout
  in some runs.
- This depends on timing. It showed from Phase 30/31 on (and with Phase 29's middleware too), because the navbar's
  signed-out button and the run's timing made the race visible.
- **The app behaves correctly.** The helper now waits for `"Menu akun "` followed by a name: 10/10, full run 64/0.

### 8.7 Inventory (Step 0)

See 8.1 above (unchanged from the Step 0 commit). After this phase, the readers of stored URLs are:
- **Public pages:** unchanged (published media are full public URLs).
- **Owners and reviewers:** presigned URLs with a query string, which `ProtPhoto` already shows unoptimized.
- **Denylist:** unchanged (exact URLs without query).
- **Admin media removal:** also accepts keys and view URLs.
- **`StorageService.deleteFile`:** also accepts keys.

## 9. Out-of-scope observations

- **JSON strings in jsonb:** PROT media arrays saved through TypeORM are stored as a JSON string inside the jsonb
  columns. The entity's `JsonArrayTransformer` stringifies, and the jsonb column encodes again; seeded rows are real
  arrays. The app reads both, but SQL on those columns must handle both shapes. Added to the cleanup list.
- **Dead helpers:** `lib/api/prot.ts` multipart helpers and `nftsApi.uploadImage` are unused now (cleanup list).
- **Generic upload routes:** `/api/upload/*` still have no ownership checks on `DELETE /api/upload/file` (any key, for
  kurator / admin). Unused by the frontend; a later phase could remove the generic routes.
- **nginx body limit:** `client_max_body_size 512m` could drop to about 110 MB after the deploy, since legacy requests
  now carry one file of at most 50 MB from the frontend and the API refuses more than 100 MB.
- **Re-publishing after REVISI** reuses the same public file names (deterministic keys). Same bytes, so the image cache
  stays correct; a replaced file gets a new UUID anyway.
- **Start script description:** `tests/e2e-local/start-backend.ps1` said "No AWS" but left `.env.local`'s AWS values in
  place. Since Phase 32 it sets the local MinIO values explicitly.

## 10. Open questions

1. **When to flip, and who configures the bucket?** The upload switch is "Pending deployment" item 15: on its own day,
   after the backend deploy (item 7), by whoever has AWS console access.
2. **Migrate existing unpublished files to private?** Should a later phase move the files of records that are NOT
   published (uploaded before Phase 32) to `pending/`, so they become private until published (RUNBOOK D.2 step 4)?
   Published files would stay public.
3. **Retire legacy uploads after the switch?** Once presigned mode runs in production: turn Block Public ACLs on, set
   Object Ownership to "Bucket owner enforced", and remove `s3:PutObjectAcl`. The rollback path would then be gone.
4. **NFT images are public at once** after the checks, as before (the catalog has its own DRAFT / PUBLISHED status).
   Should they also wait for the NFT to be published?

## 11. Ready for next phase?

Yes. Nothing blocks it. The known `verifikasi-queue.int-spec.ts` failure is unchanged (cleanup list). Deploying is
"Pending deployment" items 6a and 7 (the migration and the code; uploads stay in legacy mode), and the switch is item 15.
