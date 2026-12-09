# Phase 44: White stripes on house floors (coplanar surfaces)

## 1. Summary

The stripes on the Joglo veranda floor in `/jelajah/jawa-tengah` came from two surfaces in exactly the same plane:
the cream body of the Joglo plinth and its dark top band both had their top face at the floor height. Which one the GPU
showed depended on its rounding. SwiftShader showed clean cream; the NVIDIA (Vulkan) and Intel (D3D11) renderers on
this machine showed a dark floor with regular light rows, which matches the user's report. This is not shadow acne:
the villages have no shadow maps.

The band is now a frame round the body. The floor is cream as in the design reference, with the dark band as an edge
line. A new scanner found every other coplanar pair in the five villages (houses, gates, warung, courts, the gasing
arena, the bugis steps), and each was separated or removed. The blob shadows now sit 4 mm or more above every ground
layer. A new test fails, naming the parts, if any village gets a coplanar surface again.

After the fix all four renderers show the same veranda floor, and frame time is unchanged within noise. The phase is
complete.

## 2. Git

Nothing pushed.

**nusantara-play-fe**: branch `phase-44-floor-stripes` from `main` 397fb70.
- 7309a5c fix(jelajah): no coplanar surfaces in the villages (Joglo floor stripes)
- 1b91a40 docs: Phase 44 depth and coplanar surfaces rule

`git diff --stat 397fb70`:

```
 CLAUDE.md                                       |  41 ++++-
 components/jelajah/three/VillageScene3D.tsx     |   9 +-
 lib/jelajah/engine/court.ts                     |   3 +-
 lib/jelajah/engine/depth-layers.ts              |  30 ++++
 lib/jelajah/engine/engklek-court.ts             |   3 +-
 lib/jelajah/engine/spot-sign.ts                 |   5 +-
 lib/jelajah/three/mesh-builder.ts               |  12 ++
 lib/jelajah/three/rumah-adat/belah-bubung.ts    |  22 ++-
 lib/jelajah/three/rumah-adat/gate.ts            |   7 +-
 lib/jelajah/three/rumah-adat/joglo.ts           |   3 +-
 lib/jelajah/three/rumah-adat/krong-bade.ts      |  11 +-
 lib/jelajah/three/rumah-adat/parts.ts           |  25 ++-
 lib/jelajah/three/rumah-adat/rumah-limas.ts     |   7 +-
 lib/jelajah/three/structures.ts                 |   5 +-
 lib/jelajah/three/village-geometry.ts           |  56 +++++--
 tests/jelajah/coplanar-helpers.ts               | 196 ++++++++++++++++++++++++
 tests/jelajah/coplanar-surfaces.test.ts         | 155 +++++++++++++++++++
 tests/jelajah/province-identity.test.ts         |  36 ++++-
 tests/jelajah/sumatera-selatan-identity.test.ts |  10 +-
 tests/jelajah/village-light-identity.test.ts    |  18 ++-
 20 files changed, 601 insertions(+), 53 deletions(-)
```

**nusantara-play-be**: branch `phase-44-floor-stripes` from `main` 1e5a859.
- 24ce070 docs: Phase 44 step 0 (floor stripes: cause and evidence)
- 6e4b7e8 docs: Phase 44 step 1 (fix summary)
- the Step 3 commit (CLAUDE.md and this report)

The BE diff touches only `CLAUDE.md` and `docs/phase-reports/phase-44.md`.

## 3. Changes

### Frontend: geometry

