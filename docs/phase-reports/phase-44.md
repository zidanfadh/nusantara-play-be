# Phase 44: White stripes on house floors (coplanar surfaces)

> Step 0 (cause and evidence) is written first; the full report follows when the phase is done.

## Step 0: Reproduction and cause

### Reproduction (`main` 397fb70, local production build, `/jelajah/jawa-tengah`, full tier, 1920x1080)

Headless Chrome 1920x1080 against a LOCAL production build of `main` (fake Supabase session, no backend; every
request to api.nusantaralegacy.org aborted: 0 were made). Player teleported 3.2 m in front of the rumah utama (the
Joglo at −16, −5), camera in front of the house (`window.__nlVillage`, `?debug=1`), default pitch 40°, plus four other
orbit angles (low 22°, ±40° yaw, high 62°). WebGL facts read back from the village canvas:

| ANGLE backend | GL_RENDERER (as reported) | depth bits | MSAA | veranda floor (pixels between the railings) |
|---|---|---|---|---|
| `--use-angle=vulkan` | NVIDIA GeForce GTX 1050, Vulkan 1.3.278 | 24 | 4x | **dark brown with regular light rows** (86.5 % dark, cream rows) |
| `--use-angle=vulkan`, antialias forced off | same | 24 | off | dark with light rows (84.2 % dark, 15.7 % cream) |
| `--use-angle=vulkan`, dpr 1 | same | 24 | 4x | dark (99.1 % dark) |
| `--use-angle=d3d11` | Intel UHD Graphics 630, D3D11 | 24 | 4x | **dark with light rows** (86.6 % dark) |
| `--use-angle=d3d9` (fell back to D3D11 WARP) | Microsoft Basic Render Driver, D3D11 | 24 | 4x | dark (98.9 %) |
| `--use-angle=swiftshader` | SwiftShader (Vulkan) | 24 | 4x | **clean cream** (100 % cream) |
| `--use-angle=gl` | – | – | – | no canvas in headless mode on this machine (not available) |

The same mesh gives a clean cream floor on one renderer and a dark striped floor on another: the signature of two
surfaces at exactly the same depth. Crops (2x): `D:/dev-cache/screens/phase-44/crops/main-jawa-tengah-house0-front-*-veranda.png`;
full frames in `D:/dev-cache/screens/phase-44/repro/` and `repro-d3d11/`.

### Cause

`plinth()` in `lib/jelajah/three/rumah-adat/parts.ts` (Phase 35) builds the Joglo's plinth from two boxes whose top
faces are both at exactly the floor height `fh`:

