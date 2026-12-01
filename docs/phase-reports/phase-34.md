# Phase 34: Village revision part 1: free 360° camera, scenes from every side, scene 8 wordmark colour

> Draft written at step 0 (preflight, plan, A/B baseline). The final report replaces this file at step 6.

## 0. Preflight (step 0)

- Branches: `phase-34-village-camera` in both repos. Backend from `main` `0b24bdd` (= `origin/main`). Frontend: the
  local `main` was 11 commits behind `origin/main` (Phase 33 was merged on GitHub as PR #30); fast-forwarded to
  `origin/main` `4c44134` (local only, nothing pushed), then branched.
- Every earlier phase branch is in `main` in both repos (checked with `git merge-base --is-ancestor` for every local
  `phase-*` branch; frontend `phase-33-hardening-cleanup` is in `origin/main`, the local `main` simply had not been
  updated). Nothing to stop for.
- Disk: C: 15 GB free, D: 336 GB free.
- Untracked in the frontend before the phase (not touched, not committed): `docs/design/Rumah Adat/` and
  `docs/design/1-4_Rekomendasi Konsep Art Style Karakter.pdf` (material for the next two phases; the brief names them
  `docs/design/rumah-adat/` and `docs/design/karakter/`).

### Owner decisions asked at step 0

1. **E key**: the brief makes E both a rotate key (Q/E) and the interaction key. Decision: E interacts while a
   "Lihat" / "Main …" prompt is shown, otherwise Q/E rotate; a turn started with E stays a turn (key repeats never
   interact); comma/period always rotate; Enter on the canvas still interacts.
2. **Sky and theme**: the villages look the same in the light and dark site theme today. Decision: one daylight sky
   per province, identical in both themes (horizon = the province's fog colour, zenith a lighter tone towards the
   site's cream).

### What the code does today (read before planning)

- Camera (`lib/jelajah/engine/camera.ts`): fixed 40° pitch, never rotates, looks north; `frameCamera` picks fov and
  distance per aspect; entry glide on the full tier. Written in `VillageScene3D` `Player` `useFrame`.
- Movement (`lib/jelajah/engine/input.ts`): joystick (DOM, touch screens) + WASD/arrows; forward is world north. There
  is **no tap-to-move**.
- Interaction: proximity only (`nearestTarget`), E / Enter on the canvas / the DOM "Lihat" and "Main …" buttons. No 3D
  object is clickable, so a drag on the canvas cannot press a stand.
- Colliders (`collision.ts`): 2D circles and turned boxes, the walkable rectangle; no heights.
- Scene: one merged vertex-coloured mesh (ground, houses, stands, pavilions, structures), water, one InstancedMesh per
  Nature Kit model, blob shadows, sign sprites (already billboards, never mirrored), the "Game segera hadir" text as ONE
  front-facing plane (Aceh), one directional + one ambient light, fog to the scene background colour, no sky.
- Built for one view, found by reading the geometry: roof skirts and slopes (houses, stands, pavilions, pendopo, open
  hall) are one-sided quads with no underside, so from a low angle the roof is hollow; the boat's bulwarks have no
  inner face; every province has frame trees only north/east/west ("none on the south (camera) side"); the ground and
  the sea end at ±80 m, which the fixed camera hid but a low pitch shows; the "Game segera hadir" text is invisible from
  behind (the plane is culled, only the wooden back shows).

### Plan (files)

- Step 1 (orbit camera): new `lib/jelajah/engine/orbit.ts` (limits, state, drag/zoom/keys/reset, damping, camera
  position, movement relative to the yaw), `lib/jelajah/engine/orbit-gesture.ts` (pointer gestures with a threshold,
  pinch, wheel), `lib/jelajah/engine/orbit-hint.ts`, `components/jelajah/CameraResetButton.tsx`; changed
  `VillageScene3D.tsx` (Player: orbit, keys, canvas pointer hook), `ProvinceExperience.tsx` (orbit state, reset button,
  hint), `camera.ts` (`introView`); tests `orbit`, `orbit-gesture`, `orbit-ui`.
- Step 2 (collision): new `lib/jelajah/engine/camera-collision.ts` (solids with heights from the scene data, ray test,
  rise over obstacles); `VillageScene3D.tsx`; test `camera-collision`.
- Step 3 (scenes, one commit per province): `village-geometry.ts` / `house-roofs.ts` / `structures.ts` (undersides,
  inner faces), a new surroundings builder (boundary planting from scene data, outer ground, distant hills, sky dome),
  two-sided "Game segera hadir" board, fill light; scene data files; fingerprint test updates with reasons.
- Step 4: concept film scene 8 wordmark (`MulaiScene.tsx`, `Logotype`), contrast test.
- Steps 5 and 6: verification, A/B, screenshots, recordings, CLAUDE.md, this report.

### A/B baseline (`main` only, step 0)

Production build of `main` (worktree `D:/dev-cache/tmp/phase-34/main-wt`) on :3102, local backend on :3002 (dev DB),
the Phase 19 fake Supabase on :54329, headless Chrome + SwiftShader, CPU 4x, `?debug=1`; per sample 4 s standing + 4 s
walking (W held) after the entry glide; 2 samples. Absolute fps reflect this machine with software rendering, not
phones. JS = gzip of the build's own `.next/static` scripts the page loads.

| Province | Viewport | Tier | fps (samples) | draw calls | triangles | JS KB gz |
|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 | full | 9.9 (9.6, 10.2) | 42 | 18.4k | 600.1 |
| sumatera-selatan | phone 390x844 | lite | 15.1 (15.2, 15.1) | 34 | 10.1k | 600.1 |
| sumatera-selatan | desktop 1440x900 | full | 8.1 (7.7, 8.4) | 45 | 18.7k | 607.1 |
| sumatera-selatan | desktop 1440x900 | lite | 10.3 (10, 10.5) | 37 | 10.3k | 607.1 |
| aceh | phone 390x844 | full | 10.3 (10.2, 10.5) | 32 | 17.3k | 600.1 |
| aceh | phone 390x844 | lite | 16.7 (16.6, 16.8) | 26 | 9.5k | 600.1 |
| aceh | desktop 1440x900 | full | 8.2 (8.2, 8.2) | 33 | 17.4k | 607.1 |
| aceh | desktop 1440x900 | lite | 10.4 (10.5, 10.3) | 27 | 9.6k | 607.1 |
| kepulauan-riau | phone 390x844 | full | 9.8 (9.9, 9.7) | 31 | 15.7k | 600.1 |
| kepulauan-riau | phone 390x844 | lite | 15.3 (15.4, 15.1) | 23 | 9.6k | 600.1 |
| kepulauan-riau | desktop 1440x900 | full | 7.4 (7.6, 7.3) | 34 | 16k | 607.1 |
| kepulauan-riau | desktop 1440x900 | lite | 9.6 (9.6, 9.7) | 26 | 9.8k | 607.1 |
| jawa-tengah | phone 390x844 | full | 7.9 (8.2, 7.7) | 28 | 17.6k | 600.1 |
| jawa-tengah | phone 390x844 | lite | 13.6 (13.4, 13.7) | 21 | 10.2k | 600.1 |
| jawa-tengah | desktop 1440x900 | full | 7.3 (7.3, 7.4) | 29 | 17.6k | 607.1 |
| jawa-tengah | desktop 1440x900 | lite | 8.4 (8.7, 8.2) | 23 | 10.3k | 607.1 |
| sulawesi-selatan | phone 390x844 | full | 8.9 (8.9, 9) | 29 | 13.9k | 600.1 |
| sulawesi-selatan | phone 390x844 | lite | 14.3 (13.9, 14.6) | 23 | 8.3k | 600.1 |
| sulawesi-selatan | desktop 1440x900 | full | 6.8 (6.9, 6.8) | 32 | 14.2k | 607.1 |
| sulawesi-selatan | desktop 1440x900 | lite | 8.6 (8.7, 8.6) | 26 | 8.7k | 607.1 |

The budgets are checked in step 5 with `main` and the branch interleaved in ONE session (this baseline is context).
