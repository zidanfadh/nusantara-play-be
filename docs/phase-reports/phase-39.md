# Phase 39: Dapur Rasa, a regional cooking and serving mini game in every province

## 1. Summary

Dapur Rasa is the fourth self-hosted game, at `/main/dapur-rasa` (public, records nothing). It follows the boss's
rules exactly: 3 minutes in which orders keep coming, serve as many as possible, 3 lives, a wrong dish costs a life,
points for every correct dish. The design is the owner's: one warung per enterable province with 4 dishes each,
customers who are the Phase 38 flat characters in costume (about 15 % guests from other provinces), up to 2 cooking
stoves that burn food left too long, patience, combo, special customers, pacing and "Jam Sibuk!" in the last 45 s,
Mudah / Sedang / Sulit, a 3-step tutorial, an end screen with stars, the local best score and "Kenali hidangan".

Everything is drawn and synthesized in code: flat food from menu data, a warung per province plus a fallback, day and
dusk looks, and kitchen sounds with a kendang + saron loop. It is playable by touch, mouse (including dragging the
plate) and keyboard, and with a screen reader.

Integration:
- Every village has a "Warung Dapur Rasa" that opens the game with its province. Aceh's "Game segera hadir" sign is
  replaced. The scene engine now supports several game spots per village, appended last so every other fingerprint
  holds.
- `/main` has the card, `lib/games/links.ts` has the links (`?provinsi=`), and the bumper has a "Main Dapur Rasa"
  button.
- Small fix from the Phase 38 report: the Egrang name tags keep off the finish banner and the HUD chips.

Verification found and fixed three more things:
- Long dialog sheets could not be scrolled by keyboard (axe).
- A ticket badge covered the dish name.
- The villages' game links prefetched the game pages: +24 to 32 KB on the 2d tier.

Engine tuning hits the owner's targets with a documented simulated player. **The phase is complete.** All menus,
facts and rules await the curator.

## 2. Git

| Repo | Branch | Base | Commits | `git diff --stat` against the base |
|---|---|---|---|---|
| nusantara-play-fe | `phase-39-dapur-rasa` | `2359da3` (origin/main, PR #35 merged; the local `main` was fast-forwarded first) | `09369f7` step 1 · `1b0e040` step 2 · `b585e0c` step 3 · `4d3fb79` step 4 · `49793b3` step 5 · `a318569` step 6 · `29446c6` step 7 fix (dialog scroll, ticket badge) · `65e462c` step 7 perf (no prefetch of village game links) · `fa6b31a` step 8 CLAUDE.md | 68 files changed, 6270 insertions(+), 116 deletions(-) |
| nusantara-play-be | `phase-39-dapur-rasa` | `399db54` (= origin/main) | `cf91a8d` step 0 plan · the final commit of this report and CLAUDE.md (step 8; hash in the closing note) | CLAUDE.md (shared sections) + this report |

Nothing is pushed. No earlier phase branch is unmerged in either repo (checked against `origin/main` at step 0).

## 3. Changes

Frontend, new files:
- `lib/games/dapur-rasa/types.ts`: menus, food art, customers, stations, inputs, events, game state.
- `lib/games/dapur-rasa/rules.ts`: every number (round, lives, seats, plate, Jam Sibuk, difficulties, scoring, combo,
  special customers, complexity weights, stars).
- `lib/games/dapur-rasa/texts.ts`: every Indonesian string, the five `MENUS` with food-art data, facts, the rules
  sheet generated from rules.ts, and the announcements.
- `lib/games/dapur-rasa/engine.ts`: the deterministic engine and `simulate`.
- `lib/games/dapur-rasa/sim-player.ts`: the documented typical player (tuning, tests, `?debug=1` autoplay).
- `lib/games/dapur-rasa/layout.ts`: the screen rectangles shared by the canvas and the DOM buttons.
- `lib/games/dapur-rasa/sound.ts`: which synthesized sound plays for what; the music loop; the cue sheet for the
  offline WAV.
- `lib/games/dapur-rasa/settings.ts`: province / difficulty, tutorial seen, local best (try/catch).
- `lib/games/dapur-rasa/from-link.ts`, `random.ts`: the allowlisted back link; the shared mulberry32.
- `components/games/dapur-rasa/DapurRasaGame.tsx`: the page (start / round, `?provinsi=`, `?from=`, `?debug=1`,
  toolbar).
- `components/games/dapur-rasa/DapurRasaPlay.tsx`: the round (loop, canvases, DOM buttons, HUD, keyboard, drag,
  pause, live region, end screen, debug hook).
- `components/games/dapur-rasa/render.ts`: the live layer (customers, tickets, patience, plate, stoves, particles,
  coins, floating points).
- `components/games/dapur-rasa/warung-art.ts`: the static warung per province (and the fallback), day and dusk.
- `components/games/dapur-rasa/food-art.ts`: flat food from data; dish composition.
- `components/games/dapur-rasa/DishPicture.tsx`, `StartScreen.tsx`, `InfoSheets.tsx`, `Tutorial.tsx`,
  `use-dapur-sound.ts`: the UI parts and the sound hook.
- `app/main/dapur-rasa/page.tsx`: the route.
- `lib/jelajah/engine/warung.ts`: the stall's numbers and awning colours (geometry, colliders and camera solids share
  them).
