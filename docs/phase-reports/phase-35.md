# Phase 35: Village revision part 2: rumah adat after the design team's references, village gates, small fixes

## 1. Summary

The houses of Aceh (Krong Bade), Sumatera Selatan (Rumah Limas), Jawa Tengah (Joglo) and Kepulauan Riau (Belah Bubung)
are now built procedurally, low-poly, after the design team's 2D reference renders: one rumah utama per village closely
after the reference, smaller variants of the same style for the other houses, modelled on every side (roofs closed from
below, backs and sides with walls and windows), with colliders and camera solids that keep the Phase 34 camera contract
(every vertex is checked against them). The lite tier builds the same silhouettes with fewer pieces; the 2d tier draws
the new silhouettes. Every village has a gate (gapura) in its houses' style where the entrance path leaves through the
southern boundary (Sulawesi Selatan: in its Phase 22 style; its houses are unchanged). The three Phase 34 findings are
fixed (collider at the walkable edge, toast contrast, landscape banner). Tests, type check, lint (no new problems),
`check:jelajah`, axe (0 violations in 100 runs, 91 with a toast on screen) and both production builds pass; every
performance budget holds in the A/B. **The phase is complete**; nothing was pushed.

## 2. Git

| Repo | Branch | Base | Commits |
|---|---|---|---|
| nusantara-play-fe | `phase-35-rumah-adat` | `main` `8702be2` (= `origin/main`; the local `main` was fast-forwarded from `4c44134`, local only) | `ed62dc0` step 0 design files, descriptions, plan · `6e42a36` step 1 registry and shared parts · `b0c1aa8` step 2 Aceh Krong Bade · `37ed295` step 3 Sumatera Selatan Rumah Limas · `1d2d286` step 4 Jawa Tengah Joglo · `d8dfebf` step 5 Kepulauan Riau Belah Bubung · `1ecf79c` step 6 gates + 2d · `b181106` step 7 fixes a, b, c · `c02f7a5` step 8 perf: fewer lite pieces · `2b7a5b5` step 8 Krong Bade corner posts · `2321a18` step 9 CLAUDE.md |
| nusantara-play-be | `phase-35-rumah-adat` | `main` `93164cf` | `dffb504` step 0 preflight, plan, baseline · step 9: CLAUDE.md + this report (hash in the final message) |

`git diff --stat main..HEAD` (frontend): 53 files changed, 3,066 insertions, 152 deletions (7 of the files are the design
material: 6 reference images and the character PDF). Backend: `CLAUDE.md`, `docs/phase-reports/phase-35.md`.

## 3. Changes

Frontend, new:
- `docs/design/rumah-adat/<provinsi>/*.jpg` (the references, renamed from `.jfif`, bytes unchanged), `docs/design/rumah-adat/README.md` (what each image shows, the palette, the plan per house), `docs/design/karakter/rekomendasi-konsep-art-style-karakter.pdf` (for part 3).
- `lib/jelajah/rumah-adat/` (pure): `types.ts`, one spec per style (`krong-bade.ts`, `rumah-limas.ts`, `joglo.ts`, `belah-bubung.ts`: palette, stairs, roof reach and constants, `roofBottom`), `index.ts` (registry, footprint, roof span, detail levels, gate rules).
- `lib/jelajah/three/rumah-adat/`: `parts.ts` (shared parts), `common.ts` (build context, gable roof with sloped undersides, soffit, `albedo()` with the measured light curve), one builder per style, `gate.ts`, `index.ts`.
- `components/jelajah/EmptyProvinceBanner.tsx`: the kurasi banner, one compact line on short viewports.
- Tests: `tests/jelajah/rumah-adat-parts`, `rumah-adat-houses`, `rumah-adat-gates`, `rumah-adat-2d`, `bounds-clamp`, `empty-banner`; `tests/ui/toast-contrast`.

