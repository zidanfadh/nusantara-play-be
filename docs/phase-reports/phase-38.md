# Phase 38: 2D flat character system, the new Egrang look, small fixes from the Phase 37 review

## 1. Summary

The player characters now also exist as flat 2D vector characters for the mini games, built in code after the design
team's 2D references (flat solid colours, no outlines, the same chibi proportions and confident half-closed eyes):
`lib/character/flat/` has a 15-bone 2D skeleton with two-bone IK, parts in a fixed layer order, skirts whose hems
follow the legs, small flat patterns, a face with four expressions and the Phase 37 blink rhythm, the five skin tones,
every province's costume for both genders (Aceh, Sumatera Selatan, Jawa Tengah, Sulawesi Selatan after the references;
Kepulauan Riau PROVISIONAL as in 3D) and a plain T-shirt outfit, rendered as a static SVG (React component) or on a
canvas at any size with a figure cache. A dev-only gallery (`/dev/karakter-2d`, development or `?debug=1`) shows every
character next to its reference. Egrang's racers are these characters in both variants: the player in the user's
gender and skin tone in the variant's costume, the computer as the other gender with another skin tone and a silver /
indigo headwear, told apart by tag, patterned lane marker and headwear; they walk on stilts (IK on the poles) or on
coconut shells (IK on the strings), fall, slip, cheer at "JUARA", look disappointed when losing and blink throughout.
Rules, timings, the AI calibration, the Phase 36 Batok timing, the touch default, the banner, sounds and layout are
unchanged. The four review fixes are done (Profil in the navbar, keyboard walks / Shift runs, Cinzel for the province
name, `player.glb` removed), and the flat character also replaces the Phase 37 SVG badge. Full test suite, type check,
lint (no new problems), `check:jelajah`, axe (55 pages, 0 violations) and both production builds pass; the Egrang A/B
is within the +10 % frame-time target (mid-race frame time +0.0 % to +3.6 %, mean +2.4 %). **The phase is complete.**

## 2. Git