- `components/games/egrang/tag-place.ts`: pure name-tag placement.
- Tests: `tests/games/dapur-rasa-texts.test.ts`, `dapur-rasa-engine.test.ts` (including the tuning targets),
  `dapur-rasa-art.test.ts`, `dapur-rasa-components.test.tsx`, `dapur-rasa-sound.test.ts`, `egrang-tags.test.ts`,
  `tests/jelajah/warung-spots.test.ts`.

Frontend, modified files:
- `lib/audio/core.ts`: new synthesized sounds `sizzle`, `bubble`, `crackle`, `clink`, `coin`, `buzz`, `puff`,
  `murmur` (`murmur` and `bubble` at half rate). `tests/audio/sound-core.test.ts` covers them.
- `lib/games/links.ts`: `dapur-rasa` in the game union, paths, texts and `JELAJAH_GAMES`; all five villages
  allowlisted; `gameHref(…, province)` adds `provinsi=`.
- `lib/games/registry.ts`: the `/main` card.
- `lib/jelajah/scenes/types.ts`: `PavilionStyle` `warung`; `SceneDefinition.gameSpots`.
- `lib/jelajah/scenes/*.ts` (5 villages): one warung each; Aceh's `gameSoon` removed, together with its now unused
  `PROT_STAND`.
- `lib/jelajah/engine/pavilion.ts`: `gameSpots()`, `nearestTarget(…).spot`, `decorUnderGameSpot()`.
- `lib/jelajah/engine/collision.ts`, `camera-volumes.ts`: the warung collider and solids, appended last.
- `lib/jelajah/three/village-geometry.ts`: `addWarung`, appended last.
- `components/jelajah/three/VillageScene3D.tsx`: reports the nearest spot index; hides collider-less decor under a
  stall.
- `components/jelajah/ProvinceExperience.tsx`: prompt, 2d cards and screen-reader entries per spot; game links not
  prefetched.
- `components/jelajah/GamePrompt.tsx`: the `dapur-rasa` icon, `gameSpotTitle` ("Warung Dapur Rasa"), links not
  prefetched.
- `components/jelajah/bumper/GameScene.tsx`: scene text with Dapur Rasa (the buttons come from `JELAJAH_GAMES`).
- `components/jelajah/DemoDialog.tsx`: focusable scroll region (axe `scrollable-region-focusable`).
- `components/games/egrang/render.ts`, `EgrangRace.tsx`: `finishBannerRect`, `drawTag` with obstacles, the measured
  HUD rectangle.
- Tests updated for the new behaviour:
  - Fingerprint tests use `withoutGameSpots`: `tests/jelajah/fingerprint-helpers.ts`, `sumatera-selatan-identity`,
    `province-identity`, `village-light-identity`.
  - `rumah-adat-gates`: the pillars are the last colliders before the spots.
  - `camera-volumes`: a warung is roofed.
  - `scene-engine`: collider count.
  - `scene-variants`: the sign test without spots.
  - `province-scenes`: every spot reachable; warung clearance; Aceh.
  - `pavilion`: spots, the warung target, decor.
  - `pavilion-labels`: the screen-reader list, no prefetch.
  - `enterable-provinces`: Aceh's warung card.
  - `bumper-scenes`: four buttons.
  - `game-links`: allowlist, `provinsi=`.
  - `congklak-page-helpers`: the `/main` list.
  - `games-record-nothing`: the dapur-rasa engine files are pure.