Frontend, changed:
- `lib/jelajah/scenes/types.ts`: `HouseStyle` + the four styles, `HouseDef.main`, `GateDef`, `SceneDefinition.gate`.
- The five scene files: the houses (Aceh, Sumatera Selatan, Jawa Tengah, Kepulauan Riau), decor moved aside for the larger rumah utama (4 + 2 + 2 items), the gate (all five).
- `lib/jelajah/three/village-geometry.ts`: rumah adat houses through their builders, the `lite` option, the gate appended last. `house-roofs.ts`: `GableStyle` (the Phase 22 styles).
- `lib/jelajah/engine/collision.ts`: `houseColliders()`, gate pillars, `resolveMove` checks its result (`isClear`). `camera-collision.ts`: `houseSolids(h)` from the footprint and the roof span, `gateSolids`. `surroundings.ts`: boundary plants keep `GATE_KEEP_CLEAR` from the gate.
- `components/jelajah/three/VillageScene3D.tsx`: the village mesh per tier. `ProvinceScene2D.tsx`: the new roof silhouettes. `ProvinceExperience.tsx`: uses `EmptyProvinceBanner`. `app/globals.css`: AA toast colours.
- Tests: fingerprints (`province-identity`, `sumatera-selatan-identity`, `fingerprint-helpers` `withoutHouses`), `province-scenes`, `scene-engine`, `scene-variants`, `camera-collision` (counts and comments for houses with stairs and gates).
- `CLAUDE.md`: new section "Rumah adat (Phase 35)", notes in "More provinces (Phase 22)" and "Village camera (Phase 34)"; shared sections (Current direction, Lint baseline, Decisions log) identical to the backend.

Backend: `CLAUDE.md` (shared sections), this report.

## 4. Decisions

- **Data drives everything**: each style's spec (palette sampled from its reference, stairs, roof reach, lowest eave,
  roof constants) feeds the geometry, the player colliders and the camera solids, so they cannot drift apart; a test
  checks every vertex of every house against its colliders (below the lowest eave) and its roof solid (above).
- **Colours**: the village lights (ambient 1.45 + sun 1.3, ACES) show vertex colours darker and much warmer (white shows
  as about #D3C5AE). Instead of changing the village's lighting (every other object depends on it), the sampled colours
  are converted with a measured inverse curve (`albedo()`), so the houses show the reference colours where possible.
- **Krong Bade's entrance is under the front gable** (the ridge runs from the front to the back, as in the reference), so
  its depth is the long side and the entrance gable faces the plaza.
- **Rumah utama placement**: the north-west house slot in Sumatera Selatan, Aceh and Jawa Tengah, the east land slot in
  Kepulauan Riau (the three sea houses stay variants on stilts in the water, without stairs). Stands, pavilions, paths,
  the spawn point and the first-view framing points did not move; decor that would overlap a larger house moved aside
  (listed in the fingerprint tests as MOVED).
- **Stairs are solid** (the engine has no heights); their camera solids reach up to the roof's lowest edge (a canopy over
  a stair); below the chest they are exactly the stair colliders.
- **Gates** stand where the entrance path crosses the southern hedge line, behind the first-view camera (the first view
  is unchanged; tested per vertex for every first-view shape) and show when the camera turns round. The gate designs are
  mine (no reference): two pillars and a small roof or crown in the house style.
- **Toasts**: the Toaster keeps sonner's light theme in both site themes (as before); only the four rich text colours
  are darker. axe runs once a toast is fully shown: during sonner's 400 ms fade-in axe measures the half-transparent
  text as low contrast (8.6).
- **Lite tier**: plain trim strips instead of scallops, half the balusters, simpler carvings, shutters without slats;
  silhouettes unchanged. After the first A/B (Kepulauan Riau desktop lite −9.5 % to −11 %) the lite pieces were cut
  further (`c02f7a5`) and the lite tier was re-measured.
