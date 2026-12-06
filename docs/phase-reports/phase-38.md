# Phase 38: 2D flat character system, the new Egrang look, small fixes from the Phase 37 review

> Draft written at step 0 (preflight, references, plan, baseline); completed at step 7.

## 8.1 Step 0: preflight, references, the Egrang renderer, baseline

### Preflight

- Both repos: `git fetch`; the Phase 37 branch is merged into `origin/main` in the frontend (PR #34, `9053edd`) and the
  backend (`7b6d74d`); no other phase branch is unmerged. The frontend's local `main` was behind `origin/main`
  (fast-forwarded). Branch `phase-38-egrang-2d` created in both repos from those commits.
- Disk: C: 7.1 GB free, D: 335 GB free (rule: stop below 3 GB on C:).
- A `main` worktree for the A/B: `D:/dev-cache/tmp/phase-38/main-wt` (`9053edd`, detached), its own `node_modules`
  (pnpm with the D: store/cache flags), production build served on :3102.
- The Canva design "Tampilan Baru Egrang Bambu / Batok" ("Pake karakter baru") is not on this machine; the prompt's
  description of it is followed (the player and the computer as the new 2D characters, everything else unchanged).

### The 2D references (my reading)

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

### The Egrang renderer today (`components/games/egrang/render.ts`)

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

### Plan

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

### Baseline (`main`, production build, headless Chrome + SwiftShader, CPU 4x)

Egrang, mid-race with the computer playing the player's side, 5 s, 2 rounds:

| variant | portrait 390x844 | landscape 844x390 | desktop 1440x900 |
|---|---|---|---|
| Batok | 14.6 / 11.9 fps | 12.2 / 13.9 fps | 9.5 / 9.6 fps |
| Bambu | 16.8 / 16.2 fps | 16.9 / 17.0 fps | 9.8 / 9.2 fps |

`/main/egrang` JS: 293.2 KB gzip (portrait) / 300.4 KB (landscape, desktop).

Village (Jawa Tengah, first view standing / through a house): phone 390x844 full 8.2 / 6.6 fps (27 / 32 draw calls,
31.4k / 32.6k triangles), lite 12.8 / 11.5; desktop 1440x900 full 6.7 / 5.3, lite 8.3 / 6.7. The final A/B (step 6)
interleaves `main` and the branch in one session; these numbers only show the noise level.