- `CLAUDE.md`: route list, feature table, the new "Dapur Rasa (Phase 39)" section, the Egrang tag note, and the shared
  sections.

Backend: `CLAUDE.md` (shared sections, identical to the frontend's from "Current direction" on) and this report.

## 4. Decisions

- **Recipes are multisets** (e.g. "Timphan ×2"). The ticket shows "×2".
- **The base goes first**, enforced on add. A base on a non-empty plate is refused with "Alas dulu" and no penalty,
  so the base rule never turns into a wrong dish later.
- **A wrong dish** costs one life (the rule), clears the plate and breaks the combo. The customer keeps waiting with a
  surprised face, and the order still stands.
- **The order ticket always shows the components** (icons, ×2, flame for cooked parts), not only the name on hover:
  without it a player cannot know what to build. The name is always visible; the full recipe is in the customer
  button's label and the live region.
- **Combo**: only FAST correct serves (≥ 40 % patience left) extend it; a slow correct serve resets it.
  ×1 / ×1.5 / ×2 / ×3 from a streak of 1 / 3 / 5 / 8.
- **Score** = 30 per component + 20 per cooked component + speed bonus (up to 50), times the multiplier.
  A special customer (8 % of arrivals, never two at once) tips 150.
- **Stars**: 1 for any dish served. 2 and 3 by fixed score thresholds per difficulty, set from the tuning runs:
  Mudah 4,800 / 5,800, Sedang 8,000 / 10,000, Sulit 8,500 / 12,000.
- **A fourth stove method `kukus`** (steaming) for Aceh's timphan, next to goreng / rebus / bakar.
- **Plate**: at most 4 items. Rice reads on an enamel plate with a blue rim.
- **Layout and controls**:
  - Portrait: the bin uses the free 8th slot of the second tray row.
  - Landscape phones: tickets stand beside the customers, and the toolbar joins the HUD row (`short:`).
  - Space, Esc and P pause. Enter on a focused button presses it; otherwise Enter serves the chosen customer.
- **Villages**:
  - Each village gets one warung via a new optional `gameSpots`, appended after the gate, so meshes, colliders and
    camera solids of everything else are byte-identical. Proven with `withoutGameSpots`; Aceh's sign goes back at its
    key position for the scene-data hash.
  - Spots were searched by script, then validated: inside the walkable area, ≥ 0.7 m from any collider, off the
    paths, front reachable. Positions: Aceh (8, 12) facing south near stand 1; Sumatera Selatan (8.6, 5.2) facing the
    plaza; Kepulauan Riau, Jawa Tengah and Sulawesi Selatan beside the entrance path facing it, the last two opposite
    their egrang track.
  - Small collider-less decor (flowers, grass) under a stall is not drawn, instead of moving decor (which would change
    other fingerprints).
- **The villages' game links are no longer prefetched**, like the `/main` cards. This also removes the old
  egrang / gasing / congklak link prefetch on the 2d tier.
- **Egrang tags**: a pure placement keeps a tag off the obstacles: below the obstacle, else beside it.
- **The warung awning colours** live twice: in the game's `WARUNG_LOOKS` and in `WARUNG_AWNINGS` for the 3D stall.
  A test keeps them equal (the jelajah lib does not import game components).

## 5. Deviations

- **Menus**: some components were simplified to stay within 7 trays and 2 stoves. Broths count as one component with
  their meat. Jawa Tengah's soto and gandul have no separate meat tray. Jawa Tengah's tauge / lontong and Kepulauan
  Riau's tauge are left out. Model uses the pempek piece. Gonggong is a ready (already boiled) tray. Details in the
  table in section 8. All are marked for the curator.
- **`kukus`** is a fourth stove method; the prompt named goreng / rebus / bakar.
- **The route page was created in step 4** (UI) rather than step 6, so the UI could be checked in the browser. The
  minimal `dapur-rasa` entries in `links.ts` came with it.
- **Performance "A/B in one session"**: the game itself has no `main` counterpart, so it was measured in the same
  session as the village and Egrang A/B and is reported absolutely.
- **No `.mp4`**: there is no ffmpeg under `D:/tools/ffmpeg`. The recording is `.webm` (Playwright's own ffmpeg on D:
  records it), without sound: a browser recording has none. The sound was verified with the offline WAV render.
- **Village game links lose prefetching**: a behaviour change beyond the prompt, made because the new card added
  24 to 32 KB to the 2d tier.

## 6. Verification

Disk before: C: 7.1 GB free, D: 335 GB free. After: C: 7.1 GB, D: 335 GB.

| Command / check | Result |
|---|---|
| `pnpm test` (full, final HEAD) | exit 0, **141 files, 1939 tests passed**, 0 failed, 0 skipped (baseline 134 / 1805) |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = baseline**. The same 50 files; none of the 67 touched files has a problem. |
| `pnpm check:jelajah` | `check:jelajah OK` (100.1 KB per province, no textures) |
| Production build, supabase mode (final HEAD, local harness env) | exit 0, `○ /main/dapur-rasa` static |
| Production build, local auth mode (`NEXT_PUBLIC_AUTH_MODE=local`, final HEAD) | exit 0 |
| axe (WCAG 2.0 / 2.1 A + AA) | **58 pages, 0 violations** after the DemoDialog fix (before: 9 sheet pages with `scrollable-region-focusable`). Covered: `/main/dapur-rasa` at 390x844, 844x390 and 1440x900 × light / dark (start screen, "Tentang hidangan", tutorial, mid-game, "Cara bermain", paused, end screen); `/main`; every village full tier at its warung (light / dark) and 2d tier |
| Scripted interaction (dev build) | tutorial skip; trays, stoves and serve by click; **drag-to-serve** (+109 points); keys 7 + ArrowRight (focus on the customer) + Enter → wrong dish, lives 3 → 2, announced "Salah pesanan. … Nyawa tinggal 2."; Backspace trashes; Space pauses (clock frozen, overlay) and resumes; 0 page errors |
| Village prompts (production) | all five: "Warung Dapur Rasa · Main Dapur Rasa" → `/main/dapur-rasa?provinsi=<slug>&from=jelajah-<slug>`; 0 page errors |
| Bumper game scene | four buttons, all on screen: one row at 844x390 and 1440x900, stacked at 390x844 |
| Screenshots | 180 in `D:/dev-cache/screens/phase-39/<province>/<portrait\|landscape\|desktop>-<light\|dark>-<1-start\|2-mid-game\|3-jam-sibuk\|4-burnt\|5-wrong-serve\|6-end>.png`; villages in `…/village/`; bumper `…/bumper-*.png` |
| Recording | `D:/dev-cache/screens/phase-39/video/dapur-rasa-jawa-tengah-sedang-1280x800.webm` (15.2 MB, a whole live 3:00 round by the typical player: 27 dishes, 9,358 points, best combo 27, 0 wrong, 0 missed) |
| Offline round WAV | Jawa Tengah, Sedang, 186.6 s: 848 cues, peak −4.3 dBFS, RMS −21.4 dBFS, 0 clipped samples, ≤ 19 voices (cap 24) |

Production was never contacted: the harness aborts every request to `api.nusantaralegacy.org`. The local backend
(`:3002`, local dev database, already running from earlier phases and left running) and the Phase 19 fake Supabase
(`:54329`) served the login-gated villages.

## 7. Manual checks (for the boss)

1. Open `/main`: a fourth card "Dapur Rasa". Open it. Five warung cards (Aceh … Sulawesi Selatan) list their dishes;
   Jawa Tengah is preselected the first time. Choose Sedang, then "Mulai main".
2. The tutorial shows 3 steps (Ambil bahan, Masak, Sajikan); "Lewati" closes it. It does not come back after a reload.
3. A customer in Jawa Tengah's costume walks in under the striped awning. The ticket shows the dish, its name and its
   ingredients (a flame = must be cooked, ×2 = twice).
4. Build it: tap the trays (or keys 1–7). For a flame item, tap its raw tray: it goes on a stove and a ring fills.
   At "Matang!", tap the stove (key 8 / 9). Tap the customer, or drag the plate onto them. A bell and coins sound, the
   customer smiles and leaves, coins fly to "Skor".
5. Serve a wrong plate: a soft buzz, a surprised face, one heart empties, "Salah pesanan". Leave a cooked item on the
   stove: "Gosong!" with smoke; tap the stove to throw it away.
6. Wait without serving: the patience bar shrinks and the face gets tired. The customer leaves without costing a heart.
7. At 0:45 left: "Jam Sibuk!", the timer turns red, the music speeds up, customers come faster.
8. At 0:00 (or with 3 hearts gone): the end screen shows stars, score, dishes served, best combo, the best score on
   this device, "Main lagi", "Ganti provinsi", and the "Kenali hidangan" cards with a "Tahukah kamu?" line each.
9. Try every province at least once (warung, landscape, rumah adat silhouette, menu), the dark theme (dusk), a phone
   in portrait and in landscape.
10. Keyboard only: 1–9, arrow keys to choose a customer, Enter, Backspace, Space (pause). Switching tabs pauses.
11. In Jelajah, every village has a "Warung Dapur Rasa" (striped stall). Near it, "Main Dapur Rasa" opens the game
    with that province; "Kembali ke desa" returns. In Aceh it replaces the "Game segera hadir" sign. On the 2d tier the
    village shows its game cards.
12. The intro bumper's game scene shows four buttons including "Main Dapur Rasa".
13. Egrang: at the finish and on a landscape phone the "Kamu" / "Komputer" tags no longer sit on the banner or under
    the HUD chips.

## 8. Findings

### Menu and components for the curator (ALL "Aturan dasar, menunggu tinjauan kurator")

Base = goes first; → method = a raw tray cooked at a stove.

| Province (warung) | Trays (keys 1–7) | Stoves | Dish = components | "Tahukah kamu?" |
|---|---|---|---|---|
| Aceh (Warung Serambi) | Nasi (base), Mi kuning (→ goreng: Mi Aceh), Ayam (→ goreng: Ayam tangkap), Kuah beulangong, Emping, Acar bawang, Adonan timphan (→ kukus: Timphan) | goreng, kukus | **Mie Aceh** = Mi Aceh + Emping + Acar bawang · **Ayam Tangkap** = Nasi + Ayam tangkap · **Kuah Beulangong** = Nasi + Kuah beulangong + Emping · **Timphan** = Timphan ×2 | thick noodles in a spiced curry, with emping and pickled shallots · fried chicken with fried curry and pandan leaves · meat curry cooked in a big pot ("beulangong" = belanga) · banana and glutinous-rice-flour cake filled with srikaya or coconut, wrapped in banana leaf and steamed |
| Sumatera Selatan (Warung Tepian) | Adonan pempek (→ goreng: Pempek), Cuko, Kuah udang (base), Bola tekwan (→ rebus: Tekwan), Soun, Ikan patin (→ rebus: Patin), Kuah pindang (base) | goreng, rebus | **Pempek** = Pempek ×2 + Cuko · **Tekwan** = Kuah udang + Tekwan + Soun · **Model** = Kuah udang + Pempek + Soun · **Pindang Patin** = Kuah pindang + Patin | fish and sago, with cuko (vinegar and palm sugar: sour, sweet, hot) · small fish balls in shrimp broth with soun, jicama, mushrooms · pempek dough filled with tofu, fried, served in shrimp broth · patin in a sour, spicy pindang broth, often with pineapple and tomato |
| Kepulauan Riau (Warung Pesisir) | Mi kuning (base), Kuah lendir, Telur rebus, Gonggong rebus, Sambal, Otak-otak mentah (→ bakar: Otak-otak), Adonan luti (→ goreng: Luti gendang) | bakar, goreng | **Otak-otak** = Otak-otak ×2 + Sambal · **Gonggong** = Gonggong + Sambal · **Mie Lendir** = Mi kuning + Kuah lendir + Telur rebus · **Luti Gendang** = Luti gendang ×2 | fish paste wrapped in a leaf and grilled, eaten with sambal · sea snails boiled and picked from the shell, with sambal · yellow noodles in a thick peanut and sweet-potato gravy, with boiled egg and bean sprouts · fried bread filled with a fish sambal, a snack known in Tanjungpinang |
| Jawa Tengah (Warung Pendopo) | Nasi (base), Kuah soto, Kuah gandul, Kulit lumpia (→ goreng: Lumpia), Tahu (→ goreng: Tahu goreng), Gimbal, Bumbu kacang | goreng, goreng | **Soto Kudus** = Nasi + Kuah soto · **Lumpia Semarang** = Lumpia ×2 · **Nasi Gandul** = Nasi + Kuah gandul · **Tahu Gimbal** = Tahu goreng + Gimbal + Bumbu kacang | clear soto in a small bowl; in Kudus often with buffalo meat · lumpia with bamboo shoot, egg and shrimp, fried or fresh · rice with beef in a sweet-savoury coconut broth, known from Pati, usually on banana leaf · fried tofu and gimbal (shrimp fritter) with peanut sauce, usually with lontong, cabbage and bean sprouts |
| Sulawesi Selatan (Warung Pinisi) | Kuah coto (base), Ketupat, Bawang goreng, Kelapa sangrai, Kuah konro (base), Iga sapi (→ bakar: Iga bakar), Pisang (→ bakar: Pisang epe) | bakar, bakar | **Coto Makassar** = Kuah coto + Ketupat + Bawang goreng · **Konro** = Kuah konro + Iga bakar + Ketupat · **Pallubasa** = Kuah coto + Kelapa sangrai + Bawang goreng · **Pisang Epe** = Pisang epe ×2 | beef soup with roasted-peanut spices, eaten with ketupat · beef ribs in a dark kluwek broth, in soup or grilled · like coto but with roasted grated coconut in the broth · banana grilled, flattened ("epe" = pressed), with palm-sugar sauce |

The exact Indonesian lines are in `nusantara-play-fe/lib/games/dapur-rasa/texts.ts`. Simplifications for the curator
are listed in section 5, and in the game's rules sheet in Indonesian.

### Tuning (the documented typical player, 300 seeded rounds per province and difficulty)

Model: taps every 0.55 ± 0.12 s (≥ 0.3); 0.6 s to settle on a new order; works the most impatient order the plate
still fits; cooks first; 3 % slips per item (notices 60 %); pre-cooks half the time; looks away on 2 % of taps.

| Difficulty | Served: median (p10–p90) | Target | All lives lost | Wrong dishes per round | Missed customers per round | Score p25 / p50 / p75 / p90 |
|---|---|---|---|---|---|---|
| Mudah | **16** (15–16) | 12–18 | **0.6 %** | 0.32 | 0.00 | 4,703 / 5,126 / 5,490 / 5,721 |
| Sedang | **26** (23–28) | 20–28 | 2.5 % | 0.56 | 0.00 | 7,763 / 8,771 / 9,465 / 10,089 |
| Sulit | **32** (27–36) | 28–40 | 3.1 % | 0.71 | 0.20 | 7,106 / 9,057 / 11,098 / 12,395 |

Per province, median served (Mudah / Sedang / Sulit):

| Province | Mudah | Sedang | Sulit |
|---|---|---|---|
| Aceh | 16 | 25 | 31 |
| Sumatera Selatan | 15 | 25 | 30 |
| Kepulauan Riau | 15 | 24 | 29 |
| Jawa Tengah | 16 | 27 | 36 |
| Sulawesi Selatan | 16 | 27 | 35 |

Kepulauan Riau and Sumatera Selatan are a little harder (two cooked items in one dish on one stove type); Jawa Tengah
and Sulawesi Selatan a little easier (two stoves of the same method). With the star thresholds, a typical player
mostly earns 2 stars and about 10 to 15 % earn 3.

### Performance

Production builds, headless Chrome + SwiftShader, one session, CPU 4×, debug overlays hidden. Village and Egrang runs
are `main` (:3102) vs branch (:3101), 2 interleaved rounds.

**Dapur Rasa** (branch only, new), Jam Sibuk on Sulit, 3 customers waiting, both stoves busy, 3 samples:

| Viewport | fps CPU 4× | fps CPU 1× | Long tasks in 3 s |
|---|---|---|---|
| portrait 390x844 dpr 2 | 22.5 (21.3, 21.6, 24.6) | 24.8 | 0, 0, 0 |
| landscape 844x390 dpr 2 | 19.8 (19.5, 19.5, 20.3) | 21.2 | 0, 1, 2 |
| desktop 1440x900 | 11.7 (11.6, 12.2, 11.2) | 12.1 | 5, 0, 0 |

The CPU rate barely matters: the frame rate is bound by software rasterisation, like Egrang in this environment
(Egrang mid-race in the same session: 12.6 to 14.9 fps phone / landscape, 8.6 to 9.1 desktop). Real phones are not
measured yet; use `?debug=1`.

**Villages** (full tier). "First" is the first view; "warung" is the camera in front of the warung spot (on `main` the
same camera sees empty ground). Frame-time change branch vs `main`:

| Village | phone first | phone warung | desktop first | desktop warung | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Aceh | −0.6 % | −9.6 % | −0.8 % | +12.0 % | −2 (the sign's text plane is gone) | +0.2k to +0.3k |
| Sumatera Selatan | −0.6 % | +11.8 % | −10.3 % | +7.6 % | = | +0.4k to +0.5k |
| Kepulauan Riau | −2.3 % | +11.7 % | +1.5 % | +15.3 % | = | +0.4k to +0.5k |
| Jawa Tengah | +4.7 % | +13.7 % | +4.0 % | +16.5 % | = | +0.3k to +0.4k |
| Sulawesi Selatan | +1.1 % | −0.7 % | +2.2 % | +3.1 % | = | +0.3k to +0.4k |

First views are equal within noise. In front of the stall, the frame time is up to +16.5 % (mean +8.1 %) with the same
draw calls: the stall covers ground that `main` showed empty, and SwiftShader pays for the larger near surface. This
is within the +20 % frame-time budget of the earlier village phases. The absolute village fps were low this session
(6 to 9 at CPU 4×, about half of Phase 37); `main` was equally slow in the same session, so the comparison holds.

**Egrang after the tag fix**, mid-race frame-time change: Batok +0.4 / +1.6 / −0.6 %, Bambu −4.3 / +0.7 / +1.1 %
(portrait / landscape / desktop).

**JS** (gzip transfer, cache off, phone; `main` → branch):

| Page | main | branch | Change |
|---|---|---|---|
| `/main/dapur-rasa` | (404 page) | 317.3 KB | new; 71.3 KB beyond `/main` in 5 files, plus the shared audio runtime when sound is on (Egrang: 316.9 / 70.9 KB) |
| `/main` | 253.5 KB | 253.5 KB | 0.0 |
| `/main/egrang` | 314.8 KB | 316.9 KB | +2.1 KB (the tag placement) |
| `/jelajah` | 549.4 KB | 550.6 KB | +1.2 KB |
| `/jelajah/aceh` full | 658.8 KB | 653.7 KB | −5.1 KB |
| `/jelajah/aceh` 2d | 353.1 KB | 347.3 KB | −5.8 KB (before the no-prefetch fix: 384.8 KB, +31.7 KB) |
| `/jelajah/jawa-tengah` 2d | 397.6 KB | 347.3 KB | −50.3 KB (the egrang link's prefetch is gone too) |

### Accessibility and juice

- Every interactive element is a labelled button; the canvas is decorative.
- The live region announces arrivals (with the recipe), cooking, ready / burnt, serves (points and combo), wrong
  dishes (lives left), leaving customers and Jam Sibuk.
- Colour is never the only cue: state words on the stoves, flame and ×2 marks, "Tamu" / ★ badges, hearts plus the
  "n dari 3 nyawa" text, patience shown by length.
- Reduced motion: no shake, a third of the particles, no flying coins.

## 9. Out-of-scope observations

- The village frame rates in this session (6 to 9 fps at CPU 4×) were about half of earlier phases' numbers on both
  builds alike: machine load or a SwiftShader / Chrome change. Worth a calm re-measurement before the next village
  phase.
- `components/jelajah/ProvinceExperience.tsx` still has another `<Link>` (line ~261, the back-to-map link) with
  default prefetching. It is cheap (`/jelajah`), so it was left alone.
- The 2D game's `WARUNG_LOOKS` and the village's `WARUNG_AWNINGS` duplicate the awning colours (a test keeps them
  equal); one shared module would be cleaner once a game-agnostic "province look" place exists.
- Sulawesi Selatan's warung backdrop uses the Phase 22 `bugis` gable (no rumah adat reference yet), as the villages do.

## 10. Open questions

1. **Curator**: the five menus, the component simplifications (section 5) and the 20 "Tahukah kamu?" lines. In
   particular: Model with the pempek piece; Kuah Beulangong with emping; Pallubasa sharing coto's broth; Gonggong as
   a ready tray; Luti Gendang's line.
2. Is the wrong-dish behaviour right? The customer stays and the plate is cleared. The alternative is that the
   customer leaves.
3. Should the warung's sign in the villages carry the name as text (a canvas sign like the stands), or is the prompt
   enough?
4. Should the local best score appear on the start screen too? Today it is end screen only.
5. Star thresholds: fixed per difficulty from the tuning; adjust after the boss has played?
6. Kepulauan Riau's customers wear the provisional costume (Phase 37/38), like the villages.

## 11. Ready for next phase?

Yes. Nothing blocks it. The curator review of the menus and facts can happen in parallel; changing them means editing
`lib/games/dapur-rasa/texts.ts` and running `pnpm test`.