- **Fingerprints**: for provinces whose houses changed, the village mesh, colliders and blocking decor built WITHOUT the
  houses and the gate (moved decor put back) are compared with values recorded on `main` (8702be2), proving nothing else
  moved; Sulawesi Selatan keeps its Phase 34 check without the gate.

## 5. Deviations

- **Recordings are `.webm` only**: no ffmpeg under `D:/tools/ffmpeg` (the folder does not exist); Playwright's own ffmpeg
  (`D:/dev-cache/ms-playwright`) only records webm.
- **Stairs are not walkable** (the engine has no heights), as the brief allowed.
- **Bounds-clamp finding (a)**: I could only reproduce small overlaps with the old algorithm (1 mm at an edge, 2.8 cm in
  a pinch between two trunks, found by a random search); the fix guarantees none (tested in every province from every
  clear spot near the edge, 16 directions). No decor had to move for it.
- **Light creams and blues** cannot reach the reference colours under the village lights (cream bases read light
  grey-beige, Kepulauan Riau's light blue reads grey-blue); see 8.2 and question 10.2.
- **The step 0 baseline** ran while type checks ran on the same machine (noisy); the budgets are judged on the
  interleaved A/B.
- **Leftover folder**: `D:/dev-cache/tmp/phase-35/main-wt` (the `main` worktree of the A/B; `git worktree remove` hit a
  locked file in its `node_modules`, as in earlier phases); git no longer tracks it; safe to delete.

## 6. Verification

| Command / check | Result |
|---|---|
| `pnpm test` (frontend, full, final code) | exit 0, **120 files, 1620 tests passed**, 0 failed, 0 skipped |
| `npx tsc --noEmit -p .` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = the Phase 34 baseline**; all 43 new and touched `.ts`/`.tsx` files: 0 problems (`eslint` exit 0) |
| `pnpm check:jelajah` | exit 0: every province 2 asset files, 195.6 KB (limit 8 MB); no new binary assets |
| `pnpm build`, supabase mode (local harness env) | exit 0 (served on :3101 for every browser check) |
| `pnpm build` with `NEXT_PUBLIC_AUTH_MODE=local`, `BACKEND_ORIGIN=http://localhost:3002` | exit 0; 0 client chunks contain "supabase" |
| axe-core WCAG 2.0/2.1 A + AA: every `/jelajah/[provinsi]`, 390x844, 1440x900 and 844x390, light and dark, full and 2d, hints shown and seen | **0 violations in 100 runs, 91 of them with a fully shown toast on screen**; the kurasi banner on screen in the four provinces without local PROT; best-practice: none |
| A/B performance (8.5) | every province, viewport, tier and view within budget |
| Disk | before: C: 14 GB, D: 336 GB free; after: C: 14 GB, D: 336 GB free |

Note: in two full parallel runs during development two paper-map legend tests (`landscape-layout.test.tsx`) hit the 15 s
test timeout while other heavy work ran on the machine; alone they take 3.5 s and the final full run passed. The Jelajah
suite is a little heavier (camera collision 40 s, 35 s on `main`; the new house test 8 s).

Backend: only CLAUDE.md and this report changed (no code).

## 7. Manual checks

For the boss and the design team, on a phone (Android Chrome) and a laptop, in each of Aceh, Sumatera Selatan, Jawa
Tengah and Kepulauan Riau (`/jelajah` → a "★ Desa" marker → Masuk), with the reference image next to you
(`nusantara-play-fe/docs/design/rumah-adat/`):

1. **First view**: as before (player in the lower third, stands and signs in view); the houses beside the plaza are the
   new rumah adat; the largest one (the rumah utama) stands in the back corner (Kepulauan Riau: on the right).
2. **Rumah utama**: walk to it and turn the camera around it (drag, or Q / E): roof shape, colours, ornaments and stairs
   as in the reference; the back and the sides have walls and windows; looking up from close by, the roof is closed.
3. **Variants**: the other houses are smaller, simpler versions of the same house (Kepulauan Riau: three on stilts in the
   sea).
4. **Gate**: turn the camera to look back along the entrance path: a gate in the village's style at the edge. Sulawesi
   Selatan: the houses are unchanged; its gate is in their style.
5. **Walking**: walk along the houses and into the stairs: you stop at walls and stairs; the camera never goes into a
   house. Walk along the village edge into trees: the character never stands inside a trunk.
6. **Lite**: "Tampilan" → Ringan: the same houses with fewer details.
7. **2d**: "Tampilan" → Peta 2D: the header picture shows the province's new roof shape.
8. **Toasts**: on entering, the "+25 XP" toast text is clearly readable (darker green).
9. **Landscape phone**: turn the phone sideways: the "PROT … sedang dalam proses kurasi" message is one short line with
   "Kembali ke peta" and ×; × closes it.
10. **Design team**: compare the side-by-side images (8.1) and the in-village screenshots and say what to change.

Files: comparisons `D:/dev-cache/screens/phase-35/compare/` (8.1); in-village screenshots
`D:/dev-cache/screens/phase-35/<province>/<viewport>-<tier>-<n>-<view>.png` (180: front, left, back, right, high, low ×
full and lite × 390x844, 844x390, 1440x900); recordings `D:/dev-cache/screens/phase-35/recordings/<province>-orbit.webm`
(a 360° turn with the period key, then R).

## 8. Findings

**8.1 Side-by-side comparisons** (`D:/dev-cache/screens/phase-35/compare/`; the rumah utama alone on a cream plate under
the village lights, from the reference's isometric angle (front right); reference left, render right):

- `aceh-krong-bade-vs-reference.png`
- `sumatera-selatan-rumah-limas-vs-reference.png`
- `jawa-tengah-joglo-vs-reference.png` and `jawa-tengah-joglo-front-vs-reference.png` (frontal, next to "Rumah Joglo 2")
- `kepulauan-riau-belah-bubung-vs-reference.png`
- also the renders alone, the lite versions (`*-main-iso-lite.png`) and one variant per style (`*-small-iso.png`).

**8.2 What differs from each reference, and why** (honest notes):

| House | Close to the reference | Differs |
|---|---|---|
| Krong Bade (Aceh) | silhouette (one long steep gable along the depth, entrance under the front gable), stilt grid 4 × 7, dark panels with gold bands, baluster strip, scalloped floor band, door with gold panels, ladder at the front right, darker upper half of the slopes | the reference's front is richer (two rows of carved strips, more gold panels, a denser carved gable); mine is a simpler layered gable with a ray fan and a medallion. Flat faces, without the reference's rounded edges and visible roof thickness. |
| Rumah Limas (Sumatera Selatan) | tall upper roof with trapezoid slopes and dark inclined gables framed in gold, horned ridge with five buds, hipped skirt with curled corners and scalloped eaves, canopy, three stairs with gold railings, balconies | the buds are faceted (octahedra), the horns built from straight segments; the upper slopes are flat (slightly curved in the reference); the balusters are square. |
| Joglo (Jawa Tengah) | proportions measured on the front view (brunjung base about 0.41 of the eave width, lower roof about 20°), gold hips and eaves, mustaka, plinth with pilasters and dark bands, veranda with posts and railings, gold-framed arched windows, central stair with curved walls | the curved stair walls are 6 straight segments; the mustaka is simplified; the cream plinth reads light grey-beige under the warm village light. |
| Belah Bubung (Kepulauan Riau) | twin gables along the front with crossed finials, upturned eave ends, scalloped eaves, dark-red gables, light-blue walls with yellow louvred shutters and carved panels, recessed veranda with yellow balustrade, red-treaded stair with curved cream walls, dark base with cream piers and infill | the light blue reads grey-blue (the warm light holds blue back; this is already the strongest blue the lights allow); the finials are two crossed sticks with short hooks. |
| All | palette sampled from the images; one merged mesh | no soft shadows or ambient occlusion (the village has none, by design); the variants are deliberately simpler. |

**8.3 Triangles** (merged village mesh, full / lite): Sumatera Selatan 10.4k / 6.7k (`main` 2.2k), Aceh 8.1k / 4.6k
(2.1k), Jawa Tengah 9.2k / 8.2k (3.2k), Kepulauan Riau 15.5k / 8.8k (3.7k), Sulawesi Selatan 2.9k (2.7k; the gate). Per
house: rumah utama 3.0k (Joglo) to 4.8k (Belah Bubung), variants 1.7k to 2.1k, gates 0.2k to 0.8k. Whole view at most
36.2k (Kepulauan Riau looking back, full tier); budget 100k.

**8.4 Fixes**: (a) see 5; (b) toast text colours, light theme: success 4.26 → 6.31:1, info 4.35 → 6.16:1, warning 3.08 →
6.68:1, error 4.35 → 6.47:1 (sonner's dark theme 6.56 to 12.30:1, unchanged); (c) the banner on 844x390: one line about
40 px high (it was a multi-line card), the full text in the DOM and in `title`.

**8.5 A/B performance** (production builds, `main` (:3102, worktree) and the branch (:3101) interleaved in ONE session,
headless Chrome + SwiftShader, CPU 4x, `?debug=1`, 3 rounds; per sample 4 s standing + 4 s walking in the first view, then
3 s looking back at 15° ("back-low") and 3 s from the west at 60° ("west-high"). The full tier comes from the first run
(the later changes were lite-only or kept the triangle count), the lite tier from the re-run on the final code. Budgets:
full frame time ≤ +20 %, lite fps ≥ `main` − 10 %, draw calls ≤ `main` + 8, triangles < 100k.)

| Province | Viewport | Tier | main fps (first / back-low / west-high) | branch fps | change (full: frame time; lite: fps) | budget | draw calls main → branch | triangles k main → branch |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 | full | 10.2 / 10.6 / 11.2 | 10.0 / 10.7 / 11.1 | +2.3 % / -0.6 % / +0.6 % | ✔ | 43→43, 50→50, 43→42 | 19.1→27.3, 22.7→30.4, 20.1→28.1 |
| sumatera-selatan | desktop 1440x900 | full | 8.4 / 8.6 / 8.9 | 7.8 / 8.6 / 8.8 | +7.2 % / +0.8 % / +1.1 % | ✔ | 46→46, 68→68, 52→51 | 19.4→27.6, 26.8→34.4, 21.8→29.5 |
| aceh | phone 390x844 | full | 10.6 / 11.2 / 11.2 | 10.5 / 10.7 / 10.8 | +0.3 % / +4.7 % / +3.7 % | ✔ | 34→34, 40→38, 43→43 | 18.1→24.1, 20.6→26.6, 19.8→25.8 |
| aceh | desktop 1440x900 | full | 8.4 / 9.0 / 9.1 | 7.8 / 8.8 / 9.0 | +8.1 % / +1.5 % / +1.5 % | ✔ | 35→35, 55→54, 43→42 | 18.1→24.2, 23.2→29.2, 19.5→25.5 |
| kepulauan-riau | phone 390x844 | full | 8.0 / 7.8 / 8.2 | 7.8 / 8.3 / 8.0 | +2.6 % / -6.0 % / +2.9 % | ✔ | 32→32, 50→50, 44→44 | 16.3→28.1, 21.2→33, 17.6→29.4 |
| kepulauan-riau | desktop 1440x900 | full | 6.7 / 7.1 / 7.5 | 7.1 / 8.3 / 8.5 | -6.1 % / -14.1 % / -12.5 % | ✔ | 35→35, 61→61, 39→39 | 16.5→28.3, 24.4→36.2, 17.8→29.6 |
| jawa-tengah | phone 390x844 | full | 8.9 / 9.6 / 10.6 | 8.4 / 8.8 / 10.1 | +6.4 % / +9.5 % / +4.9 % | ✔ | 29→29, 35→34, 34→34 | 18.3→24.3, 20.7→26.6, 20.9→26.9 |
| jawa-tengah | desktop 1440x900 | full | 8.0 / 8.8 / 8.9 | 7.5 / 8.8 / 8.5 | +6.2 % / -0.4 % / +5.5 % | ✔ | 30→30, 50→49, 38→39 | 18.4→24.4, 23.9→29.9, 21.9→28.2 |
| sulawesi-selatan | phone 390x844 | full | 11.2 / 10.9 / 10.8 | 11.2 / 10.9 / 10.7 | +0.3 % / +0.3 % / +0.9 % | ✔ | 30→30, 44→42, 39→39 | 14.6→14.7, 17.5→17.5, 15.8→16 |
| sulawesi-selatan | desktop 1440x900 | full | 8.0 / 8.0 / 8.7 | 8.3 / 8.7 / 9.2 | -2.8 % / -7.7 % / -6.1 % | ✔ | 33→33, 58→56, 40→39 | 14.9→15, 20.9→21, 16.3→16.4 |
| sumatera-selatan | phone 390x844 | lite | 16.2 / 16.2 / 16.4 | 15.3 / 16.8 / 16.7 | -5.8 % / +3.7 % / +2.0 % | ✔ | 35→35, 39→38, 33→32 | 10.8→15.4, 13.2→17.3, 10.8→15.3 |
| sumatera-selatan | desktop 1440x900 | lite | 9.4 / 9.7 / 10.2 | 9.4 / 10.4 / 10.4 | +0.4 % / +7.2 % / +2.6 % | ✔ | 38→38, 51→50, 39→37 | 11.1→15.7, 15.2→19.3, 12→16.2 |
| aceh | phone 390x844 | lite | 17.0 / 16.5 / 17.6 | 16.5 / 16.5 / 17.2 | -3.1 % / 0.0 % / -2.1 % | ✔ | 28→28, 28→26, 33→33 | 10.2→12.8, 11.8→14.2, 11.1→13.6 |
| aceh | desktop 1440x900 | lite | 10.5 / 11.1 / 11.1 | 10.2 / 11.1 / 10.8 | -3.5 % / 0.0 % / -2.4 % | ✔ | 29→29, 40→39, 34→33 | 10.3→12.8, 12.9→15.4, 11.1→13.5 |
| kepulauan-riau | phone 390x844 | lite | 17.0 / 17.1 / 17.7 | 16.5 / 16.8 / 17.7 | -2.6 % / -2.1 % / +0.0 % | ✔ | 24→24, 37→37, 33→33 | 10.1→15.2, 12.9→17.9, 10.6→15.7 |
| kepulauan-riau | desktop 1440x900 | lite | 10.4 / 11.2 / 11.4 | 10.1 / 11.2 / 11.1 | -2.9 % / 0.0 % / -2.3 % | ✔ | 27→27, 45→45, 30→30 | 10.4→15.4, 13.9→18.9, 10.4→15.5 |
| jawa-tengah | phone 390x844 | lite | 15.2 / 16.7 / 17.8 | 15.0 / 16.5 / 17.4 | -1.5 % / -1.2 % / -2.4 % | ✔ | 22→22, 24→23, 23→23 | 10.9→15.9, 12.2→17.2, 12.4→17.4 |
| jawa-tengah | desktop 1440x900 | lite | 10.0 / 11.0 / 10.8 | 9.2 / 11.0 / 10.6 | -7.7 % / -0.6 % / -2.5 % | ✔ | 24→24, 37→36, 27→28 | 11→16, 14.1→19, 12.5→17.8 |
| sulawesi-selatan | phone 390x844 | lite | 17.0 / 17.0 / 17.1 | 17.3 / 16.9 / 16.8 | +1.6 % / -0.4 % / -1.9 % | ✔ | 24→24, 35→33, 30→30 | 9→9.2, 11→11.1, 9.1→9.2 |
| sulawesi-selatan | desktop 1440x900 | lite | 10.2 / 10.7 / 11.2 | 10.3 / 10.7 / 11.0 | +0.7 % / -0.3 % / -1.5 % | ✔ | 27→27, 46→44, 30→30 | 9.3→9.5, 12.3→12.3, 9.4→9.6 |

First run of the lite tier (before `c02f7a5`): Kepulauan Riau desktop lite −11.3 % (first view) and −17.7 % (west-high)
in noisy samples (one build's standing and walking samples differed by 30 %); a 5-round re-check measured −9.5 %
(inside the budget, but too close); the lite pieces were cut and the lite tier re-measured (table: −2.9 %). Absolute fps
reflect software rendering on this machine, not phones.

**JS**: `/jelajah/[provinsi]` (gzip of the build's own static files the page loads): phone 608.7 → 622.0 KB, desktop
615.7 → 629.0 KB: **+13.3 KB** (budget 20 KB).

**8.6 axe and toasts**: started while the entry toast was still fading in (opacity 0.22), axe reported one
`color-contrast` on the toast title; at full opacity 0 violations in both themes (re-check at +200 ms and +1500 ms). The
final matrix waits for opacity 1.

**8.7 Fingerprints** (only intentional changes):

| Province | `village` | `colliders` | `scene` | water, framing points |
|---|---|---|---|---|
| Sumatera Selatan | changed: Rumah Limas houses + gate | changed: houses with stairs, gate pillars | changed: houses, 4 decor moved, gate | unchanged |
| Aceh | changed: Krong Bade + gate | changed: houses with ladders, gate | changed: houses, detail decor around them, gate | unchanged |
| Jawa Tengah | changed: Joglo + gate | changed | changed: houses, 2 decor moved, gate | unchanged |
| Kepulauan Riau | changed: Belah Bubung + gate | changed | changed: houses, 2 decor moved, gate | unchanged |
| Sulawesi Selatan | changed: gate only | changed: gate pillars | changed: gate | unchanged |

Without the houses and the gate (moved decor put back) every province's village mesh, colliders and blocking decor hash
exactly to the values recorded on `main` (tested). The seeded grass and flower details (no colliders) keep their distance
from the houses, so they moved with the larger houses in Sumatera Selatan, Aceh and Jawa Tengah.

## 9. Out-of-scope observations

- The village lights (warm ambient + sun with ACES) cannot show light creams or light blues; brighter, more neutral
  lights would bring every province closer to the design palette (it changes every village's look: an owner decision).
- The gate positions are fixed numbers in the scene files (on the hedge line); a test fails if the stands or the walkable
  area change so that a gate leaves the hedge line or enters the first view.
- Two paper-map legend tests are sensitive to machine load (15 s timeout) when the suite shares the CPU with other heavy
  work.

## 10. Open questions

1. **Gates**: the gate designs are mine (no reference). Should the design team draw gates (and Sulawesi Selatan's house)?
2. **Lighting**: brighten or neutralise the village lights so creams and light blues match the references (all villages
   change)?
3. **Sulawesi Selatan and Riau**: a reference for Sulawesi Selatan's house; and when should Riau get a village (its
   reference, Selaso Jatuh Kembar, is committed)?
4. **Walkable stairs** (and verandas) would need a height engine: wanted in a later phase?
5. **Real devices**: please try a village on a mid-range Android phone with `?debug=1` (full and lite).

## 11. Ready for next phase?

Yes. Part 3 (the new character) can follow: the art-style PDF is in `nusantara-play-fe/docs/design/karakter/`; the camera
contract ("Village camera (Phase 34)") holds, and the houses' camera solids follow it.
