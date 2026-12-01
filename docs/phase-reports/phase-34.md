# Phase 34: Village revision part 1: free 360° camera, scenes from every side, scene 8 wordmark colour

## 1. Summary

Every province village (Sumatera Selatan, Aceh, Kepulauan Riau, Jawa Tengah, Sulawesi Selatan) now has a free
third-person orbit camera on the full and lite tiers. It turns 360°, tilts from 12° to 75° and zooms from 6 to 45 m by
drag, pinch, wheel or Q/E, comma and period, with R or a "Reset kamera" button to go back. Movement follows the camera,
and the camera never goes into a building or below the ground (camera collision with heights). Every scene was audited
from every side and fixed: roofs closed from below, the boat's bulwarks given an inside, a natural boundary of shrubs and
trees on every land side, the ground and sea continued past the old edge, hills on the horizon, a gradient sky and a
two-sided "Game segera hadir" board. The first view of every province stays as before (pixel comparison against `main`).
The concept film's scene 8 wordmark is solid cream #FEF3E2. Every budget holds in the A/B against `main` (one sample
explained in 8.2), axe finds 0 violations, both production builds pass. **The phase is complete**; nothing was pushed.

## 2. Git

| Repo | Branch | Base | Commits |
|---|---|---|---|
| nusantara-play-fe | `phase-34-village-camera` | `main` `4c44134` (= `origin/main`; the local `main` was fast-forwarded from `dd8fe4b`, local only) | `714323c` step 1 orbit camera · `c5ae8f1` step 2 camera collision · `90c1296` step 3 shared engine · `f79c557` Sumatera Selatan · `91f1016` Aceh · `20964f3` Kepulauan Riau · `0137cd8` Jawa Tengah · `0e7afc1` Sulawesi Selatan · `c3f6259` every province has surroundings (test) · `01cffa2` step 4 scene 8 wordmark · `af11cb5` step 5 perf: boundary culled per sector, sky skipped · `2f8b567` step 5 perf: exact sky check · `45d93d1` step 6 CLAUDE.md |
| nusantara-play-be | `phase-34-village-camera` | `main` `0b24bdd` | `645b7fe` step 0 preflight, plan, baseline · step 6 commit: CLAUDE.md + this report (hash in the final message) |

`git diff --stat main..HEAD` (frontend): 36 files changed, about 3,030 insertions, 92 deletions (code and tests 35 files,
2,936 / 88, plus CLAUDE.md). Backend: `CLAUDE.md`, `docs/phase-reports/phase-34.md`.

## 3. Changes

Frontend, new:
- `lib/jelajah/engine/orbit.ts`: orbit limits (the contract for the next phases), state, drag/zoom/keys/reset, damping, camera position turned by the yaw, movement relative to the camera.
- `lib/jelajah/engine/orbit-gesture.ts`: pointer gestures (movement threshold, left/right drag, pinch, wheel; a tap is never a drag).
- `lib/jelajah/engine/orbit-hint.ts`: the one-time hint "Geser layar untuk melihat sekeliling" (storage in try/catch).
- `lib/jelajah/engine/camera-collision.ts`: solids with heights from the scene data, ray test, rising over obstacles, the camera area's walls.
- `lib/jelajah/engine/surroundings.ts`: boundary planting generator, horizon hills, camera area, sky colours, the first-view rule.
- `lib/jelajah/three/surroundings.ts`: the merged mesh of the extended ground and the hills; the sky dome geometry.
- `lib/jelajah/three/game-soon-text.ts`: the two-sided "Game segera hadir" text (moved out of the component so it can be tested).
- `lib/jelajah/concept/wordmark.ts`: scene 8 wordmark colour, halo and the backdrop numbers for the contrast test.
- `components/jelajah/CameraResetButton.tsx`: "Reset kamera" (44 px, compass that keeps pointing north).
- Tests: `orbit`, `orbit-gesture`, `orbit-ui`, `camera-collision`, `surroundings`, `concept-wordmark`, and `fingerprint-helpers.ts` (shared hashing; `withoutSoffits`).