- the cream body, `bw × fh × bd` (`c.base`, #F1DFC0), top face at `y = fh`;
- the dark top band, `w × 0.12 × d` (`c.accent`, #301005, 7 cm wider on every side), top face also at `y = fh`.

Both upward faces cover the whole veranda and house floor (69.4 m² on the rumah utama at fh = 1.2 m, 40.2 m² and
35.3 m² on the two variants at 0.9 m, 0.63 m² on the Joglo gate at 3.0 m). The depth test (`LessEqual`) then
decides per pixel from the interpolated depth of two different triangle sets (their corners differ by 7 cm), i.e. from
rounding: SwiftShader rounds in favour of the cream body everywhere; NVIDIA and Intel mostly pick the dark band and
flip back to cream in regular rows (the rows follow the triangle edges' depth slopes), which is the user's "dense,
regular, stable white/cream horizontal stripes across the dark wooden floor". It is stable (static geometry, static
camera) and independent of depth precision: the two depths are mathematically equal, so a higher near plane or more
depth bits cannot help. The design reference (`docs/design/rumah-adat/jawa-tengah/joglo-isometrik.jpg`) shows a
**cream** floor with the dark band only as a line along the plinth's top edge, i.e. the clean SwiftShader look.

**Shadows are not involved**: the villages have no shadow maps (one directional + one ambient light, blob shadows
as transparent quads with `depthWrite: false`; `VillageScene3D.tsx`); only the hub map uses a shadow map. So there is
no shadow acne to tune in the village.

**Depth range**: camera `near` 0.5 m, `far` max(140, fog end + 30) m, 24-bit depth on every backend above. Depth
resolution ≈ z² / (near · 2²⁴): 0.05 mm at 20 m (first view), 0.24 mm at 45 m (orbit maximum), 0.76 mm at 80 m
(fog end; beyond it everything is the fog colour). Not the cause (exact coplanarity), and every deliberate offset in
the scenes (≥ 4 mm) is at least 5x the resolution at the fog end.

### Every coplanar or nearly coplanar pair in every village

A scanner (`tests/jelajah/coplanar-helpers.ts`, step 1) builds every village's meshes (merged village mesh full and
lite, surroundings, water, the spot-sign text planes) and lists every pair of same-facing triangles of different
colour or material, overlapping by more than 1 cm², whose planes are closer than 3 cm. Opposite-facing pairs are
ignored (back faces are culled), and so are downward faces lower than 0.5 m (the camera never goes below
`CAMERA_GROUND_CLEARANCE` 0.5 m above the ground, so it never sees them). The raw list: `D:/dev-cache/tmp/phase-44/notes/scan-before.txt`.

**Exactly coplanar (gap < 1.5 mm): z-fights on some GPUs at any depth precision**

| Village | Where | Surfaces | Area |
|---|---|---|---|
| Jawa Tengah | Joglo floors (3 houses) | cream plinth body top vs dark top band, y = fh | 69.4 / 40.2 / 35.3 m² |
| Jawa Tengah | Joglo gate | the same `plinth()` | 0.63 m² |
| Jawa Tengah | Joglo wall corners | corner posts' top / bottom vs the wall box (hidden inside the roof / plinth) | 0.04 m² |
| Sulawesi Selatan | Lapangan Galasin | court earth (y 0.02) vs the plaza rim (y 0.02) where the court overlaps it | 0.52 m² |
| Kepulauan Riau | gasing arena | the log rim's alternating log tops (logs overlap 4 % at their ends) | 0.075 m² |
| Kepulauan Riau | Belah Bubung (5 houses) | veranda floor vs floor beam / wall edge trims, gable boards vs walls | up to 0.58 m² |
| Aceh | Krong Bade (3 houses) | wall bands vs panels, gable boards | up to 0.29 m² |
| Sumatera Selatan | Rumah Limas (3 houses), gate | stilt trims, wall bands; gate cap | up to 0.32 m² |
| Sulawesi Selatan | Bugis houses | floor beam tops | 0.015 m² |
| all five | warung | back wall ends vs corner posts, awning stripes (overlap 1 mm) | 0.41 / 0.017 m² |

**Stacked flat surfaces 1.5 mm to 2 cm apart (intentional ground decals, fine at 24-bit depth)**: bank +1.2 cm,
paths +1.6 cm, plaza rim +2 cm, plaza +3 cm over the ground; court / engklek earth +2 cm and chalk +3 cm; the gasing
arena's two discs +3.6 / +4.2 cm (0.6 cm above the plaza); the egrang track's surface, lines and stripes; the terraces'
water and mud levels (+0.8 / +1.2 cm); the jetty's planks on their beams; the river streaks +1 cm over the water. Also
the Joglo and Belah Bubung stair scrolls 1.7 cm above the side walls' last segment.

**Side trims 2 mm to 2 cm proud of walls, and the sign text planes 2 to 4 mm off their boards**: fine at 24-bit depth
(the resolution at the fog end is 0.76 mm).

## Step 1: Fix (FE 7309a5c)

- **The floor**: `plinth()`'s top band is a frame of four boxes round the body (the body's top is the floor, cream
  as in the reference; the band shows as the dark edge line). Fixes the three Joglo houses and the Joglo gate.
- **Every other exactly coplanar pair** separated (≥ 2 cm for stacked flat faces, ≥ 4 mm for decals) or removed where
  hidden: see the FE commit message and the fingerprint comments (`PHASE_44` in `tests/jelajah/province-identity.test.ts`).
- **Blob shadows** 0.045 / 0.05 → `BLOB_SHADOW_Y` 0.054 (were 3 mm over the arena disc / in the egrang border's plane).
- **Camera**: near stays 0.5 m (`CAMERA_NEAR`, `lib/jelajah/engine/depth-layers.ts`): the camera may be 0.5 m above
  the ground at a 12° pitch, so near can rise at most to ≈ 0.75 m (step × 0.67), which cannot fix exactly coplanar faces.
- **Test**: `tests/jelajah/coplanar-surfaces.test.ts` (every village, full and lite; decal allowlist with offsets; no
  stale allowlist entries; blob heights; a synthetic check that it finds the old slab band).