| repo | branch | base | commits |
|---|---|---|---|
| nusantara-play-fe | `phase-38-egrang-2d` | `9053edd` (`origin/main`, PR #34 merged; local `main` fast-forwarded) | step 1 `6cbe169`; step 2 `b19f7a9` Jawa Tengah, `653735a` Sulawesi Selatan, `975eaa6` Aceh, `4debb72` Sumatera Selatan, `051fe11` Kepulauan Riau (provisional), `a54da3e` gallery; step 3 `77fffb1` Bambu; step 4 `e590727` Batok, `1ad8076` figure cache (performance); step 5 `cc4e9e8` C1, `980b7c0` C2, `e81b7c7` C3, `fdc359e` C4, `a165628` badges; step 7 `88aaf0c` CLAUDE.md |
| nusantara-play-be | `phase-38-egrang-2d` | `7b6d74d` (`origin/main`) | `72e96fd` step 0 (report draft); step 7: CLAUDE.md shared sections + this report (hash in the final message) |

Not pushed; no upstream set. Frontend `git diff --stat 9053edd..HEAD`: 68 files changed, 4274 insertions(+), 582 deletions(-). Backend before the final commit:
1 file changed (`docs/phase-reports/phase-38.md`, 82 lines).

## 3. Changes

Frontend (nusantara-play-fe):
- `lib/character/flat/` (new, pure, no React / three.js / API): `types.ts` (bones, layers, parts, patterns, pose,
  spec), `path.ts` (path builder with bounding boxes, colour mix), `skeleton.ts` (15 bones, pose solver, matrices,
  `ik2`, `reachArm`, `reachLeg`), `body.ts` (head, ears, nose, cheeks, neck, hands, legs, footwear, hair styles, clothes
  helpers), `face.ts` (expressions × blink frames), `patterns.ts` (parang, songket, zigzag bands, lipa' check, weave,
  check), `scene.ts` (draw list, leg / arm points), `build.ts` (`buildFlatCharacter`, shape merging), `poses.ts`,
  `render-svg.ts` (SVG string and model), `render-canvas.ts` (canvas, path / pattern caches, figure cache),
  `costumes/` (`kit.ts`, `plain.ts`, `aceh.ts`, `sumatera-selatan.ts`, `jawa-tengah.ts`, `sulawesi-selatan.ts`,
  `kepulauan-riau.ts`, `index.ts`), `index.ts`: the 2D character system.
- `components/character/FlatCharacter.tsx` (new): the static SVG component; `FlatCharacterGallery.tsx` (new): the gallery.
- `app/dev/karakter-2d/page.tsx` (new): the dev gallery route (development or `?debug=1`);
  `app/dev/karakter-2d/referensi/[slug]/[file]/route.ts` (new): the references, development only.
- `next.config.ts`: `outputFileTracingExcludes` keeps `docs/**` out of the reference route's bundle.
- `components/games/egrang/racers.ts` (new): the racers as flat characters (looks, animation, poses, props, lane markers).
- `components/games/egrang/render.ts`: the old drawn racers (`drawRacer`, `RACER_STYLES`, sarong patterns) removed; the
  foot animation moved to `racers.ts` (re-exported).
- `components/games/egrang/EgrangRace.tsx`: the racers drawn by `racers.ts`, the character choice, blinking, the result
  pose, slip / perfect-step expressions. `EgrangGame.tsx`: `useCharacterChoice()` → the race.
- `lib/games/egrang/texts.ts`: the legend names the lane markers (the sarongs are gone).
- `components/ui/nav-links.ts`: "Profil" (C1).
- `lib/jelajah/engine/input.ts` (`keyboardInput`, `KEY_WALK`), `components/jelajah/three/VillageScene3D.tsx`,
  `components/jelajah/ProvinceExperience.tsx` (hints): keyboard walks, Shift runs (C2).
- `app/fonts/Cinzel-Bold-latin.woff2`, `app/fonts/OFL-Cinzel.txt` (new), `app/fonts/README.md`,
  `components/character/cinzel.ts` (new), `components/character/CharacterPage.tsx`: plain Cinzel for the province name
  (C3); the page's avatars and still picture are now flat characters.
- `public/jelajah/assets/v1/player.glb` (deleted), `lib/jelajah/scenes/*.ts` and `types.ts` (`assets.player` removed),
  `scripts/optimize-jelajah-assets.mjs` (no player build, no `--characters`), `public/jelajah/assets/ASSET_LICENSES.md`
  (Mini Characters entry removed) (C4).
- `components/jelajah/ProvinceScene2D.tsx`: the 2d-tier badge is the flat character's bust;
  `components/character/CharacterBadge.tsx` (deleted).
- Tests (new): `tests/character/flat-core.test.ts`, `flat-costumes.test.ts`, `flat-gallery.test.tsx`,
  `tests/games/egrang-racers.test.ts`, `tests/stubs/next-font-local.ts` (+ alias in `vitest.config.ts`). Changed:
  `tests/games/egrang-components.test.tsx` (lane markers), `games-record-nothing.test.ts` (games may read the character
  choice only), `tests/landing/navbar-links.test.tsx` (Profil), `tests/jelajah/scene-engine.test.ts` (keyboard speed),
  `tests/character/village.test.tsx`, `page.test.tsx`, `tests/config/fonts.test.ts` (Cinzel),
  `tests/jelajah/province-identity.test.ts`, `sumatera-selatan-identity.test.ts` (Phase 38 scene data hashes, with a
  test that only `assets.player` changed), `budget-check.test.ts`, `province-scenes.test.ts`.
- `CLAUDE.md`: "2D characters (Phase 38)", "Egrang racers (Phase 38)"; updates in "Province scene engine", "Characters
  (Phase 37)", "Egrang (Phase 23)", "Brand, navbar…", "Visual identity" (fonts), Feature Modules; shared sections.

Backend (nusantara-play-be):
- `CLAUDE.md` (shared sections), `docs/phase-reports/phase-38.md` (this report).

## 4. Decisions

- **Module place**: `lib/character/flat/` next to the Phase 37 data (pure, so any game, the SVG badges and the tests use
  it); the canvas renderer takes any 2D context. Shapes are SVG path data (one source for SVG and `Path2D`).
- **Front-facing figures that glide**: the references are front views, so the racers face the viewer, turned towards
  the direction of travel (mirrored), and step with knee lifts placed by IK; the stilts / shells are props on the
  existing visual foot animation (the engine is untouched).
- **The face is turned like the references** (features a little to the character's right) and mirrored for Egrang, so
  the racers look ahead.
- **Expressions**: neutral (the reference's confident look), happy (closed smiling eyes, open mouth), surprised (round
  eyes, raised brows, "o"), tired (low lids, worried brows, a sweat drop). Egrang: a short smile after a perfect step,
  surprised in a fall or slip, tired while climbing back, the result faces.
- **Computer**: the other gender (always), a skin tone two steps away (1↔3, 2↔4, 3→5, 4→2, 5→3), the "alt" headwear
  (gold → silver, brown batik → indigo), the existing "Komputer" tag and a lane marker under each racer (red with dots /
  blue with stripes, the colours and patterns of the old sarongs; the HUD chips and the rules legend keep them).
- **Cheer on stilts**: the Bambu winner keeps one hand on a stilt and waves the other (both hands up would drop the
  stilts); Batok cheers with both arms.
- **The character choice in a game** comes through the existing `useCharacterChoice()` as the prompt asks. It only
  READS the user's own choice (from this browser; from the account only behind `NEXT_PUBLIC_CHARACTER_SYNC` and a
  login) and never sends anything about a game; a test limits what games may import from `lib/character` (open
  question 1).
- **Performance**: the figure cache (one image while a pose holds, cached head / torso runs while the limbs move) and
  merged same-colour shapes; the torso stays still while racing (the step's lean is the whole-figure rotation). A
  part-sprite mode was tried first and dropped (little gain, measured).
- **Reference images in the gallery**: served by a route that answers only in development and is kept out of the
  production bundle (`outputFileTracingExcludes`, tested); the production gallery (`?debug=1`) shows the characters
  only. The comparison sheets in this report put the references next to renders of the same SVG.
- **Cinzel**: a static Bold (700) instance of the variable font, latin subset (its OFL has no Reserved Font Name),
  declared next to the character page so no other page preloads it (21.6 KB).
- **Badges**: the flat character replaced the Phase 37 SVG badge everywhere (it looks closer to the design: the
  avatars as head and shoulders in a white T-shirt, the still picture as the whole figure).
- **Profil link**: not prefetched (a logged-in page).
- **`player.glb`**: removed with `--characters` in the asset script, so a re-run cannot bring it back.

## 5. Deviations

- The Canva design "Tampilan Baru Egrang Bambu / Batok" is not on this machine; the prompt's description was followed.
- No `.mp4`: there is no ffmpeg under `D:/tools/ffmpeg` (the recordings are `.webm`).
- The production gallery (`?debug=1`) shows no reference images by design (they are never shipped). The reference
  comparisons are sheets (each reference next to renders of the same SVG the gallery shows, section 8.2), not
  screenshots of the gallery in development (the dev-server path is covered by `tests/character/flat-gallery.test.tsx`
  but was not run in a browser).

## 6. Verification

Frontend (nusantara-play-fe), final state:

| command | result |
|---|---|
| `pnpm test` (vitest) | exit 0; 134 files, **1805 passed**, 0 failed, 0 skipped |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | 32 errors, 61 warnings: unchanged from the baseline; `eslint` on all 62 new and touched source / test files: 0 problems |
| `pnpm check:jelajah` | OK (every scene 1 asset file, 100.1 KB; `player.glb` gone) |
| `pnpm build` (default Supabase mode, local placeholders) | exit 0; `/main/egrang` and `/profile/karakter` static, `/dev/karakter-2d` dynamic |
| `pnpm build` with `NEXT_PUBLIC_AUTH_MODE=local`, `BACKEND_ORIGIN=http://localhost:3002` | exit 0; 0 client chunks contain "supabase" |
| reference route trace | `.next/server/app/dev/karakter-2d/referensi/[slug]/[file]/route.js.nft.json`: 0 entries under `docs/` |
| production gating (`next start`) | `/dev/karakter-2d` → 404, `?debug=1` → the gallery; `/dev/karakter-2d/referensi/aceh/laki-laki-2d.jpg` → 404 |
| axe 4.10 (WCAG 2.0/2.1 A + AA) | **55 pages, 0 violations**: `/main/egrang` Bambu and Batok × light / dark × 390x844 / 1440x900 × start screen, mid-race, end screen (24); `/profile/karakter` 3 viewports × light / dark × 3D / still, before and after choosing (24); `/profile` light / dark; `/jelajah/jawa-tengah` full light / dark and 2d, `/jelajah/sulawesi-selatan` 2d dark; `/dev/karakter-2d?debug=1` |
| `tests/games/egrang-ai.test.ts`, `egrang-timing.test.ts`, `egrang-juara.test.ts`, `egrang-input.test.ts`, `egrang-engine.test.ts` | pass unchanged (AI calibration, Batok timing, touch default, the winner-only JUARA flash) |

Backend: only `CLAUDE.md` and this report changed (no code, so its test suite was not rerun).

Local services: the backend on :3002 (dev database, for the logged-in pages), the Phase 19 fake Supabase on :54329,
`main` built in the worktree `D:/dev-cache/tmp/phase-38/main-wt` on :3102, the branch on :3101; the harness aborts any
request to the production API. **Production was never contacted.**

Disk: C: 7.1 GB free at the start, 7.0 GB at the end; D: 335 GB → 335 GB.

Scratch (not in the repos): `D:/dev-cache/tmp/phase-38/` (scripts, the bundle and benchmark, perf data, logs, the
`main` worktree: remove with `git worktree remove D:/dev-cache/tmp/phase-38/main-wt` when no longer needed).

## 7. Manual checks

For the boss and the design team (Vercel preview of this branch):

**Egrang (no login)**
1. Open `/main/egrang`, choose Bambu, "Mulai main". Expected: your racer (front lane, red dotted marker, tag "Kamu") is a
   Jawa Tengah character (blangkon and beskap, or sanggul and kebaya) in your gender and skin tone from the character
   page (default: Laki-laki, tone 3); the computer on the back lane (blue striped marker, "Komputer") is the other
   gender, a clearly different skin tone and a silver / indigo headwear.
2. Tap Kiri / Kanan: the racer walks on the stilts holding the poles, sways with the balance needle; step twice with
   the same foot until it falls: it tips over with a surprised face and climbs back up looking tired.
3. Win a race: at the line the "JUARA" flash, your racer cheers (one hand waves, the other keeps a stilt). Lose a race:
   your racer hangs its head with a tired face; the computer cheers.
4. Choose Batok: Sulawesi Selatan costume (songkok and checked sarong, or the gold tiara, earrings and turquoise baju
   bodo with gold discs), coconut shells on strings in the hands; short quick steps on the kendang; tap out of rhythm:
   the shell slides away, a surprised face, "Tunggu…" until the resume beat. The timing, beat track, "Tepat!" chips,
   pads and sounds are exactly as before.
5. Both racers blink now and then. Dark theme: the same at dusk.
6. Change your character on `/profile/karakter` (e.g. Perempuan, tone 5), reload `/main/egrang`: your racer follows;
   the computer becomes a boy with another tone.

**Character page and navbar (logged in)**
7. The navbar shows Menu, Kalender, Jelajah, Game, Profil; on `/profile` and `/profile/karakter` "Profil" is marked as
   the current page (desktop row and the phone menu).
8. `/profile/karakter`: the province name ("JAWA TENGAH") is plain Cinzel (no swashes, like the PDF); the logotype in
   the navbar is still Cinzel Decorative. The gender avatars are the flat 2D heads in a white T-shirt. With Tampilan →
   2D (or Save-Data) the still picture is the whole flat character in the chosen costume.

**Villages**
9. Keyboard: W A S D / arrows walk; holding Shift runs. Phone: the joystick part-way walks, fully runs. The help hint
   says so ("tahan Shift untuk berlari" / "sedikit untuk berjalan, penuh untuk berlari").
10. Tampilan → Peta 2D: the header badge is the flat character's head and shoulders in the province's costume.

**Design team**
11. Open `/dev/karakter-2d?debug=1` (logged in) or the sheets in `D:/dev-cache/screens/phase-38/compare/`: compare
    every costume with your 2D references and say what to change; send the Kepulauan Riau design.

## 8. Findings

### 8.1 Step 0: preflight, references, the Egrang renderer, baseline

#### Preflight

- Both repos: `git fetch`; the Phase 37 branch is merged into `origin/main` in the frontend (PR #34, `9053edd`) and the
  backend (`7b6d74d`); no other phase branch is unmerged. The frontend's local `main` was behind `origin/main`
  (fast-forwarded). Branch `phase-38-egrang-2d` created in both repos from those commits.
- Disk: C: 7.1 GB free, D: 335 GB free (rule: stop below 3 GB on C:).
- A `main` worktree for the A/B: `D:/dev-cache/tmp/phase-38/main-wt` (`9053edd`, detached), its own `node_modules`
  (pnpm with the D: store/cache flags), production build served on :3102.
- The Canva design "Tampilan Baru Egrang Bambu / Batok" ("Pake karakter baru") is not on this machine; the prompt's
  description of it is followed (the player and the computer as the new 2D characters, everything else unchanged).

#### The 2D references (my reading)

`docs/design/karakter/<slug>/{laki-laki,perempuan}-2d.jpg` (8 images) and the art-style PDF page 2: "Flat vector solid
color tanpa outline/stroke untuk bagian in game mini game" (the Jawa Tengah boy shown flat next to his 3D render).

What all eight share: flat solid colours, no outlines, no gradients, almost no shading (only a slightly darker skin
for the nose and the inner ear); chibi proportions (the head about 38 % of the height and wider than the shoulders,
small body, short limbs, small open hands with a thumb); the arms held out and down at about 60°, feet slightly apart;
the face turned a little to the character's right (the nose and the irises towards the viewer's left, the far ear
visible). Face: thick black brows angled down towards the nose, half-closed eyes (a heavy black lid, the white lower
half, a large black iris glancing aside), a small triangular nose in darker skin, a sideways smirk, large rosy cheeks;
the girls add a lash flick at the outer corners. One light warm skin (#F59A76 sampled) in every image.

| province | Laki-laki 2D | Perempuan 2D |
|---|---|---|
| Aceh | Meukeutop: a tall rounded crown in red, green and gold stripes with light studs and a gold crest, over a wide black band with gold scroll ends and a large round gold medallion with a pearl centre. Black top to the thigh (stand collar, gold buttons, two gold scroll borders down the front, gold diamond motifs, gold cuff borders), a gold songket waist cloth with diamonds, black trousers, black slippers. Spiky black hair under the crown. | A gold crown of pointed leaves with tassel dangles at both temples over a light gold hijab that covers the hair, the ears and the neck. A maroon top open at the front with gold leaf borders and cuffs, layered gold crescent necklaces, a gold songket skirt with diamond rows to below the knee over maroon trousers with gold hems, maroon sandals. |
| Sumatera Selatan | Tanjak: a tall pointed head cloth, red with a gold diamond grid and a gold band. A long red coat open at the front with gold trim, a dark red inner top with a stand collar, a three-strand gold necklace, a round gold buckle, a red and gold songket panel hanging in front, red trousers with gold hem bands, black slippers. | Aesan gede: a gold crown plate with flowers and a fan of gold flowers on stalks, black bob hair, small gold studs in the ears. A gold-yellow top with a faint pattern, a dark red collar cape with gold dots, layered gold necklaces, a gold belt with an oval buckle, gold bangles and red cuff bands, a skirt of red and gold horizontal zigzag bands to mid-calf, black slippers. |
| Jawa Tengah | Blangkon: a brown batik head cloth (parang) with a knot at the back and a pointed tip, spiky black hair. A black beskap with gold piping (stand collar, front edge, cuffs) and gold buttons, a brown belt with a gold buckle, a keris with a gold sheath and wooden hilt at the belt, a brown batik jarik (parang: white S-shapes and dots) to the calf, black slippers. | Hair in a sanggul with gold ornaments standing on top and jasmine strands hanging beside the face and at the back. A black kebaya with gold borders, a black inner top with a gold pendant, a wide gold belt (slepe), long sleeves whose drapes hang on one side, a brown batik jarik (parang), black slippers. |
| Sulawesi Selatan | Songkok: a black flat-topped cap with a wide gold band and thin gold lines. A black jacket (stand collar with a gold scroll, gold buttons, gold cuff bands), a black and gold striped sash, a lipa' sabbe: magenta-pink and green check with thin gold lines, wrapped to just above the knee, black trousers, brown slippers. | A gold tiara: a band with a fan of gold leaf ornaments, black hair, gold dangling earrings. A loose turquoise baju bodo with long sleeves and a column of gold discs (2 + 3 + 3 + 1) at the front, a magenta-pink and green checked sarong to mid-calf, brown sandals. |

Kepulauan Riau has no reference (provisional neutral outfit, as in 3D).

#### The Egrang renderer today (`components/games/egrang/render.ts`)

The racers are drawn by `drawRacer()` from simple strokes and fills: a shadow, the whole body rotated by the Bambu sway
(tilt · 0.2), falls and climbs (rotation up to 1.25 rad and a drop), Batok stumbles (a 0.35 rad wobble); per foot a pole
(Bambu: from the animated ground point to near the shoulder, with nodes and a foot rest at 0.95 m) or a shell (Batok:
a half ellipse under the foot, a string to the hand); legs as curved strokes from the hip to the foot rest or shell;
a sarong with a cached `CanvasPattern` (player: red with dots; computer: blue with stripes); a shirt; arms to the pole
tops (Bambu) or holding strings (Batok), up when the player finished; a round head with hair, an iket (player) or a
peci (computer), one eye, a smile and a cheek. The foot animation (`RacerAnim`: planted feet, a swing per step with an
eased arc, a bob that decays) is visual only; the engine never reads it. Tags "Kamu" / "Komputer" in the side colour
above the heads; HUD chips use the same colours and patterns (`SWATCH_CSS`). Lanes are stacked: the computer's lane
behind, higher and smaller (scale 0.56).

#### Plan

- `lib/character/flat/` (pure, no React, no three.js): a 15-bone 2D skeleton (pelvis → torso → head; arms upper /
  lower / hand; legs thigh / shin / foot), shapes authored in the rest pose in model units (skull top = 100), a pose =
  bone angles + expression + blink frame; two-bone IK to put a hand on a stilt or a foot on a shell; parts in a fixed
  layer order (an arm can go behind the body); skirts whose hem follows the legs; small flat patterns; the face as
  flat shapes per expression (neutral/confident, happy, surprised, tired) × blink frame (the Phase 37 blink rhythm).
  Renderers: an SVG string / model (badges, the gallery) and a canvas renderer with cached `Path2D`s, cached pattern
  tiles and an optional sprite cache of the static parts.
- Costumes one file per province (+ Kepulauan Riau provisional) and a plain outfit (the avatars' white T-shirt).
- Gallery `app/dev/karakter-2d` (development, or `?debug=1`), references served only in development.
- Egrang: `drawRacer` replaced by the 2D characters (player = the user's choice in the variant's costume, computer =
  the other gender, another skin tone, the alt headwear colour, the "Komputer" label and a patterned lane marker);
  poses from the same `RacerAnim` foot positions through IK; props (poles, shells, strings) drawn by the game.
- C1–C4 as listed in the prompt.

#### Baseline (`main`, production build, headless Chrome + SwiftShader, CPU 4x)

Egrang, mid-race with the computer playing the player's side, 5 s, 2 rounds:

| variant | portrait 390x844 | landscape 844x390 | desktop 1440x900 |
|---|---|---|---|
| Batok | 14.6 / 11.9 fps | 12.2 / 13.9 fps | 9.5 / 9.6 fps |
| Bambu | 16.8 / 16.2 fps | 16.9 / 17.0 fps | 9.8 / 9.2 fps |

`/main/egrang` JS: 293.2 KB gzip (portrait) / 300.4 KB (landscape, desktop).

Village (Jawa Tengah, first view standing / through a house): phone 390x844 full 8.2 / 6.6 fps (27 / 32 draw calls,
31.4k / 32.6k triangles), lite 12.8 / 11.5; desktop 1440x900 full 6.7 / 5.3, lite 8.3 / 6.7. The final A/B (step 6)
interleaves `main` and the branch in one session; these numbers only show the noise level.

### 8.2 The 2D characters next to the references

`D:/dev-cache/screens/phase-38/compare/<slug>-<gender>-vs-reference.png` (reference | code, skin tone 2 | code, skin
tone 5, in the references' pose), `<slug>-<gender>-expressions-poses.png` (neutral, happy, surprised, tired, walk,
cheer, disappointed, the alt headwear), `kepulauan-riau-<gender>-provisional.png`, and the production gallery
`gallery-production-debug-1440x900.png`. Every province × gender × the five tones renders (tests).

What differs from the references (honest list):
- All: flat shapes at a chibi game scale; embroidery, filigree and woven detail are plain bands, rings and simple
  repeats (patterns at a coarser scale than the drawings). Hands are rounded mitts with a thumb (the references draw
  fingers with fine lines, which the no-stroke rule cannot show at game sizes). The face is turned like the references;
  the irises are a little smaller.
- Jawa Tengah L: close; the blangkon's knot and tails are simpler. P: the gold sanggul ornaments are five pins on a
  jasmine band (the reference has more leaves); the sleeve drape hangs from the left forearm only, as in the 2D
  reference (the 3D render has both).
- Sulawesi Selatan L: close; the lipa' check is a regular tartan. P: the tiara's leaves are simpler; the baju bodo is
  fitted a little more.
- Aceh L: the meukeutop is a striped dome with studs (the reference is a richer weave with many pearls and a taller
  ornate crest); the band's gold scrolls are triangles. P: the crown is nine pointed leaves with a lighter inner leaf
  (no filigree); the hijab frames the face as two shapes (back and a forehead band) plus a neck wrap.
- Sumatera Selatan L: the tanjak is a straight-sided point with a diamond songket; the coat's border embroidery is a
  plain band. P: the aesan gede plate carries small flowers; the cape's gold dots are fewer.
- Kepulauan Riau: provisional neutral outfit (no reference), matching the 3D one.

### 8.3 Egrang screenshots and recordings

`D:/dev-cache/screens/phase-38/egrang/egrang-<variant>-<portrait-390x844|landscape-844x390|desktop-1440x900>-<light|dark>-<start|mid|fall|slip|juara|lose>.png`
(60 files: both variants × 3 viewports × 2 themes × 5 states; player Laki-laki tone 3, computer Perempuan tone 5).
Recordings: `D:/dev-cache/screens/phase-38/recordings/egrang-bambu-race-390x844.webm` (Laki-laki tone 3) and
`egrang-batok-race-390x844.webm` (Perempuan tone 2): a whole race each with one forced fall / slip, to the end screen.

### 8.4 Performance (A/B)

Production builds, `main` (`9053edd`, worktree, :3102) and the branch (:3101) interleaved in ONE session (round order
alternates), headless Chrome + SwiftShader, CPU 4x, debug overlays hidden on both; Egrang: mid-race 5 s, 7 s after the
start, the computer model playing the player's side, 3 rounds. Frame time = 1000 / fps. Data:
`D:/dev-cache/tmp/phase-38/perf/egrang-ab.json`, `village-ab.json`.

| variant | viewport | fps main (rounds) | fps branch (rounds) | mean fps main → branch | frame time | JS gzip main → branch |
|---|---|---|---|---|---|---|
| batok | portrait 390x844 | 12.2 / 14.6 / 13.4 | 13.4 / 12.3 / 14 | 13.4 → 13.2 | +1.3 % | 293.2 → 309.8 KB |
| batok | landscape 844x390 | 13.3 / 13.3 / 14 | 13.9 / 12 / 13.6 | 13.5 → 13.2 | +2.8 % | 300.4 → 316.9 KB |
| batok | desktop 1440x900 | 9.1 / 9.1 / 9.1 | 9.1 / 8 / 9.4 | 9.1 → 8.8 | +3.0 % | 300.4 → 316.9 KB |
| bambu | portrait 390x844 | 17.5 / 17.2 / 17.7 | 16.6 / 16.6 / 17.4 | 17.5 → 16.9 | +3.6 % | 293.2 → 309.8 KB |
| bambu | landscape 844x390 | 17.2 / 17.5 / 17.1 | 16.9 / 16.3 / 16.8 | 17.3 → 16.7 | +3.6 % | 300.4 → 316.9 KB |
| bambu | desktop 1440x900 | 10 / 8.6 / 9.3 | 9.6 / 9.2 / 9.1 | 9.3 → 9.3 | +0.0 % | 300.4 → 316.9 KB |

frame time change: 0.0 % to 3.6 % (mean 2.4 %)

The first complete version (before the figure cache) measured Batok portrait 12.1 → 9.5 fps (+27 %) and Bambu 13.6 →
12.3 (+11 %): path fills dominate where the canvas is rasterised in software. A benchmark (`scripts/bench/`, the
bundled module on a 390x844 dpr 2 canvas, two characters) showed per-part sprites barely helped (21 → 23 fps), the
figure cache (one image while a pose holds; head / torso runs as cached images while the limbs move) gave 21 → 29 fps,
and an empty canvas 40 fps. With the cache the A/B above is within the target everywhere.

Village (Jawa Tengah, first view standing / through a house, 2 rounds; the village code only changed in the keyboard
speed and the hint text):

| province | viewport | tier | first view fps main → branch | frame time | through-house fps main → branch | frame time | draw calls (first / house) main → branch | triangles k (first / house) main → branch |
|---|---|---|---|---|---|---|---|---|
| jawa-tengah | phone 390x844 dpr2 | full | 7.3 → 7.5 | -2.0 % | 6.2 → 6.5 | -3.9 % | 27/32 → 27/32 | 31.4/32.6 → 31.4/32.6 |
| jawa-tengah | phone 390x844 dpr2 | lite | 12.2 → 13.0 | -6.5 % | 10.9 → 10.7 | +1.9 % | 20/22 → 20/22 | 20.2/21.2 → 20.2/21.2 |
| jawa-tengah | desktop 1440x900 | full | 6.3 → 6.4 | -1.6 % | 5.0 → 4.8 | +6.3 % | 28/39 → 28/39 | 31.4/34.5 → 31.4/34.5 |
| jawa-tengah | desktop 1440x900 | lite | 7.9 → 8.2 | -3.0 % | 6.4 → 6.2 | +4.1 % | 22/27 → 22/27 | 20.3/22.2 → 20.3/22.2 |

full: first-view frame time change -2.0 % to -1.6 % (mean -1.8 %); through-house -3.9 % to 6.3 % (mean 1.2 %)

lite: first-view frame time change -6.5 % to -3.0 % (mean -4.8 %); through-house 1.9 % to 4.1 % (mean 3.0 %)

Draw calls and triangles are identical; the frame-time differences are within this setup's noise (single samples vary
by about ±1 fps).

JS (gzip, transferred, cache off): `/main/egrang` 293.2 → 309.8 KB (portrait) / 300.4 → 316.9 KB (+16.5 KB: the flat
character module with all costumes, which the registry imports together, and the racer code). `/profile/karakter` adds the Cinzel font
(21.6 KB) on that page only.

### 8.5 The fixes

- C1: `APP_NAV_LINKS` + Profil; `aria-current="page"` on `/profile` and `/profile/karakter` (tests); screenshots show
  it in the desktop row (e.g. `egrang-batok-desktop-1440x900-dark-lose.png`).
- C2: `keyboardInput` (walk 0.42 of the top speed without Shift, full with Shift), joystick unchanged; hints updated.
- C3: Cinzel Bold latin, 21,616 B, source `ofl/cinzel/Cinzel[wght].ttf` (google/fonts `c64935d…`, SHA-256
  `f4d83d34…`), woff2 SHA-256 `9ba86085…`; OFL without a Reserved Font Name.
- C4: `player.glb` (95.5 KB) deleted; `scene` data hashes of all five provinces updated with the reason; a test puts
  `assets.player` back and gets the Phase 37 hash, so nothing else changed; village mesh, water, colliders and camera
  framing hashes unchanged.

## 9. Out-of-scope observations

- The Egrang name tags can overlap the finish banner as a racer passes it, and on landscape phones the computer's
  "Komputer" tag sits under the HUD chip (both as before Phase 38: the tag height is unchanged).
- `scripts/check-jelajah-budget.mjs` now checks 0 textures (the only texture was in `player.glb`; `nature.glb` has
  vertex colours); the texture rule stays in place for future assets.
- The backend's root `tsconfig.json` type check still reports its 38 old errors (unchanged; the build is clean).

## 10. Open questions

1. The games read the user's character choice through `useCharacterChoice()` (as asked). With
   `NEXT_PUBLIC_CHARACTER_SYNC=true` and a login that hook GETs the user's own character from the account on
   `/main/egrang`: it reads the user's preference and sends nothing about a game, but it is a network call from a game
   page. Acceptable under "games record nothing", or should games read the browser's copy only?
2. Which mini game gets the 2D characters next (Gasing's throwers, Congklak's players)?
3. The 2D costumes simplify the references (patterns as repeats, crowns and embroidery as flat shapes; list in 8.2):
   which differences matter to the design team?
4. Kepulauan Riau's design (2D and 3D) is still provisional: when will it arrive?
5. Should the computer's headwear stay silver / indigo, or use another colour pair from the design team?

## 11. Ready for next phase?

Yes. The account sync of the character choice still needs the backend deploy (Pending deployment 6c, 7, then 11a).
