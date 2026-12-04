# Phase 37: Village revision part 3: province characters, the character page under Profil, neutral village lighting

## 1. Summary

The village player is now a chibi art-toy character built in code after the design team's renders: one skinned mesh
per character (12-bone skeleton, a face canvas whose blink only moves a texture offset, a pattern atlas drawn in code),
in the visited province's costume (Aceh, Sumatera Selatan, Jawa Tengah and Sulawesi Selatan after the renders, both
genders; Kepulauan Riau a PROVISIONAL neutral outfit), in the user's gender and one of the design team's five skin
tones, with procedural idle (breathing, weight shift, head look), walk and run blended by the measured speed, a turn
lean, blinking and a reduced-motion mode; full 3.7k–5.9k / lite 1.6k–2.3k triangles (budget 6k / 3k). A "Karakter" page
under Profil (`/profile/karakter`, linked from the profile page and the account menu) follows the design PDF: gender
avatars, "Warna Kulit" swatches, a live 3D preview between terracotta arrows that switch the province, the province
name in the logotype font in the design's muted brown, keyboard and screen-reader accessible, a still picture on the 2d
tier and with reduced data. The choice is stored per browser; the account copy (`GET/PUT /api/users/me/character`,
additive table, migration run/revert/run tested) waits behind `NEXT_PUBLIC_CHARACTER_SYNC` for the deploy. The village
lights are neutral and brighter (Neutral tone mapping): every rumah adat palette colour now shows within 2/255 of its
sample (before up to 40/255 off). Addendum done: +30 ms for Egrang Batok touch taps until a calibration is stored; the
see-through keeps walls and roofs at about 25 %; the "JUARA!" flash stays for the winner (test unchanged, passing).
Tests, type check, lint (no new problems), `check:jelajah`, axe (46 pages, 0 violations), both production builds and
the backend's unit, e2e, build and lint pass. **The phase is complete** (A/B result in section 8.6).

## 2. Git