| File | Change |
|---|---|
| `lib/jelajah/three/rumah-adat/parts.ts` | `plinth()`: the top band is now a frame of 4 boxes round the body, no longer a slab over it. **This is the floor fix**: it covers the 3 Joglo houses and the Joglo gate. Also: masonry stair scroll height 0.85 → 0.9; wooden stair newel posts 0.1 → 0.11; the plain balustrade panel stops 1 cm short of both posts; turned balusters 0.11 → 0.09. |
| `.../rumah-adat/joglo.ts` | Corner posts are `wh − 0.01` tall, so their ends no longer share a plane with the wall box. |
| `.../rumah-adat/belah-bubung.ts` | Piers `fh − 0.08`, and the base body 2 cm taller so it reaches into the slab. Corner posts `wh − 0.01`. Door 2.5 cm proud. Veranda posts now stand on the slab. Gable wall starts 5 cm lower. Ridge beam ends ±(AE + 0.08). |
| `.../rumah-adat/krong-bade.ts` | Front posts near the door start above the door frame. Door 5 cm deep and 5 mm proud. Gable walls 1 cm inside. |
| `.../rumah-adat/rumah-limas.ts` | Door centre at `fh + 1.01`. Side balustrades start 5 cm behind the front. |
| `.../rumah-adat/gate.ts` | Limas cap sits 3 cm under the pillar top. Belah Bubung top beam ±(SX + 0.02). Krong Bade scallops start at ±(SX − 0.42). |
| `lib/jelajah/three/village-geometry.ts` | `part()` labels for the scanner. Arena logs alternate 18 / 20 cm in height. Warung back wall is `W − 0.2` wide. Odd awning stripes are 0.6 mm thicker and 6 mm longer. Bugis steps are 1.24 m wide. |
| `lib/jelajah/three/mesh-builder.ts`, `structures.ts` | `Builder.part()` names the triangles of each part, so the test can report them. |
| `lib/jelajah/engine/court.ts`, `engklek-court.ts` | Court earth 0.02 → 0.024, off the plaza rim's plane (Sulawesi Selatan's court overlaps the rim). |
| `lib/jelajah/engine/spot-sign.ts` | The warung's back text plane 0.032 → 0.04 (it was 2 mm off its board, now 1 cm). The comment explains the offsets. |
| `lib/jelajah/engine/depth-layers.ts` (new) | `CAMERA_NEAR` 0.5, `BLOB_SHADOW_Y` 0.054 and `MIN_LAYER_OFFSET` 0.004, with the reasoning for each. |
| `components/jelajah/three/VillageScene3D.tsx` | Camera near and blob shadow heights come from `depth-layers.ts`. Static blobs 0.045 → 0.054 and the player blob 0.05 → 0.054: they were 3 mm above the arena disc and in the plane of the egrang border. |

### Frontend: tests and docs

| File | Change |
|---|---|
| `tests/jelajah/coplanar-helpers.ts` (new) | The scanner: same-facing triangles of different colour or material whose planes are close and whose areas overlap. |
| `tests/jelajah/coplanar-surfaces.test.ts` (new) | 14 tests. Every village, full and lite: the merged mesh, surroundings, water and sign planes. Also a `DECALS` allowlist with offsets, a stale-entry check, the blob heights, and a synthetic old-plinth case that must be found. |
| `tests/jelajah/province-identity.test.ts`, `sumatera-selatan-identity.test.ts`, `village-light-identity.test.ts` | New fingerprints, only for meshes that changed, each with its reason (section 8). |
| `CLAUDE.md` | New "Depth and coplanar surfaces (Phase 44)" rule. Also the Phase 44 direction bullet, the house checklist step, the lint baseline and the decisions log. |

### Backend

| File | Change |
|---|---|
| `CLAUDE.md` | The same shared sections as the frontend (identical text). |
| `docs/phase-reports/phase-44.md` | This report. |

## 4. Decisions

- **Camera near stays 0.5 m.** The orbit camera can be 0.5 m above the ground at a 12° pitch, so near can rise to about
  0.75 m at most. That shrinks the depth step by a factor of 0.67 and cannot fix exactly coplanar faces. Depth
  precision was never the cause.
  - Old and new values are the same: near 0.5 m, far max(140, fog end + 30) m.
  - Depth step: 0.05 mm at 20 m, 0.24 mm at 45 m, 0.76 mm at 80 m.
  - The constant moved to `CAMERA_NEAR` with this reasoning written next to it.
- **The floor is cream, as in the design reference.** The old dark-on-SwiftShader look was the bug, not the design.
- **Minimum gaps:**
  - surfaces facing the same way: 1.5 mm;
  - stacked flat surfaces: 2 cm;
  - intentional decals: 4 mm (5 times the depth step at the fog end);
  - blob shadows: 4 mm above every ground layer.
