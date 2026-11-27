# Phase 30: Visual polish (paper map tuning, Krakatau, film scene 5, landscape-phone map layout, login hint)

## 1. Summary

The five owner decisions from the Phase 28/29 reviews are done, frontend only. The Jelajah paper map is closer to the
design reference: slabs 1.5x thicker (small islands thinner, by island area), mountains and volcano cones 1.3x, fainter
province seams; the 2D map, the bumper map and the film's map art follow. Krakatau stands on its own small smoking islet
in the Sunda Strait (GVP position, decorative, not pickable, full and lite). Concept film scene 5 now uses the paper look
with the same dive, timings and sound cues. On landscape phones the title card and a compact HUD share one top row, the
maps frame the archipelago below it, the section fits the screen and the legend is a toggle. The login hint has the new
wording. Every budget holds in an A/B against `main` in one session (full −2.0 % / −0.4 % frame time, lite equal, film
scene 5 equal, `/jelajah` JS +1.7 KB gzip). **The phase is complete.** Nothing was pushed.

## 2. Git

**Frontend** (`nusantara-play-fe`), branch `phase-30-visual-polish`, base `037ff2f` (main, Merge PR #26):

| Step | Commit | Message |
|---|---|---|
| 1 | `0b0dcc8` | feat(jelajah): paper map closer to the reference (1.5x slabs, 1.3x mountains, fainter seams) |
| 2 | `3515d01` | feat(jelajah): Krakatau as its own decorative islet in the Sunda Strait |
| 3 | `b43367a` | feat(jelajah): concept film scene 5 in the paper map look |
| 4 | `021e7cd` | feat(jelajah): landscape-phone map layout (title card and HUD no longer cover the islands) |
| 5 | `cda9e42` | feat(auth): login hint wording 'Lupa kata sandi atau punya akun lama? Atur kata sandi baru lewat email.' |
| 7 | `530030b` | docs(claude): Phase 30 paper map tuning, Krakatau, film scene 5, landscape phones, login hint; shared sections |

`git diff --stat 037ff2f..530030b`: 26 files changed, 982 insertions(+), 138 deletions(-).

**Backend** (`nusantara-play-be`), branch `phase-30-visual-polish`, base `d95bf53` (main):

| Step | Commit | Message |
|---|---|---|
| 0 | `04f9bcd` | docs(phase-30): step 0 preflight and A/B baseline |
| 6 | `24c65b6` | docs(phase-30): steps 1 to 6 (verification, A/B performance, screenshots) |
| 7 | `f43bd13` | docs(claude): Phase 30 shared sections (...) identical to the frontend |
| 7 | (this report's own commit) | docs(phase-30): final report |

`git diff --stat d95bf53..f43bd13`: 2 files changed (CLAUDE.md, this report), 123 insertions(+), 5 deletions(-).

## 3. Changes

Frontend:

- `lib/jelajah/paper-map.ts`: `ISLAND_SCALE`, `slabScale`, `islandScales` (islands = polygons sharing outline vertices,
  union-find), `polygonAt`.
- `lib/jelajah/three/map-geometry.ts`: `buildMapGeometry(..., scales)` per-polygon tops; mountains, rivers and lakes
  on their polygon's top; `buildRim` takes a per-polygon height.
- `lib/jelajah/map-nature.ts`: `MOUNTAIN_SCALE` 1.3 (radii, heights, spacing, free space); Krakatau entry at the GVP
  position with `ownIslet` (skipped by `placeNature`); `ISLET_RADIUS`, `krakatauIslet()`.
- `lib/jelajah/map-model.ts`: `LIFT` 0.15 / 0.27; `MapViewProps.frameTop`.
- `lib/jelajah/paper-camera.ts`: `MAP_TOP` 2.3; `frameMap` / `zoomLimits` take `reservedTop`.
- `lib/jelajah/map-layout.ts` (new): `SHORT_VIEWPORT_MAX_HEIGHT` 500, `isShortViewport`, `frameTopShare`.
- `components/jelajah/Map3D.tsx`: heights 0.63 / 0.39, `PICK_Y` 0.55, `SEAM_OPACITY` 0.22, island scales, anchor tops
  for markers and the debug hook, Krakatau as `decor` in the same mesh, `frameTop` for the camera.
- `components/jelajah/Map2D.tsx`: edges 0.42 / 0.255 per island (`scaledPaths`), `SEAM_OPACITY` 0.25, view grown upwards
  by `frameTop`.
- `components/jelajah/bumper/MapScene.tsx`: `EDGE` 0.39, `LIFT` 0.33, seams 0.25.
- `components/jelajah/concept/art/MapArt.tsx`: `ISLAND_EDGE` 9; `PaperIslands` optional `shadow` and `seamOpacity`.
- `components/jelajah/concept/scene-kit.tsx`: `cv-island-facets` pattern (rotated, irregular patches of the map greens).
- `components/jelajah/concept/scenes/JelajahScene.tsx`: scene 5 on cream paper with faceted islands, earth edges, shadow,
  the pilot lifted in terracotta with the amber rim.
- `components/jelajah/JelajahHub.tsx`: overlay row (`data-map-overlay`, title + HUD, one row on short viewports),
  `frameTop` measured and passed to the maps, `short:` section height, "Legenda" toggle, legend no longer `aria-hidden`.
- `components/jelajah/RewardHud.tsx`: `compactOnShort` (one-row layout on short viewports; used by the hub only).
- `app/globals.css`: `@custom-variant short (@media (max-height: 500px))`.
- `components/auth/LoginForm.tsx`: `LEGACY_ACCOUNT_HINT` new wording.
- Tests: new `paper-tuning.test.ts`, `krakatau.test.ts`, `concept-scene5.test.tsx`, `landscape-layout.test.tsx`;
  updated `map-nature.test.ts` (Puncak Jaya = tallest non-volcano; Sumatra ≥ 6 range mountains), `paper-map2d.test.tsx`
  (lifts from `LIFT`), `paper-camera.test.ts` (landscape section without min-height), `tests/auth/local-pages.test.tsx`
  and `tests/e2e-local/auth-local.e2e.mjs` (new hint).
- `CLAUDE.md`: new "Paper map tuning, Krakatau, film scene 5, landscape phones (Phase 30)" section, updated Paper map
  numbers and Phase 29 hint text, shared sections.

Backend: `CLAUDE.md` (shared sections, identical to the frontend), this report.

## 4. Decisions

- **Thinner small islands by ISLAND area, not province polygon.** Polygons that share outline vertices form one island
  (borders are simplified once, so neighbours share exact vertices). DKI Jakarta and DIY therefore keep Java's height
  (no holes), while lone islets scale down. Full height from 1 deg², square root below, minimum 0.45 of the slab: the
  reference keeps even tiny islets thick, so a lower floor read less like the reference.
- **Lifts 1.5x with the slabs** (hover 0.15, selected 0.27), so a lifted province stands out as much as before.
- **Fewer, larger range mountains.** Spacing and free space scale with the 1.3x size; otherwise cones would overlap.
  Full: 29 range mountains (was 37), lite: 13 (was 18); 14 volcanoes, 7 smoking, unchanged. Where a large cone does not
  fit (narrow islands), smaller ones down to the Phase 28 size are tried, so Java, Bali and Nusa Tenggara keep theirs.
- **Krakatau's size**: the real islands are a few km across, so the islet is drawn at 0.16° radius (≈18 km) so the cone
  shows under its smoke. A 0.11° first version was checked magnified and was mostly smoke. It is still more than
  0.258° from every province vertex (tested).
- **Krakatau not on the 2d tier**: the prompt named full and lite.
- **Landscape layout**: rather than shrinking or hiding the title card, the overlays become one compact row and the
  maps frame the free area below it. 3D: `frameMap` takes a reserved top share and moves the camera target and
  distance. 2D: a taller viewBox. "Short" = at most 500 px high, one number for CSS (`short:`) and JS. In the compact
  HUD the Paspor count is left out so the row fits at 740 px; the Paspor dialog shows it.
- **Legend no longer `aria-hidden`**: a "Legenda" toggle must reveal content that assistive technology can read.
- **1 px section fix only on short viewports**: the sticky header is 65 px, so the `100dvh − 4rem` section overshoots
  by 1 px everywhere. The prompt asked for the fit on landscape phones, so the rest stays (cleanup list).
- **Scene 5 facets**: a rotated, irregular 120-unit pattern in the map's greens. The first, regular 48-unit tile read as
  wallpaper.
- **Film colours**: scene 5 uses the light map palette (the film's colours are fixed and ignore the site theme).

## 5. Deviations

- **The Krakatau commit (`3515d01`) does not build on its own.** Its `map-nature.ts` comment had a degree sign written
  as cp1252 by a Windows Python edit, so Turbopack failed ("failed to convert rope into string"). The tests passed
  (Vitest reads the file leniently). It is fixed in the next commit, `b43367a`, and every later build is green. A
  bisect landing on `3515d01` needs that one line from `b43367a`.
- **Film scene 5's A/B** was measured in step 6 together with the map A/B (one session, as required), not separately
  in step 3.
- **Removed leftover**: `D:/dev-cache/tmp/phase-30/main-wt`, the folder of the `main` worktree used for the A/B. Git no
  longer tracks it (`git worktree remove` hit a locked file in its `node_modules`, as in Phase 28); it is safe to delete.

## 6. Verification

| Command / check | Result |
|---|---|
| `pnpm test` | exit 0: 101 files, **1317 passed**, 0 failed, 0 skipped |
| `tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as before: 43 errors, 64 warnings = baseline. The 24 new and touched source/test files have 0 problems on `main` and on the branch (`git show main:<file>` + `eslint --stdin`) |
| `pnpm check:jelajah` | exit 0, `check:jelajah OK` (no new assets) |
| `pnpm build`, supabase mode (local env: fake Supabase, rewrite to the local backend) | exit 0, `✓ Compiled successfully in 17.1s` |
| `pnpm build`, local mode (`tests/e2e-local/start-frontend.ps1`) | exit 0, `✓ Compiled successfully in 17.1s` |
| axe-core 4.11.1: /jelajah (full and 2d; legend opened on short viewports), /login, /login?reason=jelajah, /signup × 390x844, 1440x900, 844x390, 740x360 × light/dark (40 runs) | **0 violations**; horizontal overflow 0 px everywhere; 14 to 19 "incomplete" contrast nodes on /jelajah (text over the canvas) |
| axe-core, local mode: /login, /signup, /forgot-password, /forgot-password?legacy=1, /reset-password, /verify-email, /cek-email × 4 viewports × 2 themes (56 runs) | **0 violations**, overflow 0 px |
| axe-core, local mode, login after a wrong password (hint shown), 390x844 and 1440x900, light/dark | **0 violations** |
| `node tests/e2e-local/auth-local.e2e.mjs --only=4` | 6 passed, 0 failed (`login shows "Lupa kata sandi atau punya akun lama? Atur kata sandi baru lewat email."`) |
| `... --screens-only` (`E2E_SCREENS=D:/dev-cache/screens/phase-30/auth`) | 1 passed: 80 screenshots |
| Shared CLAUDE.md sections | `diff` of both files from "## Current direction" to the end: identical |

**Local setup** (as in Phases 26 to 28): local backend on :3002 (`node dist/main`, dev DB in Docker), the Phase 19 fake
Supabase on :54329 with a real local access token of the Phase 26 seed admin, `next start` of this branch on :3101 and
of a `main` worktree build on :3102; requests to `api.nusantaralegacy.org` aborted. For item 5: the Phase 29 scripts
(`start-backend.ps1` on :3000 with local auth, Mailpit, dev DB; `start-frontend.ps1` local-mode build on :3001).
**Production was not contacted and the production database was never touched.** All these servers were stopped at
the end; the dev database containers were already running before the phase and were left running.

**Disk**: C: 8.1 GB free before, 7.7 GB after (never below 3 GB); D: 342 → 341 GB.

**Scratch**: scripts `D:/dev-cache/tmp/phase-30/scripts/` (harness, perf-ab, film-ab, film-stills, shots, short,
states, clip, clip2, axe-p30, axe-hint, sbs, build.sh, claude_md.py), results `D:/dev-cache/tmp/phase-30/perf/`, logs
`D:/dev-cache/tmp/phase-30/*.log`.

## 7. Manual checks (for the boss)

Use the Vercel preview of the branch (or a local build), logged in.

1. **Paper map, desktop** (`/jelajah`, 1440x900, "Tampilan" → Penuh): islands are noticeably thicker, with brown earth
   sides clearly visible on Sumatra, Borneo and Papua; small islands thinner but not flat; mountains and volcanoes
   larger; province lines faint. Compare with `D:/dev-cache/screens/phase-30/side-by-side-reference.png`.
2. **States**: hover Jawa Barat → it lifts with an amber rim. Click "★ Pilot" → Sumatera Selatan lifts higher, turns
   terracotta with the rim and the card opens. Provinces with PROT stand taller than the others.
3. **Krakatau**: zoom into the Sunda Strait (between south Sumatra and west Java): a small separate islet with a cone
   and white smoke. It cannot be clicked or hovered and appears in no list. Same on "Ringan" (smoke stands still).
4. **Film scene 5**: `/jelajah?concept=1`, after "Arsip" (about 25 s): cream paper, green faceted islands on brown
   edges, Sumatera Selatan lifted in terracotta, the dive into it and the village as before, the sound on the same
   beats.
5. **Landscape phone** (rotate a phone, or devtools 844x390 and 740x360): title card and a one-line HUD at the top, the
   whole archipelago below them, nothing covered; no scrolling needed to see the whole map; "Legenda" bottom right
   opens and closes the legend; "Tampilan", "Tonton pengenalan", Paspor and Misi still work.
6. **Portrait phone and desktop**: the layout is unchanged (title card with HUD below it, legend always visible).
7. **Login hint** (local mode only, e.g. `tests/e2e-local` setup): wrong password → "Email atau kata sandi salah." and
   the link "Lupa kata sandi atau punya akun lama? Atur kata sandi baru lewat email." → opens the forgot-password page.
   Screenshots: `D:/dev-cache/screens/phase-30/auth/login-invalid-legacy-hint-*` (before: `.../auth-before/`).
8. Real phones: `/jelajah?debug=1` shows fps, draw calls (5 full / 4 lite) and triangles.

## 8. Findings

**8.1 A/B performance** (production builds, `main` vs branch interleaved in ONE session, headless Chrome +
SwiftShader, CPU 4x, `?debug=1`, 8 s per sample, 4 samples each; absolute fps reflects this machine's load, not
phones):

| View | `main` fps | branch fps | frame time | budget | draw calls | triangles |
|---|---|---|---|---|---|---|
| Map full, phone 390x844 dpr 2 | 8.7 (8.1, 8.8, 9.0, 8.9) | 8.9 (8.7, 9.1, 9.0, 8.7) | −2.0 % | ≤ +10 % ✔ | 5 → 5 | 12.4k → 12.4k |
| Map full, desktop 1440x900 | 6.4 (6.4, 6.3, 6.5, 6.5) | 6.4 (6.4, 6.3, 6.7, 6.4) | −0.4 % | ≤ +10 % ✔ | 5 → 5 | 12.4k → 12.4k |
| Map lite, phone 390x844 dpr 2 | 15.8 (16.1, 15.6, 15.8, 15.9) | 15.8 (15.8, 15.6, 16.0, 16.0) | 0.0 % | ≥ main − 5 % ✔ | 4 → 4 | 11.9k → 11.9k |
| Map lite, desktop 1440x900 | 9.7 (9.8, 9.5, 9.7, 9.8) | 9.7 (9.8, 9.9, 9.5, 9.7) | −0.3 % | ≥ main − 5 % ✔ | 4 → 4 | 11.9k → 11.9k |
| Film scene 5, desktop 1440x900 | 16.0 (12.9, 17.3, 17.1, 16.7) | 16.5 (16.0, 15.5, 17.3, 17.4) | equal within noise | | | |
| Film scene 5, phone 390x844 dpr 2 | 29.6 (24.2, 30.7, 31.6, 31.9) | 30.2 (28.8, 31.2, 31.4, 29.2) | equal within noise | | | |

`/jelajah` JS (gzip of the build's static files the page loads): full/lite 541.7 → 543.4 KB (phone), 548.7 → 550.4 KB
(desktop): **+1.7 KB** (budget 3 KB ✔); 2d +1.3 KB. Triangles are unchanged in total because the islet's triangles
roughly replace those of the 8 range mountains that fewer, larger mountains leave out. Step 0 baseline (main only,
earlier the same day): full 8.1 / 5.7 fps, lite 17.4 / 10.2, film 17.8 / 27.4.

**8.2 Placement** (full tier): 29 range mountains, 14 volcanoes (7 smoking) + Krakatau; the five widest cones
(Sinabung, Marapi, Kerinci, Dempo, Merapi) reach the full 0.55 radius (Phase 28: 0.42); cones on narrow islands
(Bromo, Semeru, Lewotobi, Tambora) stay small. Krakatau islet: centre at the GVP summit (difference < 0.01°), radius
0.16°, cone 0.12° radius.

**8.3 Landscape phones** (final build): section bottom = viewport height (390 / 360 px; before: 440 px tall, so it
scrolled). The overlay row ends at y = 113 px on both sizes (before: HUD bottom 237 px over the map). Free area: 70 % /
66 % of the section, with the archipelago framed inside it (tested for 3D and 2D). Overflow 0 px.

**8.4 Screenshots** (`D:/dev-cache/screens/phase-30/`): `before/` and `after/` (full / lite / 2d × 390x844, 844x390,
740x360, 1440x900 × light / dark, 24 each, plus `states-*`); `s4final/` (landscape layouts, legend open);
`side-by-side-reference.png`; `film-scene5/before|after/` (4 moments × 3 layouts); `krakatau-clip2-*`,
`krakatau-tiny-*`; `auth/` (80) and `auth-before/`.

## 9. Out-of-scope observations

- On taller viewports the map section is still 1 px taller than the screen (65 px header, section `100dvh − 4rem`).
  Fixed only for short viewports; added to the cleanup list.
- On the 2d tier at 1440x900 the reward HUD covers the "★ Desa" flag of Aceh (the 2D map frames the whole section).
  Same on `main`; added to the cleanup list. The new `frameTop` mechanism could fix it if wanted.
- At 740x360 the "Legenda" button sits close to Papua's southern tip (the prompt's requirement concerned the title card
  and HUD only).
- The `/forgot-password?legacy=1` page still says "Akun lama? Atur kata sandi baru sekali lewat email." (its own
  explanation, not the login hint); left as it is (see 10).

## 10. Open questions

1. The hint now also addresses people who simply forgot their password, but its link still opens
   `/forgot-password?legacy=1`, whose heading explains the old-account step. Should it open the plain
   `/forgot-password` instead, or should that page's legacy subtitle get matching wording?
2. Krakatau is not on the 2d tier (the prompt named full and lite). Add it there too?
3. Small islands are at least 45 % of the slab height (the reference keeps islets thick). Thinner or thicker?
4. The compact landscape HUD leaves out the Paspor count ("0/35"); the dialog shows it. Acceptable?
5. Should the 2D desktop view keep the HUD clear of Aceh (observation 9.2), using the same framing as on landscape
   phones?

## 11. Ready for next phase?

Yes. All five items are done; tests, typecheck, lint baseline, `check:jelajah`, both production builds and axe are
green, and the performance budgets hold. Nothing was pushed: the branches `phase-30-visual-polish` in both repos are
ready for the boss's review on a preview deployment.