| repo | branch | base | commits |
|---|---|---|---|
| nusantara-play-fe | `phase-37-karakter` | `bfcc9c7` (`main` = `origin/main`, PR #33 merged) | `2c8486b` step 0 (design files, README); `6a1fc46` step 1 (lights, display model, albedo); `484cb89` addendum (Egrang touch +30 ms); `2d82b94` addendum (see-through 25 %); `9d65012` step 2 (body, face, blink, skin tones); `e2ca35c` + `0f3ab7b` step 3 (animation, test fix); step 4 one commit per province: `1d520bf` Aceh, `cb6a6c0` Sumatera Selatan, `b5872bb` Jawa Tengah, `8f0bcd6` Sulawesi Selatan, `88b433a` Kepulauan Riau (provisional); `7d16b7a` + `8a3af86` step 5 (page, storage; colour fix after the browser check); `453a3e6` step 6 (village integration); `5aa894c` step 7 (silhouette on the lite build, from the A/B); `8979d6e` step 8 (CLAUDE.md) |
| nusantara-play-be | `phase-37-karakter` | `b8c95bb` (`main` = `origin/main`) | `044e32e` step 0 (report draft); `dcbda17` step 5 (character preference, migration, routes, tests); step 8: CLAUDE.md shared sections + this report (hash in the final message) |

Not pushed; no upstream set. `git diff --stat main..HEAD`: frontend 75 files changed, 4066 insertions(+), 125 deletions(-); backend (before the final commit) 10 files changed, 503 insertions(+), 2 deletions(-).

## 3. Changes

Frontend (nusantara-play-fe):
- `docs/design/karakter/<slug>/{laki-laki,perempuan}-{3d,2d}.jpg` (16 images, renamed from the untracked `Karakter/<Provinsi>/… _<Provinsi>.jpg`), `docs/design/karakter/README.md` (reading of every image and the page design), `docs/design/profil-karakter/contoh-tampilan-dashboard-profile.pdf` (renamed): the design team's references, committed.
- `lib/jelajah/engine/village-light.ts` (new): the village lights (Neutral tone mapping, neutralized colours, intensities), `villageLights`, `PREVIEW_LIGHT_COLORS`.
- `lib/jelajah/engine/display-color.ts` (new): the display model and its inverse (`albedoLinear`, `albedoHex`).
- `lib/jelajah/three/rumah-adat/common.ts`, `index.ts`, `gate.ts`, `lib/jelajah/three/village-geometry.ts`: `albedo(hex, lights)` from the model, the village's lights threaded in (replaces `DISPLAY_CURVE`).
- `components/jelajah/three/VillageScene3D.tsx`: Neutral tone mapping and the new lights; the procedural character instead of `player.glb` (no download), animation from ground speed and turn rate, Shift walks, `__nlVillage.character()`.
- `lib/jelajah/engine/see-through.ts`, `lib/jelajah/three/see-through.ts`: `SEE_THROUGH.keep` 0.25 (addendum), cache key v2.
- `lib/games/egrang/calibration.ts`, `components/games/egrang/EgrangRace.tsx`: `TOUCH_DEFAULT_OFFSET_MS`, `tapOffsetMs`, `readStoredBeatOffset` (addendum).
- `lib/character/` (new): `types.ts` (skin tones, genders, choice), `provinces.ts`, `animation.ts`, `blink.ts`, `preference.ts`, `use-character-choice.ts`, `page.ts`.
- `lib/jelajah/three/character/` (new): `rig.ts`, `builder.ts`, `body.ts`, `face.ts`, `atlas.ts`, `build.ts`, `animator.ts`, `costumes/` (`types.ts`, `kit.ts`, `base.ts`, `aceh.ts`, `sumatera-selatan.ts`, `jawa-tengah.ts`, `sulawesi-selatan.ts`, `kepulauan-riau.ts`, `index.ts`).
- `components/jelajah/three/CharacterPreview3D.tsx` (new): the page's 3D preview.
- `components/character/CharacterPage.tsx`, `CharacterBadge.tsx` (new); `app/(protected)/profile/karakter/page.tsx` (new route).
- `lib/api/character.ts` (new): `GET/PUT /users/me/character`.
- `app/(protected)/profile/page.tsx`, `components/ui/UserNav.tsx`: "Karakter" links.
- `components/jelajah/ProvinceExperience.tsx`: the choice to both scenes; `components/jelajah/ProvinceScene2D.tsx`: the 2d player badge.
- `.env.example`: `NEXT_PUBLIC_CHARACTER_SYNC`.
- Tests (new): `tests/jelajah/display-color.test.ts`, `tests/jelajah/village-light-identity.test.ts`, `tests/character/body.test.ts`, `animation.test.ts`, `costumes.test.ts`, `page.test.tsx`, `village.test.tsx`. Changed: `tests/jelajah/province-identity.test.ts`, `sumatera-selatan-identity.test.ts` (Phase 37 colour fingerprints with reasons), `see-through.test.ts` (25 %), `three-isolation.test.ts` (the preview's dynamic import), `tests/games/egrang-timing.test.ts` (touch default).
- `CLAUDE.md`: "Characters (Phase 37)", updates in "Village camera", "Rumah adat", "Egrang Batok timing", three.js isolation, Feature Modules, Env Vars; shared sections (direction, pending deployment, lint baseline, decisions).

Backend (nusantara-play-be):
- `src/modules/users/entities/user-character-preference.entity.ts`, `src/migrations/1795600000000-CreateUserCharacterPreferences.ts`, `src/modules/users/dto/update-character.dto.ts`, `src/modules/users/user-character.service.ts` (new): the preference.
- `src/modules/users/users.controller.ts`, `users.module.ts`: `GET/PUT /api/users/me/character`; `users.controller.spec.ts`: provider stub.
- Tests (new): `src/modules/users/user-character.service.spec.ts`, `test/user-character.e2e-spec.ts`.
- `CLAUDE.md` (shared sections), this report.

## 4. Decisions

- **Neutral tone mapping** instead of brighter ACES: ACES greys bright colours (cream #F3E6CF showed as #E1D8C9 even at higher intensity), Neutral shows mid-range colours almost unchanged. Light colours 60 % towards white keep a warm cast; background, fog and sky unchanged.
- **`albedo()` from a model, per province**: the neutral lights differ more between provinces (Kepulauan Riau's white light up to 23/255 in blue vs Aceh), so one measured curve no longer fits; the model is exact (2.5/255 against renders) and follows any future change of the lights.
- **One skinned mesh per character** (two material groups, an atlas, a 3-frame face texture): 2 draw calls + 2 for the silhouette, cheaper than the Kenney model (2 + 4); the blink is a texture offset (no upload); a skin change rewrites vertex colours and the face canvas (no rebuild).
- **Run at the village speed**: 4.2 m/s at full input is a run for the short-legged character; walking is reached with a part-way joystick or Shift (new, `SHIFT_WALK` 0.42). Speeds otherwise unchanged.
- **Reduced motion**: no idle motion and no turn lean; walk/run cycles (they show movement) and blinking stay.
- **Silhouette pass**: the two silhouette copies (fill, edge) draw the lite build of the character with the same skeleton: the A/B showed the full build three times cost up to +17 % frame time (section 8.6).
- **Comparison pose**: the renders next to the references use arms 43° out instead of a full T-pose (the game never T-poses; the hanging kebaya drapes are modelled for arms down).
- **Character page**: route `/profile/karakter`; the default preview province is Jawa Tengah (the design's first example); arrows also with ← / → while the preview has focus; the province name colour #8B6045 sampled from the PDF (light, 4.96:1) and #D9B28C (dark, 8.54:1); the selected ring and arrows brand terracotta #D4621A (the PDF's #D36118 is that colour rendered); the 2D still picture is a code-drawn SVG badge (no image files).
- **Storage**: tone stored as id 1..5 (the colours live in one frontend file); the backend refuses anything else (CHECK + DTO). With the flag on, a failed save keeps the local choice and says so.
- **`player.glb`** is no longer loaded but the file and `assets.player` stay (removing the field changes every scene fingerprint; cleanup list).

## 5. Deviations

- The province name uses Cinzel Decorative (the logotype font, as the prompt says); the PDF's lettering looks like plain Cinzel (no swashes).
- The profile PDF has "Profil" as a navbar link; the navbar was not changed (the prompt asks for entries on the profile page and in the account menu). Open question.
- No `.mp4`: there is no ffmpeg under `D:/tools/ffmpeg` (Playwright's own recorder ffmpeg was used for the `.webm` files).
- The 2D renders were described but not used (the prompt reserves them for a later phase).

## 6. Verification

Frontend (nusantara-play-fe), final state:

| command | result |
|---|---|
| `pnpm test` (vitest) | exit 0; 130 files, **1739 passed**, 0 failed, 0 skipped |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | 32 errors, 61 warnings: unchanged from the baseline; every new file clean; the touched files' only problem is `UserNav.tsx`'s existing no-img-element warning |
| `pnpm check:jelajah` | OK (every scene 195.6 KB of assets) |
| `pnpm build` (default Supabase mode, local placeholders) | exit 0; `/profile/karakter` static |
| `pnpm build` with `NEXT_PUBLIC_AUTH_MODE=local`, `BACKEND_ORIGIN=http://localhost:3002` | exit 0; 0 client chunks contain "supabase" |
| axe 4.10 (WCAG 2.0/2.1 A + AA) | **46 pages, 0 violations**: the 5 villages (full light + dark, lite, 2d), `/profile/karakter` at 390x844, 844x390, 1440x900 × light / dark × full / 2d, each before and after choosing (girl, tone 5, two province steps), `/profile` light and dark |
| `tests/games/egrang-ai.test.ts`, `egrang-timing.test.ts`, `egrang-juara.test.ts` | pass (AI calibration unchanged; touch default; the winner-only flash) |

Backend (nusantara-play-be):

| command | result |
|---|---|
| `npm test` (unit) | exit 0; 59 suites, **705 passed** |
| `npm run test:e2e` | 16 suites, 111 passed, 2 skipped (the documented events skips); the 4 upload suites first failed because the local MinIO container had lost its Docker network; after recreating it, 32/32 passed |
| `npm run build` | exit 0 |
| `npm run lint` | 218 errors, 29 warnings: unchanged; every new file clean |
| migration on `nusantara_play_dev` | `migration:run` → table with PK, FK (cascade) and both CHECKs; `migration:revert` → table gone, last migration back to 1795500000000; `migration:run` again → table back. `pg_dump -s` of the migrated table (dev) and the `synchronize()`d one (test) identical (only pg_dump's random `\restrict` token differs) |

Local services: PostgreSQL (Docker on D:), the backend on :3002 against the dev database, the Phase 19 fake Supabase on
:54329, MinIO; the harness aborts requests to the production API. **Production was never contacted.**

Disk: C: 11 GB free at the start and at the end; D: 336 → 335 GB.

Scratch (not in the repos): `D:/dev-cache/tmp/phase-37/` (scripts, the render page, perf data, logs; the `main`
worktree `main-wt` is still registered in the frontend repo: `git worktree remove D:/dev-cache/tmp/phase-37/main-wt`
when no longer needed; my attempt to remove it was declined by the session's permission check).

## 7. Manual checks

For the boss and the design team (Vercel preview of this branch, logged in):

**Character page**
1. Open the account menu (top right) → "Karakter" (or Profil → "Karakter"). Expected: two round avatars "Laki-laki" / "Perempuan" (the chosen one in colour on a terracotta ring, the other grey), the "Warna Kulit" card, the character in the middle on a soft glow with a soft shadow, terracotta arrows left and right, "JAWA TENGAH" below in the logotype font in a muted brown.
2. Click "Perempuan", then each skin swatch. Expected: the character changes at once; the swatch gets a terracotta ring.
3. Click the arrows through all five provinces. Expected: the costume changes (Aceh, Sumatera Selatan, Kepulauan Riau with the note "Pakaian sementara…", Jawa Tengah, Sulawesi Selatan) without a visible pause; the character keeps idling and blinking.
4. Drag the character left/right: it turns.
5. Keyboard only: Tab to the gender radios (← / → choose), the swatches, the arrows (Enter), the preview (← / → switch the province). A screen reader announces "Pakaian <provinsi>" after each switch.
6. Phone: the avatars and swatches sit in rows above the character, the arrows at its sides.
7. Reload: the choice is kept (this browser).

**Villages**
8. Open each village (`/jelajah/<provinsi>`). Expected: the player wears that province's costume with your gender and skin tone; standing still it breathes, shifts its weight, looks around and blinks; walking with the joystick part-way or Shift+W walks, full joystick or W alone runs (leaning forward, bigger swing); turning sharply it leans into the turn.
9. With "Reduce motion" on in the system: standing still it does not sway (it still blinks); walking/running still animate.
10. Walk behind a house: the wall/roof in front of the player fades to about a quarter (dithered), not fully; with the camera inside a house everything clears as before.
11. Tampilan → Peta 2D: the header shows a small badge of your character in the province's headwear.
12. Compare the colours with the references: cream walls, plinths and Kepulauan Riau's light blue now read as in the design renders; the village is brighter and a little more neutral but still warm.

**Egrang Batok (phone)**
13. Without a calibration, tap on the beat: "Tepat!" should come more often than before on a phone (taps get +30 ms); after a "Kalibrasi ketukan" the measured value replaces it.

**Design team**: please check each costume against your render (section 8.3 and `D:/dev-cache/screens/phase-37/compare/`) and say what to change; and send the Kepulauan Riau design.

## 8. Findings

### 8.1 The references (step 0)

#### What every render shares (read from the images)

Chibi art-toy proportions: the head is about 40 % of the height (without headwear), wider than the shoulders; small
body, short limbs, small rounded hands with a thumb, the arms in a T-pose. Smooth matte vinyl surfaces (no facets, no
outlines). Face: thick black eyebrows angled down towards the nose, half-closed eyes (a heavy upper lid line, white
lower half with a large black iris looking to the side), a small triangular nose, a small sideways smirk, large rosy
cheeks; the female characters add eyelashes at the outer corners. Short black hair with a few thick pointed locks
(male), black hair with a bob, bun or sanggul (female, Aceh in a hijab). Slip-on slippers (black or brown) or sandals.
The skin in all renders is one light-medium warm tone (the user chooses one of five tones in the app).

#### Each render (my reading, checked against the owner's)

| province | Laki-laki 3D | Perempuan 3D |
|---|---|---|
| Aceh | **Meukeutop**: a tall rounded crown woven in red, green and yellow stripes and checks, studded with round gold/pearl ornaments, a small gold crest on top, wrapped at the bottom by a wide black band with gold scrolls and a large round gold medallion with pearls at the front. Black knee-length top (stand collar, a column of gold buttons, two gold embroidered borders down the front, gold diamond motifs, gold cuffs), a short gold songket waist cloth over the hips, wide black trousers to the ankle, black slippers. | **Gold crown** of pointed leaf shapes (a fan) with gold tassel dangles at both temples and a row of small dangles along its band, over a **light gold hijab** that covers the hair and wraps the neck. Maroon long-sleeved top, open at the front with gold embroidered borders and cuffs, layered gold necklaces (crescents), a **gold songket skirt** with diamond motifs to below the knee over **maroon trousers** with gold hems, maroon sandals. |
| Sumatera Selatan | **Tanjak**: a tall pointed head cloth, red with a gold diamond grid and a gold band. A long red coat open at the front with gold trim, a red inner top with stand collar, a three-strand gold necklace, a gold belt buckle, a red/black/gold songket panel in front, red trousers with gold hems, black slippers. | **Aesan gede**: a gold crown plate with flower ornaments and a fan of gold flowers on stalks, black bob hair. A gold-yellow top (songket texture) with a red and gold collar cape, layered gold necklaces, a gold belt with an oval buckle, gold bangles, a **red and gold songket skirt** in horizontal zigzag bands to mid-calf, black slippers. |
| Jawa Tengah | **Blangkon/iket**: brown batik head cloth with a knot at the back and a pointed tip, spiky black hair. Black **beskap** (stand collar, gold piping and buttons), a brown belt with a gold buckle, a **keris** with a gold sheath at the belt, a **brown batik jarik** (parang: white S-shapes on brown) to the calf, black slippers. | Hair in a **sanggul** (a bun at the back) with gold ornaments standing on top and **jasmine strands** hanging beside the face. Black **kebaya** with gold trim, a gold pendant, a **gold belt** (slepe) at the waist, long sleeves with wide hanging drapes, **brown batik jarik** (parang), black slippers. (The owner reads a sash: in the 3D render the waist piece is a gold belt; the hanging drapes are the kebaya's sleeves.) |
| Sulawesi Selatan | Black **songkok** (a flat-topped cap) with two gold bands, a black jacket (stand collar with gold embroidery, gold buttons, gold cuff bands), a black and gold striped sash at the waist, a **lipa' sabbe** checked sarong in magenta-pink and green with thin gold lines to the knee, black trousers, brown slippers. (The owner reads red-green: the check is a strong magenta-pink.) | **Gold leaf tiara** (a gold band with a fan of leaf shapes), black hair, gold dangling earrings. A **turquoise baju bodo** (loose, long sleeves) with a vertical cluster of nine **gold discs** at the front, a magenta-pink and green **checked sarong** to mid-calf, brown sandals. |

The 2D versions show the same costumes flat (no shading, no outline); the Jawa Tengah 2D boy also stands in the
art-style PDF. They match the 3D renders except: the 2D Sumatera Selatan girl has small gold stud earrings; the 2D
Jawa Tengah girl's sleeve drapes hang on one side only.

#### The character page design (profile PDF, 7 pages)

Page 1 title; page 2 the Jelajah map with "Profil" in the navbar; pages 3 to 6 the character page: two round avatars
"Laki-laki" / "Perempuan" top left (the selected one in colour on a terracotta disc, the other greyscale; both show the
head and shoulders in a plain white T-shirt, no costume), the "Warna Kulit" card top right (five round swatches on a
white rounded card with a soft shadow), the character in the centre on a soft radial cream glow with a soft oval
shadow under its feet, terracotta triangle arrows left and right of it, and the province name below in large capitals
in the logotype font ("JAWA TENGAH", "SUMATERA SELATAN") in a muted brown (not terracotta). Page 7: the five skin tones
#FFDDC8, #FFBD95, #EFAA80, #D18E66, #8B6046.

Differences from the owner's reading: Aceh L's meukeutop is woven in red, green and yellow with gold studs (the owner
names only the black/gold band and the medallion); Jawa Tengah P's waist piece is a gold belt (slepe) and the "sash" are
the kebaya's long hanging sleeve drapes; Sulawesi Selatan's checks are magenta-pink and green (not red); Aceh P wears
maroon sandals, Sumatera Selatan P black slippers. Colours sampled from the profile PDF (page 3 rendered at 96 dpi):
province name #8B6045 (the muted brown, almost exactly the darkest skin tone #8B6046), labels #994211, the selected ring
and the arrows #D36118 (≈ brand terracotta #D4621A), page background #FBE6C6.

#### Plan (step 0, as written before the work)

**Lighting (step 1).** `lib/jelajah/engine/village-light.ts` (pure): Khronos PBR Neutral tone mapping instead of ACES,
each province's light colours pulled 60 % of the way to white (still warm), ambient 2.6 + sun 1.9 (three.js lights are
physically based: Lambert = albedo × light / π). Probe (white / cream #F3E6CF / light blue #9FC9DD / skin #FFDDC8 shown
as): ACES 1.45 + 1.3 warm (until now) #D4C5AE / #D0B890 / #94A294 / #D6B38B; ACES brighter #E4E1DC / #E1D8C9 /
#B7CACD / #E5D5C6 (grey); Neutral 2.6 + 1.9 #F4E7DA / #F1D8B5 / #A1C4CB / #F4C8AA (chosen). `albedo()` gets an exact
display model (`lib/jelajah/engine/display-color.ts`: Lambert ÷ π, the Neutral tone map, sRGB; checked against
renders within 2.5/255) per province's lights instead of the measured Aceh curve, because the neutral lights differ more
between provinces (Kepulauan Riau's white light by up to 23/255 in blue).

**Body (step 2).** One `SkinnedMesh` per character built in code (`lib/jelajah/three/character/`): a 13-bone skeleton
(root/hips, spine, chest, head, upper and lower arms, thighs, shins), every part a three.js primitive (sphere head,
lathe torso and skirts, capsule limbs, rounded boxes) bound rigidly to one bone, skirts and long coat hems blended
between the hips and the thighs (so the legs never poke through). Two materials (geometry groups): the body (vertex
colours × one shared 512 px pattern atlas: a white tile for plain parts, songket, batik parang, the checked lipa',
tanjak and meukeutop weaves, the zigzag songket skirt) and the head (a 3-frame face canvas: open, half, closed; the
blink only moves the texture offset, nothing is re-uploaded). Skin = the user's tone through `albedo()` on the skin
vertices and as the face canvas's background. Silhouette (fill + edge) = two copies of the one skinned mesh as today.
Per character: 2 draw calls + 2 silhouette + 1 blob shadow (the Kenney player had 2 + 4 + 1).

**Costumes (step 4).** Per province and gender one builder adding parts to the shared body: headwear, top, waist
cloth / belt, bottom, footwear, accessories; data (palettes sampled from the renders) in `lib/character/`. Kepulauan
Riau: a neutral shirt + sarong in the site palette, `provisional`. Triangle estimates (full / lite): body 2.0k / 1.0k,
hair 0.3k–0.6k / 0.2k–0.3k, costume 1.0k–2.6k / 0.5k–1.2k (crowns, dangles, jasmine strands, necklaces, buttons dropped
or simplified on lite); total ≤ 5.5k / ≤ 2.6k (budget 6k / 3k), tested per province and gender.

**Animation (step 3).** Pure (`lib/character/animation.ts`, `blink.ts`), applied to the bones each frame: idle
(breathing in the chest, a slow weight shift in the hips, a slow head look), walk and run cycles (arm and leg swing, knee
bend, body bob; run with a forward lean and a bigger swing), weights from the measured ground speed (idle < 0.2 m/s,
walk up to 2.2 m/s, run from 3.6 m/s, blended in between; the village speed stays 4.2 m/s at full input, so the keyboard
runs; Shift walks), a roll into turns from the turn rate. Blink every 2 to 6 s (seeded random), 150 ms close-open,
20 % double blinks. Reduced motion: no idle sway, no turn lean; walking, running and blinking stay.

**Character page (step 5).** `/profile/karakter` (protected), links in the profile page ("Karakter") and the account
menu. Gender radio group (two round avatars), skin-tone radio group (five swatches), the 3D preview
(`components/jelajah/three/CharacterPreview3D.tsx`, `next/dynamic`, idle + blink, drag to rotate) between two arrow
buttons that switch the province, the province name in Cinzel Decorative in #8B6045 (light theme), a polite live
region. 2d tier, reduced data (`Save-Data`, `prefers-reduced-data`) or no WebGL: a static SVG instead, three.js never
requested. Storage: `localStorage['np_character_v1']` (try/catch); backend `user_character_preferences` + `GET/PUT
/api/users/me/character`, behind `NEXT_PUBLIC_CHARACTER_SYNC` (off until deployed; then the account wins).

**Integration (step 6).** The village player = the province's costume + the user's gender and tone (full and lite
builds); the 2d tier shows a small SVG badge of the character.

**Addendum.** Egrang Batok touch taps −30 ms while nothing is calibrated (done in step 1's commit set, own commit); the
see-through keeps walls and roofs at about 25 % (dithered, soft edge) except inside a building's volume; the "JUARA!"
flash stays for the winner (test).


#### Baseline (`main`, production build)

`main` (`bfcc9c7`, worktree build in `D:/dev-cache/tmp/phase-37/main-wt`, `next start` on :3102), local backend on
:3002 (dev database), the Phase 19 fake Supabase; headless Chrome + SwiftShader, CPU 4x, one round per row (the final
A/B in step 7 interleaves `main` and the branch, 3 rounds). First view: 4 s standing + 4 s walking (W held); through a
house: the player in front of the house nearest the spawn, the camera behind it (pitch 25°), 3 s. Data:
`D:/dev-cache/tmp/phase-37/perf/baseline-main.json`; screenshots `D:/dev-cache/screens/phase-37/baseline/`.

| province | viewport | tier | first view fps (standing / walking) | draw calls | triangles k | through-house fps | draw calls | triangles k |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr2 | full | 9.9 (10.2 / 9.6) | 43 | 27.3 | 7.6 | 45 | 28.3 |
| sumatera-selatan | phone 390x844 dpr2 | lite | 14.9 (15.7 / 14.2) | 35 | 15.4 | 11.9 | 35 | 16.1 |
| sumatera-selatan | desktop 1440x900 | full | 7.7 (8 / 7.5) | 46 | 27.6 | 5.8 | 58 | 30.1 |
| sumatera-selatan | desktop 1440x900 | lite | 9.8 (10.1 / 9.5) | 38 | 15.7 | 7.9 | 45 | 17.2 |
| aceh | phone 390x844 dpr2 | full | 10.2 (10.3 / 10.1) | 34 | 24.1 | 7.2 | 37 | 25.3 |
| aceh | phone 390x844 dpr2 | lite | 16.2 (16.8 / 15.6) | 28 | 12.8 | 12.5 | 29 | 13.8 |
| aceh | desktop 1440x900 | full | 7.8 (7.9 / 7.7) | 35 | 24.2 | 6 | 44 | 26.2 |
| aceh | desktop 1440x900 | lite | 9.6 (9.9 / 9.3) | 29 | 12.8 | 7.6 | 34 | 14.2 |
| kepulauan-riau | phone 390x844 dpr2 | full | 9.8 (10.2 / 9.4) | 32 | 28.1 | 7.7 | 43 | 30.2 |
| kepulauan-riau | phone 390x844 dpr2 | lite | 15.7 (16 / 15.4) | 24 | 15.2 | 13 | 33 | 16.7 |
| kepulauan-riau | desktop 1440x900 | full | 7.8 (8.1 / 7.6) | 35 | 28.3 | 5.7 | 49 | 31.7 |
| kepulauan-riau | desktop 1440x900 | lite | 9.5 (9.8 / 9.1) | 27 | 15.4 | 7.4 | 37 | 17.2 |
| jawa-tengah | phone 390x844 dpr2 | full | 8.9 (9.2 / 8.6) | 29 | 24.3 | 7.2 | 34 | 25.5 |
| jawa-tengah | phone 390x844 dpr2 | lite | 14.1 (14.7 / 13.5) | 22 | 15.9 | 11.9 | 24 | 17 |
| jawa-tengah | desktop 1440x900 | full | 7.3 (7.6 / 7) | 30 | 24.4 | 5.9 | 41 | 27.4 |
| jawa-tengah | desktop 1440x900 | lite | 8.9 (9.5 / 8.4) | 24 | 16 | 7.2 | 29 | 17.9 |
| sulawesi-selatan | phone 390x844 dpr2 | full | 10.8 (11.4 / 10.1) | 30 | 14.7 | 7.8 | 38 | 17.3 |
| sulawesi-selatan | phone 390x844 dpr2 | lite | 15.3 (16.2 / 14.5) | 24 | 9.2 | 12.8 | 27 | 10.4 |
| sulawesi-selatan | desktop 1440x900 | full | 8.2 (8.2 / 8.1) | 33 | 15 | 6.5 | 45 | 18.2 |
| sulawesi-selatan | desktop 1440x900 | lite | 9.6 (9.7 / 9.6) | 27 | 9.5 | 8 | 35 | 11.1 |



### 8.2 Lighting: before and after (step 1)

Probe (displayed colour, average of a top and a front face; ACES = until now, Neutral = now):

| input | ACES 1.45 + 1.3, Aceh's warm lights | Neutral 2.6 + 1.9, neutralized |
|---|---|---|
| white #FFFFFF | #D4C5AE | #F4E7DA |
| cream #F3E6CF | #D0B890 | #F1D8B5 |
| light blue #9FC9DD | #94A294 | #A1C4CB |
| skin #FFDDC8 | #D6B38B | #F4C8AA |
| skin #8B6046 | #773A1A | #8B5125 |
| grass #6E9A3E | #5B7616 | #6B941C |

With `albedo()` (the colours the houses and the character are painted with), the rumah adat palettes now show
as sampled (shown colour, largest channel error in brackets; "before" = the Phase 35 curve's clamp):

| style | key | sampled | before | now |
|---|---|---|---|---|
| krong-bade | roof | #D4621C | #D4621C (0) | #D4611C (1) |
| krong-bade | roofShade | #C24E1E | #C24E1E (0) | #C24E1E (0) |
| krong-bade | trim | #F4AE52 | #D4AE52 (32) | #F3AE52 (1) |
| krong-bade | trimDeep | #E08A2E | #D48A2E (12) | #E08A2E (0) |
| krong-bade | wood | #4A2A16 | #4A2A16 (0) | #4A2A16 (0) |
| krong-bade | woodDark | #2E1709 | #2E1709 (0) | #2E1709 (0) |
| krong-bade | wall | #331A0D | #331A0D (0) | #33190D (1) |
| krong-bade | base | #F1DDBB | #D4C5AE (29) | #F1DDBB (0) |
| krong-bade | baseShade | #E3CFAE | #D4C5AE (15) | #E3CFAE (0) |
| krong-bade | accent | #F3E6CF | #D4C5AE (33) | #F3E6CF (0) |
| krong-bade | accent2 | #E8A034 | #D4A034 (20) | #E8A035 (1) |
| rumah-limas | roof | #DA6C25 | #D46C25 (6) | #DA6C25 (0) |
| rumah-limas | roofShade | #C65A1F | #C65A1F (0) | #C6591F (1) |
| rumah-limas | trim | #F0B866 | #D4B866 (28) | #F0B866 (0) |
| rumah-limas | trimDeep | #D9963F | #D4963F (5) | #D9963F (0) |
| rumah-limas | wood | #4A2E1C | #4A2E1C (0) | #4B2F1C (1) |
| rumah-limas | woodDark | #2C1A0B | #2C1A0B (0) | #2C1B0B (1) |
| rumah-limas | wall | #3A2210 | #3A2210 (0) | #3A2110 (1) |
| rumah-limas | base | #F3E3C8 | #D4C5AE (31) | #F3E3C8 (0) |
| rumah-limas | baseShade | #E3CFAE | #D4C5AE (15) | #E3CFAE (0) |
| rumah-limas | accent | #F4AE52 | #D4AE52 (32) | #F3AE52 (1) |
| rumah-limas | accent2 | #5B3A1F | #5B3A1F (0) | #5C3B1F (1) |
| joglo | roof | #D95E1E | #D45E1E (5) | #D95E1E (0) |
| joglo | roofShade | #C9521A | #C9521A (0) | #C9521A (0) |
| joglo | trim | #F5B651 | #D4B651 (33) | #F3B651 (2) |
| joglo | trimDeep | #E39A3A | #D49A3A (15) | #E39A3A (0) |
| joglo | wood | #7A3B18 | #7A3B18 (0) | #793A18 (1) |
| joglo | woodDark | #3E1809 | #3E1809 (0) | #3E1809 (0) |
| joglo | wall | #483025 | #483025 (0) | #483125 (1) |
| joglo | base | #F1DFC0 | #D4C5AE (29) | #F1DFC0 (0) |
| joglo | baseShade | #E1CBA6 | #D4C5A6 (13) | #E1CBA6 (0) |
| joglo | accent | #301005 | #301005 (0) | #301005 (0) |
| joglo | accent2 | #341308 | #341308 (0) | #341308 (0) |
| belah-bubung | roof | #D7662B | #D4662B (3) | #D7662A (1) |
| belah-bubung | roofShade | #C4521F | #C4521F (0) | #C4521F (0) |
| belah-bubung | trim | #F4AE52 | #D4AE52 (32) | #F3AE52 (1) |
| belah-bubung | trimDeep | #E39A3A | #D49A3A (15) | #E39A39 (1) |
| belah-bubung | wood | #5C3E28 | #5C3E28 (0) | #5D3E28 (1) |
| belah-bubung | woodDark | #2E1A0E | #2E1A0E (0) | #2E190E (1) |
| belah-bubung | wall | #93B4D6 | #93B4AE (40) | #93B4D6 (0) |
| belah-bubung | base | #EECFA1 | #D4C5A1 (26) | #EECFA0 (1) |
| belah-bubung | baseShade | #E5CDA8 | #D4C5A8 (17) | #E5CDA8 (0) |
| belah-bubung | accent | #E2A64E | #D4A64E (14) | #E2A64E (0) |
| belah-bubung | accent2 | #B5452E | #B5452E (0) | #B5442F (1) |

Before / after first views (same viewpoint, `main` vs the branch): `D:/dev-cache/screens/phase-37/lighting/<slug>-first-{390x844,1440x900}-before-after.png`;
houses alone: `D:/dev-cache/screens/phase-37/rumah-adat/<slug>-main-<view>-before-after-reference.png` (before | after | reference).
Reading: the creams of the Krong Bade, Limas and Joglo bases read cream (were grey-beige), the gold trims read gold
(were khaki), Kepulauan Riau's walls read light blue (were grey-blue); its walls facing away from the sun read a little
lavender (ambient light only). The whole village is brighter; greens are a little more saturated; the sky, fog and
background colours are unchanged, so the first view stays warm.

### 8.3 The characters next to the references

`D:/dev-cache/screens/phase-37/compare/<slug>-<gender>-vs-reference.png` (reference | full | lite | back) and
`kepulauan-riau-provisional.png`. Triangles (full / lite): aceh laki-laki 5404 / 2296; aceh perempuan 5670 / 2286; sumatera-selatan laki-laki 5356 / 2202; sumatera-selatan perempuan 5898 / 2250; jawa-tengah laki-laki 4990 / 2196; jawa-tengah perempuan 5638 / 2234; sulawesi-selatan laki-laki 5308 / 2286; sulawesi-selatan perempuan 4916 / 2004; kepulauan-riau laki-laki 3740 / 1602; kepulauan-riau perempuan 3916 / 1652

What differs from the references (honest list):
- All: proportions, face, colours and costume pieces follow the renders; surfaces are smooth low-poly (no fabric folds,
  no embroidery relief: gold borders are plain strips and rings); hands are mittens with a thumb; hair locks are cones.
  The eyes are drawn on the face texture (no eyelid geometry); the irises glance to one side like the renders.
- Aceh L: the meukeutop band flares a little at the bottom; the woven crown is a striped weave with small gold studs
  (the render has many pearl studs and a taller ornate crest). Aceh P: the crown is a fan of plain gold leaves (the
  render's leaves are filigree); the hijab is two shells (front opening) and a neck wrap.
- Sumatera Selatan L: the tanjak is a rounded cone, shorter and less sharply folded. P: the aesan gede plate is a flat
  oval (no flower relief); the flowers are discs on stalks.
- Jawa Tengah L: the blangkon is a batik cap with a knot (the render's tip and folds are simpler here); the keris is a
  hilt and a straight sheath. P: the sanggul ornaments are gold balls on pins; the jasmine strands are bead chains; the
  long sleeve drapes hang from the forearms (they look like blades in a raised-arm pose).
- Sulawesi Selatan L: close to the render. P: the baju bodo is fitted (the render's is looser); nine flat discs.
- Kepulauan Riau: provisional neutral outfit (cream shirt or amber top, a terracotta check sarong).
- The patterns are simplified repeats drawn in code (parang, songket, zigzag, checks) at a coarser scale than the
  renders' woven detail.

### 8.4 The character page

`D:/dev-cache/screens/phase-37/page/page-{390x844,844x390,1440x900}-{light,dark}-{full,2d}.png`. Compared with the PDF
(pages 3 to 6): same elements and arrangement on desktop; the avatars are code-drawn badges (the PDF shows rendered
heads in a white T-shirt); the swatch card, ring colours, arrows and name colour as sampled. Phones stack the avatars,
the swatches, the preview with the arrows at its sides and the name. Contrast: name #8B6045 on #FEF3E2 4.96:1 (dark
#D9B28C on #2A1A0E 8.54:1), arrows and ring #D4621A 3.44:1 on cream, 4.44:1 on brown.

### 8.5 Recordings

`D:/dev-cache/screens/phase-37/recordings/`: `village-idle-blink-jawa-tengah.webm` (12 s close-up from the front:
breathing, weight shift, head look, blinks), `village-walk-shift-sulawesi-selatan.webm` (Shift + A/W/D),
`village-run-aceh.webm` (A/W/D/S: run, turn lean), `character-page-switching-provinces-1440x900.webm` (all provinces,
the girl, every skin tone, drag to rotate).

### 8.6 Performance (A/B)

Production builds, `main` (`bfcc9c7`, worktree build on :3102) and the branch (:3101) interleaved in ONE session
(round order alternates), headless Chrome + SwiftShader, CPU 4x, 2 rounds per row; per sample: load, settle, the first
view 4 s standing + 4 s walking (W held: the character runs), then the "through a house" view 3 s (the player in front
of the house nearest the spawn, the camera behind it, pitch 25°). Frame time = 1000 / fps. A first run with 3 rounds was
stopped after 9 samples (about 100 s per sample: 3.3 h) and restarted with 2 rounds. Data:
`D:/dev-cache/tmp/phase-37/perf/village-ab.json`, `village-ab-full2.json`; screenshots `D:/dev-cache/screens/phase-37/ab*/`.

**Run 1 (full and lite), as built at step 6:**

| province | viewport | tier | first view fps main → branch | frame time | through-house fps main → branch | frame time | draw calls (first / house) main → branch | triangles k (first / house) main → branch |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr2 | full | 8.6 → 7.3 | +17.0 % | 6.3 → 5.0 | +26.3 % | 43/45 → 41/43 | 27.3/28.3 → 41.1/42 |
| sumatera-selatan | phone 390x844 dpr2 | lite | 15.1 → 14.4 | +4.8 % | 12.4 → 11.2 | +10.7 % | 35/35 → 33/33 | 15.4/16.1 → 19.7/20.4 |
| sumatera-selatan | desktop 1440x900 | full | 7.7 → 7.5 | +3.4 % | 6.2 → 6.0 | +2.5 % | 46/58 → 44/56 | 27.6/30.1 → 41.4/43.9 |
| sumatera-selatan | desktop 1440x900 | lite | 9.6 → 9.4 | +1.1 % | 7.8 → 7.6 | +3.3 % | 38/45 → 36/43 | 15.7/17.2 → 20/21.5 |
| aceh | phone 390x844 dpr2 | full | 10.1 → 9.4 | +6.9 % | 7.1 → 6.8 | +4.4 % | 34/37 → 32/35 | 24.1/25.3 → 38/39.2 |
| aceh | phone 390x844 dpr2 | lite | 15.4 → 15.3 | +1.0 % | 12.2 → 12.0 | +1.7 % | 28/29 → 26/27 | 12.8/13.8 → 17.4/18.4 |
| aceh | desktop 1440x900 | full | 7.5 → 7.3 | +3.4 % | 6.0 → 5.5 | +9.0 % | 35/44 → 33/42 | 24.2/26.2 → 38.1/40.1 |
| aceh | desktop 1440x900 | lite | 9.6 → 9.3 | +2.1 % | 7.7 → 7.3 | +5.5 % | 29/34 → 27/32 | 12.8/14.2 → 17.4/18.8 |
| kepulauan-riau | phone 390x844 dpr2 | full | 9.7 → 9.4 | +2.6 % | 7.8 → 7.3 | +6.1 % | 32/43 → 30/41 | 28.1/30.2 → 37/39.1 |
| kepulauan-riau | phone 390x844 dpr2 | lite | 15.4 → 15.3 | +1.0 % | 13.1 → 12.8 | +2.7 % | 24/33 → 22/31 | 15.2/16.7 → 17.7/19.2 |
| kepulauan-riau | desktop 1440x900 | full | 7.7 → 7.2 | +6.3 % | 5.8 → 5.2 | +11.5 % | 35/49 → 33/47 | 28.3/31.7 → 37.2/40.6 |
| kepulauan-riau | desktop 1440x900 | lite | 9.4 → 9.3 | +0.5 % | 7.4 → 7.2 | +2.8 % | 27/37 → 25/35 | 15.4/17.2 → 17.9/19.7 |
| jawa-tengah | phone 390x844 dpr2 | full | 8.6 → 8.3 | +4.8 % | 7.4 → 6.8 | +8.0 % | 29/34 → 27/32 | 24.3/25.5 → 37/38.2 |
| jawa-tengah | phone 390x844 dpr2 | lite | 13.6 → 13.4 | +1.5 % | 12.0 → 11.7 | +2.6 % | 22/24 → 20/22 | 15.9/17 → 20.2/21.2 |
| jawa-tengah | desktop 1440x900 | full | 7.2 → 6.9 | +4.3 % | 5.6 → 5.2 | +7.7 % | 30/41 → 28/39 | 24.4/27.4 → 37/40.1 |
| jawa-tengah | desktop 1440x900 | lite | 8.5 → 8.4 | +1.2 % | 7.2 → 6.8 | +5.1 % | 24/29 → 22/27 | 16/17.9 → 20.3/22.2 |
| sulawesi-selatan | phone 390x844 dpr2 | full | 10.8 → 10.1 | +6.4 % | 8.2 → 7.8 | +5.8 % | 30/38 → 28/36 | 14.7/17.3 → 28.3/30.9 |
| sulawesi-selatan | phone 390x844 dpr2 | lite | 16.3 → 15.9 | +1.9 % | 13.1 → 12.8 | +2.3 % | 24/27 → 22/25 | 9.2/10.4 → 13.7/14.9 |
| sulawesi-selatan | desktop 1440x900 | full | 8.1 → 7.7 | +6.5 % | 6.3 → 6.3 | +1.6 % | 33/45 → 31/43 | 15/18.2 → 28.7/31.8 |
| sulawesi-selatan | desktop 1440x900 | lite | 9.8 → 9.7 | +0.5 % | 7.8 → 7.8 | -1.3 % | 27/35 → 25/33 | 9.5/11.1 → 14/15.6 |

full: first-view frame time change 2.6 % to 17.0 % (mean 6.2 %); through-house 1.6 % to 26.3 % (mean 8.3 %)

lite: first-view frame time change 0.5 % to 4.8 % (mean 1.6 %); through-house -1.3 % to 10.7 % (mean 3.5 %)

The full tier was slower, mostly where the character fills more of the screen (phone): the silhouette pass skinned and
drew the full ~5k-triangle character twice more (it was about 1k triangles with the Kenney model). Fix (`5aa894c`): the
two silhouette copies draw the LITE build (same bones and outline, about 40 % of the triangles). The lite tier was not
affected (it already used the lite build for all three).

**Run 2 (full tier, after the fix):**

| province | viewport | tier | first view fps main → branch | frame time | through-house fps main → branch | frame time | draw calls (first / house) main → branch | triangles k (first / house) main → branch |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr2 | full | 10.1 → 9.7 | +4.1 % | 7.2 → 7.0 | +2.1 % | 43/45 → 41/43 | 27.3/28.3 → 34.8/35.7 |
| sumatera-selatan | desktop 1440x900 | full | 7.7 → 7.6 | +1.3 % | 6.2 → 6.0 | +1.7 % | 46/58 → 44/56 | 27.6/30.1 → 35.1/37.5 |
| aceh | phone 390x844 dpr2 | full | 10.1 → 9.9 | +2.0 % | 7.0 → 7.3 | -3.4 % | 34/37 → 32/35 | 24.1/25.3 → 31.8/33 |
| aceh | desktop 1440x900 | full | 7.7 → 7.5 | +2.0 % | 5.9 → 5.8 | +2.6 % | 35/44 → 33/42 | 24.2/26.2 → 31.9/33.9 |
| kepulauan-riau | phone 390x844 dpr2 | full | 9.9 → 9.8 | +1.5 % | 7.8 → 7.6 | +2.0 % | 32/43 → 30/41 | 28.1/30.2 → 32.7/34.8 |
| kepulauan-riau | desktop 1440x900 | full | 7.7 → 7.5 | +2.7 % | 5.7 → 5.7 | +0.9 % | 35/49 → 33/47 | 28.3/31.7 → 33/36.3 |
| jawa-tengah | phone 390x844 dpr2 | full | 8.8 → 8.4 | +4.8 % | 7.4 → 7.2 | +2.8 % | 29/34 → 27/32 | 24.3/25.5 → 31.4/32.6 |
| jawa-tengah | desktop 1440x900 | full | 7.3 → 7.1 | +2.8 % | 5.6 → 5.4 | +3.7 % | 30/41 → 28/39 | 24.4/27.4 → 31.4/34.5 |
| sulawesi-selatan | phone 390x844 dpr2 | full | 11.1 → 10.6 | +5.7 % | 8.3 → 7.9 | +3.8 % | 30/38 → 28/36 | 14.7/17.3 → 22.3/24.9 |
| sulawesi-selatan | desktop 1440x900 | full | 8.3 → 8.0 | +3.8 % | 6.5 → 6.5 | +1.6 % | 33/45 → 31/43 | 15/18.2 → 22.6/25.8 |

full: first-view frame time change 1.3 % to 5.7 % (mean 3.1 %); through-house -3.4 % to 3.8 % (mean 1.8 %)

Result: full tier first view +1.3 % to +5.7 % frame time (mean +3.1 %), through a house −3.4 % to +3.8 % (mean +1.8 %);
lite (run 1) first view +0.5 % to +4.8 % (mean +1.6 %; fps never more than 5 % below `main`), through a house −1.3 % to
+10.7 % (Sumatera Selatan phone, the noisiest row: single samples there vary by about ±1 fps). Draw calls −2
everywhere (the character is one mesh + two silhouette copies; the Kenney model was two meshes + four copies). Triangles
at most 37.5k full / 22.2k lite (budget 100k). The see-through change (25 % kept) is part of the "through a house"
numbers. JS (gzip, transferred, cache off, 1440x900): `/jelajah/aceh` full 636.1 → 652.9 KB (+16.8; `player.glb`, 95.5 KB, is no longer downloaded), 2d 344.3 → 347.2 KB; `/jelajah` +0.5 KB; `/profile` 296.5 → 305.7 KB;
`/profile/karakter` 560.8 KB full (three.js + the character code), 301.4 KB on the 2d tier (no three.js).

### 8.7 Addendum

- Egrang Batok touch: `tapOffsetMs('touch', null)` = 30, mouse / keyboard 0, a stored calibration (also 0) replaces it
  (`tests/games/egrang-timing.test.ts`). The offset is applied only in the race component's tap handler; the AI and the
  headless runners never pass it, so `egrang-ai.test.ts` (300 seeded races per level, targets 75 / 50 / 30 ± 10) passes
  with the same deterministic races as in Phase 36 (Bambu 78.0 / 47.3 / 28.3 %, Batok 77.0 / 47.7 / 29.7 %, the rates
  recorded then); the timing tests' "Tepat!" cases (taps judged at their own time) pass unchanged.
- See-through: 0.75 fade outside a building (a quarter of the pixels stay, dithered, soft edge), 1 inside;
  `tests/jelajah/see-through.test.ts`. Screenshots `D:/dev-cache/screens/phase-37/ab/*-through-house.png`.
- "JUARA!": `tests/games/egrang-juara.test.ts` "flashes only for the racer who crossed first" passes (no change).

## 9. Out-of-scope observations

- `public/jelajah/assets/v1/player.glb` and `SceneDefinition.assets.player` are no longer used (removing the field
  changes every scene fingerprint; the Kenney Mini Characters entry in `ASSET_LICENSES.md` can go with it).
- The local MinIO container had lost its Docker network (stale after a Docker restart); `docker compose … up
  --force-recreate minio` fixed it (data volume kept).
- The backend's root `tsconfig.json` type check reports 38 old errors (`blockchain/`, `safe-query-logger.spec.ts`); the
  build (`tsconfig.build.json`) is clean. Unchanged by this phase.

## 10. Open questions

1. Kepulauan Riau's costume: when will the design team send it? The provisional outfit is marked in code and on the page.
2. Should "Profil" become a navbar link (as in the profile PDF)? Today it is in the account menu.
3. Keyboard walking: is Shift-to-walk wanted, or should the keyboard walk by default and run with Shift?
4. The province name font: Cinzel Decorative (the logotype font) as asked, or plain Cinzel as in the PDF lettering?
5. The 2D flat characters for the mini games: which games first (Egrang's racers use the old drawn figures)?

## 11. Ready for next phase?

Yes. The account sync needs the backend deploy (Pending deployment 6c, 7, then 11a) before
`NEXT_PUBLIC_CHARACTER_SYNC=true`.