Frontend, changed:
- `components/jelajah/three/VillageScene3D.tsx`: orbit camera, keys (context-sensitive E), canvas pointer hook, collision, sky, sector-culled boundary, sign fade, two-sided board, test hook `window.__nlVillage`.
- `components/jelajah/ProvinceExperience.tsx`: orbit state, reset button, orbit hint.
- `lib/jelajah/engine/camera.ts` (`introView`), `input.ts` (comment), `sign-text.ts` (`SIGN_FADE`).
- `lib/jelajah/three/village-geometry.ts`, `house-roofs.ts`, `structures.ts`: roof undersides (soffits), the boat's inner bulwarks, `addMountain` exported.
- `lib/jelajah/scenes/types.ts` (`SurroundingsDef`) and the five scene files (surroundings data, comments).
- `components/brand/Logotype.tsx` + `app/globals.css`: variant `cream`. `components/jelajah/concept/scenes/MulaiScene.tsx`: scene 8 uses it with the halo.
- Tests: `sumatera-selatan-identity`, `province-identity` (Phase 34 fingerprints with reasons), `camera-collision` additions.
- `CLAUDE.md`: new "Village camera (Phase 34)" section, notes in the Phase 12, Phase 22, Concept video and Visual identity sections; shared sections synced.

Backend: `CLAUDE.md` (shared sections: Current direction bullet, Decisions log, lint baseline), this report.

## 4. Decisions

- **Owner decisions asked at step 0**: (1) E interacts while a "Lihat" / "Main …" prompt is shown and otherwise turns the
  camera; a turn started with E stays a turn (key repeats never interact); comma and period always turn, Enter on the
  canvas still interacts. (2) The sky looks the same in the light and dark site theme, as the villages always did.
- **Default view = Phase 12**: yaw 0, pitch 40° and zoom 1 reproduce the old camera exactly (tested), and the camera
  keeps the player's chest in the lower third at every angle (the Phase 12 framing turned by the yaw).
- **"Look where you drag"**: dragging right turns the view right, dragging down looks more from above.
- **No tap-to-move**: there was none, so none was added. No 3D object was ever clickable, so a drag cannot press a stand;
  the click that ends a drag is still swallowed.
- **Hint text**: the brief's sentence plus a short second line (touch: one finger turns, two fingers zoom; desktop: drag
  or Q / E, wheel, R). It closes on "Mengerti" or the first camera turn, and appears after the existing controls hint.
- **Camera collision model**: prisms with heights plus cones, with one hard rule: up to the chest a solid is never wider
  than the player's collider (otherwise the player could stand inside it and the camera could not avoid it). Tree
  canopies are left out on purpose (the camera may pass through leaves; the silhouette shows the player).
- **Camera area**: the camera may go 4 m beyond the walkable area (more where the first-view camera stands), walled on
  the planted sides, so it looks at the boundary from inside the village and never sits in a hedge.
- **First-view rule**: nothing generated for the surroundings may show in the first view of any viewport shape (the
  generator drops it; tested independently). The south boundary therefore starts behind the first-view camera.
- **Lighting unchanged**: the ambient light (1.45) already lights every back face to about 58 % of the sunlit side; no
  face is black from any side (checked in the audit screenshots), so a fill light would only have cost time.
