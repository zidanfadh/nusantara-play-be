# Phase 37: Village revision part 3: province characters, the character page under Profil, neutral village lighting

<!-- Draft: sections are filled step by step; the final version replaces this note. -->

## Step 0: preflight, references, plan, baseline

### Preflight

- Both repos on `main` = `origin/main` after `git fetch` (frontend `bfcc9c7`, backend `b8c95bb`); `git branch -r
  --no-merged origin/main` lists nothing in either repo, so every earlier phase branch is merged. Branch
  `phase-37-karakter` created from `main` in both repos (no upstream set).
- Disk: C: 11 GB free, D: 336 GB free at the start.
- The design files were untracked: moved to tidy names and committed in step 0 (`docs/design/karakter/<slug>/
  {laki-laki,perempuan}-{3d,2d}.jpg`, `docs/design/profil-karakter/contoh-tampilan-dashboard-profile.pdf`; the
  art-style PDF was already committed).

### The references

Every image and both PDFs were looked at; the reading of each render, the comparison with the owner's reading and the
page design are in `nusantara-play-fe/docs/design/karakter/README.md` (copied into section 8 of the final report).
Differences from the owner's reading: Aceh L's meukeutop is woven in red, green and yellow with gold studs (the owner
names only the black/gold band and the medallion); Jawa Tengah P's waist piece is a gold belt (slepe) and the "sash" are
the kebaya's long hanging sleeve drapes; Sulawesi Selatan's checks are magenta-pink and green (not red); Aceh P wears
maroon sandals, Sumatera Selatan P black slippers. Colours sampled from the profile PDF (page 3 rendered at 96 dpi):
province name #8B6045 (the muted brown, almost exactly the darkest skin tone #8B6046), labels #994211, the selected ring
and the arrows #D36118 (≈ brand terracotta #D4621A), page background #FBE6C6.

### Plan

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

### Baseline (`main`, production build)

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

