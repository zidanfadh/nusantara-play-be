# Phase 32: Direct-to-storage uploads (presigned), private until published, lower legacy limits, local e2e scenario 6

> Draft. Sections are filled step by step; the final version replaces this note.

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