- **Hidden faces were removed where possible**: the frame plinth, parts that stop where others start, and different
  lengths for overlapping ends. Gaps were added only where a face is visible.
- **No polygonOffset.** Every decal could be lifted, so the allowlist uses real offsets only.
- **Downward faces lower than 0.5 m are ignored by the scanner.** The camera never goes below 0.5 m above the ground,
  so it never sees them.

## 5. Deviations

- **The ANGLE `gl` backend was not tested.** It gives no canvas in headless mode on this machine. The other four
  renderers were covered: SwiftShader, Vulkan on NVIDIA GTX 1050, D3D11 on Intel UHD 630, and "d3d9", which falls back
  to D3D11 WARP.
- **Camera near was not raised**: see section 4. Old and new values are the same.
- **No shadow tuning**: the villages have no shadow maps.
- **Step 0's report said "every deliberate offset ≥ 4 mm"; that was wrong.** The warung's back text plane was 2 mm off
  its board before the fix. It is now 1 cm, and the allowlist enforces at least 4 mm.

## 6. Verification

**Free space**: C: 6.8 GB and D: 335 GB before the phase; C: 7.0 GB and D: 335 GB after. All caches, builds and
screenshots went to D:.

| Check | Result |
|---|---|
| `pnpm test` (FE) | Exit 0: 160 files, **2301 passed**, 0 failed, 0 skipped. Includes the 14 new coplanar tests. |
| `pnpm exec tsc --noEmit` | Exit 0. |
| `pnpm lint` | `main` 32 errors / 61 warnings in 49 files; branch the same, with 0 files differing. Every touched and new file is clean. |
| `pnpm check:jelajah` | OK. |
| `pnpm build` (FE, branch) | Exit 0. |
| `npm run build` (BE) | Exit 0. |
| axe | 20 page states, **0 violations**: `/jelajah`, `/jelajah/jawa-tengah` and `/jelajah/kepulauan-riau`; full and 2d tiers; light and dark; 390x844 and 1440x900. |

**Screenshot matrix**: 480 screenshots, `main` and the branch, local production builds.
- 5 villages, with the house and gate views.
- 4 renderers: SwiftShader, Vulkan, D3D11 and D3D9/WARP.
- Light and dark, full and lite tiers.
- Files: `D:/dev-cache/screens/phase-44/matrix/`, analysis in `analysis.json`.

**Interleaved perf A/B**: `main` (:3102) against the branch (:3101), in the same session.
- Headless Chrome with SwiftShader at CPU 4x, 3 rounds.
- Two views: the first view (4 s standing + 4 s walking) and a view through a house.
- Results in section 8.

**Production contact**: 0 requests to api.nusantaralegacy.org in every run. The harness aborts and counts them. No
`.env` was read and no personal data was used.

## 7. Manual checks (on the PC that showed the stripes)

1. Open https://nusantaralegacy.org/jelajah/jawa-tengah once the branch is deployed, or its Vercel preview. Use the
   full tier ("Tampilan" → Penuh) in a desktop window, ideally 1920x1080.
2. From the spawn, walk west, to the left past the plaza, to the large Joglo: the rumah utama, about 16 m left of the
   plaza and slightly north.
3. Stop on the path in front of its stairs and press **R** to reset the camera to the default view (40° pitch).
4. Look at the veranda floor between the railings on both sides of the stairs.
   - It should be **plain cream**, with a thin dark-brown line along the plinth's top edge.
   - It should have **no** dark floor and **no** light horizontal rows.
5. Drag to orbit round the house and zoom in and out: the floor should stay cream from every angle.
   - The two smaller Joglos nearby and the Joglo gate at the south entrance (turn the camera round) should look the
     same.
6. Optionally, check the other villages' houses close up for flickering or striped surfaces: Aceh, Kepulauan Riau,
   Sumatera Selatan and Sulawesi Selatan. Look at walls, posts, doors, stairs, the warung and the courts.
   - On `main`, the overlaps there were small (a few cm²) and mostly hidden. They should not flicker now.

## 8. Findings

### Jawa Tengah veranda floor crop (900, 730, 620×150 px), share of dark and cream pixels