- **Scene 8 halo**: solid cream on the lightest spot of the backdrop (a ray over the gradient's centre) is 2.78:1, below
  3:1 for large text. The wordmark keeps the exact colour and gets a soft brand-brown text-shadow: 4.31:1 at every glyph
  edge. See question 10.1.
- **Stand signs fade** out when the camera comes closer than 9 m (gone at 5 m): otherwise a sign right in front of the
  orbit camera covered the screen. In the first view every sign is farther away (tested).
- **Performance fixes found by the A/B** (`af11cb5`, `2f8b567`): the boundary is static, instanced per 16 sectors and
  model, so frustum culling skips sectors out of view, and the sky dome is drawn only when the top of the view reaches the
  horizon or meets the ground beyond the far plane. The first version cost +21 % frame time.

## 5. Deviations

- **Tap-to-move**: not present before, not added (the brief said "if it exists").
- **Recordings are `.webm` only**: there is no ffmpeg under `D:/tools/ffmpeg` (the folder does not exist), so no `.mp4`.
- **Axe**: run once the entry toasts have closed. With a toast on screen, axe reports the pre-existing contrast of the
  simulated reward toast ("+25 XP", #008a2e on #ecfdf3, 4.25:1), identical on `main` and not part of this phase; see 9 and 10.2.
- **A/B sample**: one Jawa Tengah desktop lite branch sample (3.2 fps) fell under a burst of machine load. It is kept in
  the table and explained, with a separate re-check (8.2).
- **Leftover folder**: `D:/dev-cache/tmp/phase-34/main-wt` (the `main` worktree of the A/B). Git no longer tracks it
  (`git worktree remove` hit a locked file in its `node_modules`, as in Phases 28 and 30); it is safe to delete.

## 6. Verification

| Command / check | Result |
|---|---|
| `npx vitest run` (frontend, full, final code) | exit 0, **113 files, 1512 tests passed**, 0 failed, 0 skipped |
| `npx tsc --noEmit -p .` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = the Phase 33 baseline**; all 34 new and touched source and test files: 0 problems (`eslint` exit 0) |
| `pnpm check:jelajah` | exit 0: every province 2 asset files, 195.6 KB (limit 8 MB); textures ≤ 1024 px |
| `pnpm build` supabase mode (local harness env) | exit 0 |
| `pnpm build` with `NEXT_PUBLIC_AUTH_MODE=local`, `BACKEND_ORIGIN=http://localhost:3002` | exit 0; no client chunk contains "supabase" |
| axe-core WCAG 2.0/2.1 A + AA, every `/jelajah/[provinsi]`, 390x844 and 1440x900, light and dark, full and 2d, hints shown and seen | **0 violations in 80 runs** (orbit hint present in its 20 runs, reset button in all 40 3D runs); best-practice: none |
| First view vs `main` (pixel comparison of the canvas, reduced motion, 3 viewports × 2 tiers × 5 provinces) | 0.14 to 0.81 % of pixels differ (> 8/255): the new reset button, the player's outline (idle animation phase), anti-aliasing. Two captures differed more: a "+25 XP" toast in one capture (Sumatera Selatan phone full, 11.8 %) and a blank canvas in two consecutive captures late in a 60-context browser session (Sulawesi Selatan 844x390, 82 %); redone in a fresh browser: 0.43 to 0.59 %. |
| Real input (dev server): mouse drag left/right button, wheel, Q held, R, compass, W after a 90° turn, touch tap / one-finger drag / pinch (CDP) | All as specified (tap: no change; W at yaw −90° moved +4.2 m east) |
| Disk | before: C: 15 GB, D: 336 GB free; after: C: 14 GB, D: 336 GB free |

Backend: only CLAUDE.md and this report changed (no code).

## 7. Manual checks

For the boss, on a phone (Android Chrome) and on a laptop, in EACH of the five provinces (`/jelajah` → a "★ Desa"
marker → Masuk):

1. **First view**: it looks like before (player in the lower third, stands and signs in view). New: a round compass
   button under "Tampilan".
2. **Hint**: on the first visit, after the controls hint ("Mengerti"), "Geser layar untuk melihat sekeliling" appears
   once; it goes away with "Mengerti" or as soon as you turn the camera.
3. **Turn 360°**: phone: drag one finger on the scene (not on the joystick); laptop: drag with the left or right mouse
   button, or hold Q / E (or comma / period). The camera circles the character smoothly; the compass needle keeps
   pointing north.
4. **Look up and down, zoom**: drag up and down; pinch with two fingers or use the mouse wheel. It stops at a low view
   (horizon and sky visible) and a high view, and between near and far.
5. **Walk**: the joystick or W A S D moves the character in the direction the camera looks; the character turns that way.
6. **Behind the houses**: walk around a house and turn the camera to its back and its sides: walls, stilts, roofs and
   their undersides are solid, nothing is missing or see-through.
7. **Against a wall**: stand right next to a house or stand, turn the camera towards it: the camera moves in front of
   the wall or rises over the roof; it never shows the inside of a house and never cuts the character's head.
8. **Edges**: walk to every edge and look outwards: shrubs and trees (or the river / the sea) all around, hills in the
   haze, a light sky; the edge of the world is never visible. You still cannot walk out of the village.
9. **Signs**: stand signs are readable from every side (never mirrored). In Aceh, look at the "Game segera hadir" board
   from behind: the text reads correctly there too.
10. **Interaction from any angle**: near a stand "Lihat" (or E) still opens it, near a pavilion "Main …" still opens the
    game, whatever the camera angle. Dragging on the scene never opens anything.
11. **Reset**: tap the compass button (or press R): the camera glides back to the first view.
12. **Concept film scene 8**: open `/jelajah?concept=1`, wait for the end (or skip to it): "Nusantara Legacy" above
    "Mulai Menjelajah" is solid cream, no gradient, with a soft dark glow. With "reduce motion" on in the phone's
    settings, the last still shows the same.
13. Optional on a real phone: add `?debug=1` to a province URL to see fps, draw calls and triangles while turning.

Screenshots: `D:/dev-cache/screens/phase-34/<province>/<viewport>-<tier>-<n>-<view>.png` (180: front, left, back,
right, high, low × full and lite × 390x844, 844x390, 1440x900); recordings:
`D:/dev-cache/screens/phase-34/recordings/<province>-orbit.webm` (a full 360° turn with the period key, then R).

## 8. Findings

**8.1 Scene audit (before the fixes, every province, four directions, low and high pitch; `D:/dev-cache/tmp/phase-34/audit-before/`)**

| Finding | Provinces | Fix |
|---|---|---|
| Nothing beyond the walkable area to the south (empty meadow into the fog; the entrance path ran into nothing); sides partly open | all five | Boundary planting (hedge + two tree rows), camera area walls, hills on the horizon |
| Ground and sea end at ±80 m: the world's edge shows at a low pitch (and already showed as a band at the top of portrait phones in the sea provinces) | all five (most visible in Kepulauan Riau and Sulawesi Selatan) | Extended ground / river / sea out to 320 m (one merged mesh) |
| No sky: a flat colour above the horizon at a low pitch | all five | Gradient sky dome in the fog colour → lighter towards the cream zenith |
| Roofs open from below (houses, stands, pavilion, pendopo, open hall) | all five | Downward soffits (invisible from above) |
| The boat's bulwarks have no inside | Sulawesi Selatan | Inner bulwark faces |
| "Game segera hadir" text invisible from behind | Aceh | Two-sided text (back turned, not mirrored) |
| Stand signs cover the screen when the camera is close | all five | Fade within 9 to 5 m |
| Camera could sit against the boat's sails | Sulawesi Selatan | The rig and the bowsprit are camera solids |
| Back faces: lit by the ambient light (about 58 % of the sunlit side), never black | all five | none needed |
| Floating parts, inside-out faces | none found | – |

**8.2 A/B performance** (production builds, `main` (:3102, worktree) and the branch (:3101) interleaved in ONE session,
headless Chrome + SwiftShader, CPU 4x, `?debug=1`, per sample 4 s standing + 4 s walking after the entry glide, 3 rounds;
absolute fps reflect this machine with software rendering, not phones). Budgets: full frame time ≤ +15 %, lite fps ≥
`main` − 10 %.

| Province | Viewport | Tier | `main` fps (samples) | branch fps (samples) | change | budget | draw calls | triangles |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr 2 | full | 8.2 (8.6, 7.8, 8.1) | 8.3 (9.4, 7.9, 7.7) | -2.0 % frame time | ✔ | 42 → 43 | 18.4k → 19.1k |
| sumatera-selatan | phone 390x844 dpr 2 | lite | 13.5 (13.5, 13.4, 13.5) | 13.1 (13.1, 13.1, 13) | -3.0 % fps | ✔ | 34 → 35 | 10.1k → 10.8k |
| sumatera-selatan | desktop 1440x900 | full | 6.7 (6.8, 6.7, 6.6) | 6.5 (6.5, 6.6, 6.4) | +3.1 % frame time | ✔ | 45 → 46 | 18.7k → 19.4k |
| sumatera-selatan | desktop 1440x900 | lite | 8.6 (8.7, 8.7, 8.4) | 8.4 (8.4, 8.4, 8.4) | -2.3 % fps | ✔ | 37 → 38 | 10.3k → 11.1k |
| aceh | phone 390x844 dpr 2 | full | 8.2 (8.3, 8.3, 8.1) | 8.4 (8, 8.2, 9) | -2.0 % frame time | ✔ | 32 → 34 | 17.3k → 18.1k |
| aceh | phone 390x844 dpr 2 | lite | 15.3 (15.3, 15.3, 15.2) | 14.8 (14.8, 14.9, 14.8) | -2.8 % fps | ✔ | 26 → 28 | 9.5k → 10.2k |
| aceh | desktop 1440x900 | full | 6.9 (7.2, 6.6, 6.8) | 6.6 (6.6, 6.5, 6.6) | +4.6 % frame time | ✔ | 33 → 35 | 17.4k → 18.1k |
| aceh | desktop 1440x900 | lite | 8.7 (8.4, 8.8, 8.8) | 8.4 (8.3, 8.3, 8.5) | -3.5 % fps | ✔ | 27 → 29 | 9.6k → 10.3k |
| kepulauan-riau | phone 390x844 dpr 2 | full | 8.5 (8.4, 8.5, 8.5) | 8.1 (8.2, 8.1, 8.1) | +4.1 % frame time | ✔ | 31 → 32 | 15.7k → 16.3k |
| kepulauan-riau | phone 390x844 dpr 2 | lite | 14.0 (13.9, 13.8, 14.2) | 13.2 (13.1, 13.3, 13.3) | -5.3 % fps | ✔ | 23 → 24 | 9.6k → 10.1k |
| kepulauan-riau | desktop 1440x900 | full | 6.7 (6.6, 6.8, 6.7) | 6.6 (6.6, 6.6, 6.7) | +1.0 % frame time | ✔ | 34 → 35 | 16k → 16.5k |
| kepulauan-riau | desktop 1440x900 | lite | 8.6 (8.6, 8.6, 8.6) | 8.3 (8.1, 8.4, 8.4) | -3.5 % fps | ✔ | 26 → 27 | 9.8k → 10.4k |
| jawa-tengah | phone 390x844 dpr 2 | full | 7.5 (7.8, 7.3, 7.5) | 7.1 (7.1, 7.1, 7.2) | +5.6 % frame time | ✔ | 28 → 29 | 17.6k → 18.3k |
| jawa-tengah | phone 390x844 dpr 2 | lite | 13.4 (12.2, 14, 13.9) | 12.7 (12.2, 12.1, 13.7) | -5.2 % fps | ✔ | 21 → 22 | 10.2k → 10.9k |
| jawa-tengah | desktop 1440x900 | full | 6.2 (7.2, 6.3, 5.2) | 6.5 (6.2, 6.8, 6.5) | -4.1 % frame time | ✔ | 29 → 30 | 17.6k → 18.4k |
| jawa-tengah | desktop 1440x900 | lite | 8.2 (7.3, 9.1, 8.3) | 7.0 (**3.2**, 8.9, 8.9) | -15.0 % fps (mean) | see below | 23 → 24 | 10.3k → 11k |
| sulawesi-selatan | phone 390x844 dpr 2 | full | 10.2 (10.1, 10.2, 10.2) | 9.9 (9.9, 9.9, 10) | +2.3 % frame time | ✔ | 29 → 30 | 13.9k → 14.6k |
| sulawesi-selatan | phone 390x844 dpr 2 | lite | 15.9 (15.8, 16.1, 15.7) | 15.3 (15.3, 15.3, 15.4) | -3.4 % fps | ✔ | 23 → 24 | 8.3k → 9k |
| sulawesi-selatan | desktop 1440x900 | full | 7.6 (7.5, 7.6, 7.7) | 7.4 (7.4, 7.4, 7.5) | +2.2 % frame time | ✔ | 32 → 33 | 14.2k → 14.9k |
| sulawesi-selatan | desktop 1440x900 | lite | 9.5 (9.5, 9.5, 9.6) | 9.3 (9.2, 9.4, 9.4) | -2.1 % fps | ✔ | 26 → 27 | 8.7k → 9.3k |

Jawa Tengah desktop lite: one branch sample (3.2 fps) fell under a burst of machine load; in the same minutes `main`
swung between 5.2 and 9.1 fps for this province. The other two branch samples (8.9, 8.9) are faster than `main`'s
(9.1, 8.3, median 8.3). A separate interleaved re-check of Jawa Tengah (under heavier background load, all numbers lower)
measured desktop lite branch 5.8 vs `main` 5.2 fps (faster), phone lite +6.0 %, full −5.9 % / +0.9 % frame time. Read
together: within budget.

History of this measurement (honest record): the first branch build cost **+21 % frame time** (Sumatera Selatan phone
full). The boundary was in the scene-wide instanced meshes (never culled, palms animated) and the sky dome was rasterised
every frame; fixed in `af11cb5`. A second run still showed −10 to −11 % fps on phones in the four provinces with a long
fog: the sky check was too conservative there; fixed in `2f8b567`. The table above is the third full run on the final
build.

**Draw calls and triangles in orbit views** (final build, 1440x900, at the spawn; first view / looking back at a low pitch /
looking west at a low pitch / high view):

| Province | full | lite |
|---|---|---|
| sumatera-selatan | 46/19.4k · 61/25.4k · 63/24.5k · 45/20.3k | 38/11.1k · 45/14.3k · 49/14.1k · 34/11.1k |
| aceh | 35/18.1k · 55/23.2k · 56/22.8k · 35/18.1k | 29/10.3k · 40/12.9k · 43/13.2k · 28/10.1k |
| kepulauan-riau | 35/16.5k · 61/24.4k · 56/21.8k · 33/16.3k | 27/10.4k · 45/13.9k · 41/13k · 24/10.1k |
| jawa-tengah | 30/18.4k · 50/23.9k · 47/24k · 30/19.6k | 24/11k · 37/14.1k · 33/14.5k · 21/11.3k |
| sulawesi-selatan | 33/14.9k · 58/20.9k · 51/19.8k · 32/14.3k | 27/9.3k · 47/12.7k · 42/11.9k · 26/8.7k |

All far under the budget (100 draw calls, 100k triangles).

**JS**: `/jelajah/[provinsi]` (gzip of the build's own static files the page loads): phone 600.1 → 608.7 KB, desktop
607.1 → 615.7 KB: **+8.6 KB** (budget 10 KB).

**8.3 Fingerprints** (only intentional changes; every province listed):

| Province | `village` | `scene` | water, colliders, framing points |
|---|---|---|---|
| Sumatera Selatan | changed: roof undersides (20 soffit triangles) | changed: `surroundings` data | unchanged |
| Aceh | changed: roof undersides | changed: `surroundings` data | unchanged |
| Kepulauan Riau | changed: roof undersides | changed: `surroundings` data | unchanged |
| Jawa Tengah | changed: roof undersides | changed: `surroundings` data | unchanged |
| Sulawesi Selatan | changed: roof undersides and the boat's inner bulwarks | changed: `surroundings` data | unchanged |

For every province the village mesh without the Phase 34 faces hashes exactly to the old fingerprint (tested), so
nothing else in it moved.

**8.4 Scene 8 contrast**: #FEF3E2 on the gradient's centre #D4621A 3.44:1; on the lightest spot (a ray and a kawung
line over the centre) 2.78:1; at a glyph edge with the halo 4.31:1 (large text, ≥ 3:1). Screenshots of scene 8 (motion
and still, desktop, phone, landscape): `D:/dev-cache/tmp/phase-34/film8/`.

**8.5 Parameters for parts 2 and 3**: frontend CLAUDE.md "Village camera (Phase 34)": `ORBIT_LIMITS`,
`CAMERA_TARGET_HEIGHT`, `MIN_CAMERA_DISTANCE`, `HOUSE_ROOF_OVERHANG` / `houseSolids()`, the chest-width rule, the
first-view rule and the camera area.

## 9. Out-of-scope observations

- **Reward toast contrast** (pre-existing, also on `main`): the simulated "+25 XP / Masuk desa …" success toast uses
  sonner's rich colours (#008a2e on #ecfdf3, 4.25:1, needs 4.5:1). Axe flags it while it is on screen (every province
  entry). Fixing it changes the site-wide toast colours.
- **Bounds clamp vs colliders** (pre-existing): at the edge of the walkable rectangle `resolveMove` clamps after pushing
  out, so the player can end up overlapping a collider that touches the edge (a river-bank palm in Sumatera Selatan and
  Jawa Tengah, the stern of the boat and a house at the east edge in Sulawesi Selatan). Harmless, but visible as the
  character standing in a trunk.
- **Landscape phones**: the "PROT … sedang dalam proses kurasi" banner covers a large part of the village at 844x390
  (closable; local data has no PROT in four provinces).
- Stopping a background `npx next dev` with the task tool left the Next server running (it held the port); the
  scratch scripts now stop servers by port.

## 10. Open questions

1. **Scene 8 halo**: is the soft dark glow behind the cream wordmark acceptable? Without it the wordmark is below 3:1
   where a light ray crosses it (2.78:1). The alternative is to dim the rays behind the wordmark.
2. **Reward toast contrast** (section 9): fix the green success toast colours (site-wide) in a later phase?
3. **Boundary look**: the boundary uses the existing CC0 Nature Kit trees and shrubs. Should the design team's rumah adat
   phase (part 2) also bring fences or gates of its own for the village edge?
4. **Real devices**: the A/B ran on software rendering; please try the orbit on a mid-range Android phone with `?debug=1`.

## 11. Ready for next phase?

Yes. Part 2 (new rumah adat) can replace `addHouse` / `GABLE_STYLES` and `houseSolids()` within the parameters in
"Village camera (Phase 34)"; part 3 (new character) can replace the player model and adjust `CAMERA_TARGET_HEIGHT`. The
design material for both is still untracked in the frontend (`docs/design/Rumah Adat/`, the art-style PDF).