| Renderer | `main` full (dark / cream) | branch full | branch lite |
|---|---|---|---|
| SwiftShader | 17.4 % / 63.3 % | 17.5 % / 63.3 % | 17.4 % / 66.3 % |
| Vulkan (NVIDIA GTX 1050) | **37.2 % / 42.3 %** | 17.6 % / 63.1 % | 17.4 % / 66.3 % |
| D3D11 (Intel UHD 630) | **36.9 % / 42.3 %** | 17.5 % / 63.2 % | 17.4 % / 66.3 % |
| D3D9 (WARP) | **40.3 % / 42.3 %** | 17.5 % / 63.2 % | 17.4 % / 66.3 % |

The remaining dark share is the railings and the edge line.

Visually, on `main` Vulkan the floor between the railings is dark with light rows; on the branch it is cream.

Crops:
- `D:/dev-cache/screens/phase-44/crops44/main-jt-veranda-vulkan.png`
- `D:/dev-cache/screens/phase-44/crops44/branch-jt-veranda-vulkan.png`

### Cross-renderer disagreement with SwiftShader in the house region (share of pixels that differ)

| Village | `main` mean / max | branch mean / max |
|---|---|---|
| Jawa Tengah | 1.00 % / 1.81 % | **0.20 % / 0.35 %** |
| Aceh | 1.09 / 4.11 | 1.14 / 3.55 |
| Kepulauan Riau | 2.49 / 9.43 | 2.53 / 9.77 |
| Sulawesi Selatan | 2.37 / 7.06 | 2.35 / 6.93 |
| Sumatera Selatan | 1.18 / 3.53 | 1.06 / 3.13 |

In the other villages the remaining disagreement is animation and anti-aliasing noise: water, swaying palms and edges.
Their coplanar overlaps were a few cm² each.

### Coplanar pairs before the fix

Exact coplanarity, a gap under 1.5 mm. Full list in `D:/dev-cache/tmp/phase-44/notes/scan-before.txt`.

| Village | Where | Area |
|---|---|---|
| Jawa Tengah | Joglo floors: plinth body top vs dark band (3 houses) | 69.4 / 40.2 / 35.3 m² |
| Jawa Tengah | Joglo gate plinth | 0.63 m² |
| Jawa Tengah | Joglo corner post ends vs wall box | 0.04 m² |
| Sulawesi Selatan | Galasin court earth vs plaza rim | 0.52 m² |
| Kepulauan Riau | gasing arena log tops | 0.075 m² |
| Kepulauan Riau | Belah Bubung floor trims, gable boards (5 houses) | up to 0.58 m² |
| Aceh | Krong Bade wall bands, gable boards | up to 0.29 m² |
| Sumatera Selatan | Rumah Limas trims, gate cap | up to 0.32 m² |
| Sulawesi Selatan | bugis floor beams and steps | 0.015 m² |
| all five | warung back wall vs posts, awning stripes | 0.41 / 0.017 m² |

**After the fix: 0 pairs** in every village, full and lite.

The allowlist holds only intentional decals: the court chalk (6 mm) and the warung sign text planes (10 mm and 5 mm).

### Triangles, branch vs `main` (village mesh)

Only the fixed parts changed:
- houses and gates;
- the Riau arena: +110 triangles;
- the warung: +48;
- the Galasin court: +2;
- the Engklek court: +10;
- the bugis steps: +216.

Jawa Tengah has +180 triangles: 5 plinths, +36 each.

### Fingerprints updated (only meshes that changed)

| Test | Value | Why |
|---|---|---|
| `province-identity` `PHASE_44` village | aceh ea513192a907cd6f, jawa-tengah 5cdf660c23c21f11, kepulauan-riau 7ecd61a3884cd898, sulawesi-selatan a0781b91866350bd | Houses, gates, warung and courts. |
| `PHASE_44_WITHOUT_HOUSES` | kepulauan-riau 5da17be9da1a639c | Arena log heights. |
| `PHASE_44_WITHOUT_SOFFITS` | sulawesi-selatan 9545928d33100a2a | Bugis steps. |
| `sumatera-selatan-identity` `PHASE_44` village | 927c5ef8335c155a | Rumah Limas, gate, warung and courts. |
| `village-light-identity` `PHASE_44_SHAPES` | full and lite for all 5 villages | The same geometry changes. |

Water, colliders, camera framing points and scene data are unchanged in every village.

### Perf A/B: mean frame time `main` → branch, 3 interleaved rounds each

| Village, viewport, tier | First view | Calls | Triangles (k) | Through a house | Calls | Triangles (k) |
|---|---|---|---|---|---|---|
| Jawa Tengah, phone 390x844, full | 163 → 161 ms (−1.4 %) | 28 / 28 | 31.8 / 31.9 | 206 → 212 ms (+2.7 %) | 33 / 33 | 33.0 / 33.2 |
| Jawa Tengah, phone, lite | 88 → 90 (+1.8 %) | 21 / 21 | 20.8 / 21.0 | 106 → 106 (−0.5 %) | 23 / 23 | 21.8 / 22.0 |
| Jawa Tengah, desktop 1440x900, full | 182 → 179 (−1.8 %) | 31 / 31 | 31.8 / 32.0 | 246 → 232 (−5.9 %) | 42 / 42 | 34.9 / 35.1 |
| Jawa Tengah, desktop, lite | 146 → 145 (−1.0 %) | 25 / 25 | 20.9 / 21.1 | 191 → 190 (−0.4 %) | 30 / 30 | 22.8 / 23.0 |
| Kepulauan Riau, phone, full | 140 → 146 (+4.9 %) | 33 / 33 | 33.0 / 33.0 | 176 → 185 (+5.1 %) | 43 / 43 | 35.1 / 35.1 |
| Kepulauan Riau, phone, lite | 84 → 85 (+2.2 %) | 25 / 25 | 18.3 / 18.3 | 102 → 104 (+2.0 %) | 33 / 33 | 19.8 / 19.8 |
| Kepulauan Riau, desktop, full | 155 → 156 (+0.7 %) | 36 / 36 | 33.3 / 33.3 | 203 → 211 (+3.8 %) | 50 / 50 | 36.6 / 36.6 |
| Kepulauan Riau, desktop, lite | 118 → 118 (+0.2 %) | 28 / 28 | 18.5 / 18.5 | 161 → 159 (−0.8 %) | 38 / 38 | 20.3 / 20.3 |

The frame-time differences range from −5.9 % to +5.1 % in both directions, which is within the round-to-round noise.
Per-round values varied by up to 15 %; for example, Riau desktop full was 7.1 / 6.3 / 6.1 fps on `main`. Draw calls are
equal, and the triangle counts differ by at most +0.2k (Jawa Tengah's plinth frames). The numbers are absolute
software-rendering values at CPU 4x, so they compare the two builds, not real devices.

Raw data: `D:/dev-cache/tmp/phase-44/perf/village-ab.json`.

## 9. Out-of-scope observations

- The hub map (`Map3D`) uses a real shadow map (`shadow-camera-near` 20). It was not part of this report and was not
  checked for acne.
- On the egrang track, the player's blob shadow (0.054) lies under the track surface (0.06), so it is hidden there. This
  is not a z-fight (6 mm apart), but the shadow is not visible on the track. Unchanged.
- Vitest prints the warning "ESM syntax in a file loaded as CommonJS" (already on `main`).
- A leftover scratch worktree of Phase 40 (`D:/dev-cache/tmp/phase-40/main-wt`) is still registered in the frontend
  repo. It was not removed: it belongs to that phase. The Phase 44 worktree was unregistered; its files remain on D: as
  scratch.

## 10. Open questions

1. Can the user confirm on their own PC (section 7) that the Joglo floor is cream and free of stripes? That PC's GPU
   was not available here. The NVIDIA and Intel renderers on this machine reproduced the bug and are clean now.
2. Is the cream floor with a dark edge line the intended look? It follows the design reference. The dark floor that
   most GPUs showed before was the bug.

## 11. Ready for next phase?

Yes. Nothing blocks it.
- The fix is verified on four renderers.
- Tests, tsc, lint, the budget check, both builds and axe all pass.
- The perf A/B is neutral.
- Waiting on the user's check on the affected PC (section 7) and on merging; nothing was pushed.
