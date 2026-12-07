# Phase 41: Engklek (a throw-and-hop mini game), per-province costume loading, the costume follows the visited village

## 1. Summary

The sixth hosted game, **Engklek**, is at `/main/engklek` (public, records nothing). The boss's four Canva rules are
kept exactly: a 9-box engklek layout, the gacuk thrown by drag, aim and release, the two buttons "1 KAKI" and "2 KAKI",
and a HUD with "Skor" and "Meleset".

- **How it plays.** Each turn the player throws the gacuk (a tile shard) into the next box; it must stop fully inside
  the box, off the lines. Then the player hops up and back with "1 KAKI" (single boxes) and "2 KAKI" (side-by-side boxes,
  the head, home), jumps over the gacuk's box, turns at the top, presses "Ambil" at the box before the gacuk and hops
  home: the box is cleared. A wrong button, stepping on the gacuk's box, losing balance on one foot (a wobble meter) or a
  throw onto a line is a Meleset; three end the game. After all nine boxes, one bonus "Sawah" throw claims a box.
- **Tuning.** A pure, seeded engine and a documented simulated player. Targets met: Sedang median 2.6 to 2.7 minutes
  with 6 to 7 boxes; Mudah clears all nine in 47 to 56 % of games; Sulit in 2 to 5 %.
- **Accessibility.** Keyboard throw (arrows + hold Space), keys for the buttons, a live region that says what the next
  row needs, and "Bantuan waktu" (wider balance window, the aim guide everywhere, no best score).
- **Villages.** Every village has a "Lapangan Engklek" (a chalk court with a sign) that opens the game in that province;
  the intro bumper has six buttons.
- **Costumes.** Each province's 2D costume is now its own chunk, and Gasing, Congklak and Egrang dress the player in the
  costume of the village the game was opened from.

**The phase is complete**, with one budget miss: Gasing and Congklak are +18.6 / +17.4 KB gzip over their
pre-Phase-40 size, against a +15 KB target (section 5).

## 2. Git

| Repo | Branch | Base | Commits (oldest first) |
|---|---|---|---|
| nusantara-play-fe | `phase-41-engklek` | `main` `12c9c44` | `08da023` step 1 engine · `d9395c1` step 2 UI (+ the costume-loading core) · `285fa84` step 3 integration · `e2c0a17` step 4 costumes · `594bbe3` step 5 fixes · `b4b899f` light character entries · `da20b85` CLAUDE.md |
| nusantara-play-be | `phase-41-engklek` | `main` `985d099` | `d296346` step 0 plan · the final commit (this report, CLAUDE.md) |

`git diff --stat main...HEAD`: frontend 79 files changed, 5,786 insertions(+), 137 deletions(−); backend: CLAUDE.md and
this report. Nothing was pushed. Before branching, both repos had `main` = `origin/main` (0 / 0 after `git fetch`), and
every `phase-*` branch, local and remote, was an ancestor of `origin/main`.

## 3. Changes

**Frontend** (`nusantara-play-fe`):

- **Engklek engine**, new in `lib/games/engklek/`:
  - `types.ts`; `court.ts` (rows and boxes, where a point lies, the trip's path).
  - `rules.ts`: every number.
  - `engine.ts`: the 120 Hz deterministic engine and the headless runner.
  - `sim-player.ts`: the documented typical player.
  - `layout.ts`: the court on screen, upright or sideways.
  - `texts.ts`: every Indonesian string; the rules sheet is generated from `rules.ts`; "Tentang permainan" carries the
    curator marks.
  - `settings.ts`, `sound.ts`, `from-link.ts`, `random.ts`.
- **Engklek UI**, new in `components/games/engklek/` and `app/main/engklek/page.tsx`: `EngklekGame.tsx` (the page),
  `EngklekPlay.tsx` (loop, canvases, throw by drag and keys, the big buttons, HUD, pause, end screen), `court-art.ts`,
  `render.ts`, `figures.ts`, `StartScreen.tsx`, `InfoSheets.tsx`, `Tutorial.tsx`, `use-engklek-sound.ts`.
- **Shared.** `components/games/shared/chalk.ts` (new): Galasin's chalk line moved here unchanged, plus a polyline;
  `components/games/galasin/court-art.ts` imports it.
- **Characters.**
  - `lib/character/flat/costumes/index.ts`: the costume store (plain in the core, each province a dynamic chunk,
    placeholder tracking); `costumes/all.ts` (new): registers everything at once, for tests and the dev gallery only.
  - `build.ts` / `types.ts`: `placeholder` and `refreshFlatCharacter`.
  - `hop-poses.ts` (new): the new poses (one foot, landing, hop, bend, throw, foot down, gasp).
  - `canvas.ts`, `svg.ts` (new): light entries; `boxes.ts` (new): the figure boxes out of the SVG renderer.
  - `components/character/use-flat-costumes.ts` (new), `FlatCharacter.tsx` (plain until the costume arrives),
    `FlatCharacterGallery.tsx` (registers all costumes).
- **Other games.**
  - Gasing (`players.ts`, `GasingArena.tsx`, `GasingGame.tsx`), Congklak (`BoardPlayers.tsx`, `CongklakGame.tsx`), Egrang
    (`racers.ts`, `EgrangRace.tsx`, `EgrangGame.tsx`): the village's costume for the player.
  - Galasin (`figures.ts`), Dapur Rasa (`render.ts`) and the above: placeholders rebuilt when a costume arrives; imports
    through the light entries.
- **Audio.** `lib/audio/core.ts` adds `gacuk`, `slide`, `plok` and `aduh`, synthesized.
- **Links and listing.**
  - `lib/games/links.ts`: `engklek`, its village allowlist, `PROVINCE_GAMES`, `GAME_SPOT_TITLES`, `VILLAGE_PROVINCES`,
    `villageProvince()`.
  - `lib/games/registry.ts`: the `/main` card. `components/jelajah/bumper/GameScene.tsx`: six buttons.
    `components/jelajah/GamePrompt.tsx`: the court's title and icon.
- **Villages.**
  - New: `lib/jelajah/engine/engklek-court.ts` (the court's numbers, area, sign collider).
  - `lib/jelajah/three/village-geometry.ts` (`addEngklekCourt`), `engine/collision.ts`, `engine/camera-volumes.ts`,
    `engine/spot-sign.ts`, `scenes/types.ts` (style `engklek`).
  - The five scene files: the court spot, appended after the Galasin court.
- **Tests.**
  - New: `tests/games/engklek-engine.test.ts` (court, engine, each Meleset cause, scoring, fair scatter, tuning),
    `engklek-ui.test.ts`, `tests/jelajah/engklek-spots.test.ts`, `tests/character/flat-costume-loading.test.ts`.
  - Updated: `games-record-nothing`, `game-links`, `congklak-page-helpers`, `sound-core`, `bumper-scenes`,
    `camera-volumes`, `province-scenes`, `court-spots`, `flat-costumes`, `flat-gallery`, `egrang-racers`.
- **`CLAUDE.md`**: routes, the feature table, "Engklek (Phase 41)", "Costume loading and the visited village (Phase
  41)", the Gasing / Congklak / 2D-character notes, the shared sections.

**Backend**: `CLAUDE.md` (the shared sections, identical to the frontend's) and this report.

## 4. Decisions

- **The path.** Each press moves one row of the path. The gacuk's single box (or the head) is jumped over in one longer
  hop with the next row's button. When the gacuk lies in one box of a double row, that row takes ONE foot in the free
  box, and "2 KAKI" there steps on the gacuk. Home also needs "2 KAKI" (both feet down outside the court).
- **The turn and the pickup.** The player turns at the head; when the gacuk lies in the head, at the 7-8 row instead.
  "Ambil" is pressed at the row before the gacuk on the way back (above it; for the head, the row below it). A hop
  instead of "Ambil" steps on the gacuk's box (`gacuk`) or leaves the gacuk behind (`wrong`, only for the head).
- **Balance.** On one foot, wobble = penalty + (time on the foot / (settle + hold))². A press during the short settle
  after landing is "too early": it is not executed and adds wobble, so mashing fails but the player gets a chance. The
  bend on one foot adds wobble. On two feet the player may rest, but resting more than 1.2 s costs the no-rest bonus.
- **The throw.** The power sets the flight; the gacuk then slides on a seeded share of the flight (packed earth 15 % ±
  25 %, sand 7 % ± 20 %), plus a small scatter per difficulty. A perfect aim stops inside the target in at least 95 % of
  throws on every difficulty (tested), so the scatter never feels unfair.
- **Surfaces.** Aceh, Sumatera Selatan and Jawa Tengah play on packed earth with chalk lines; Kepulauan Riau and Sulawesi
  Selatan on sand with charcoal lines. The look decides; no claim about the provinces.
- **Landscape phones** show the court sideways (base line left), so a box stays ≥ 44 px; portrait and desktop upright.
- **"Ambil" appears between the two big buttons** when it is needed; the two buttons never move.
- **The sawah** is one backward throw with a large scatter; any box it rests in counts.
- **Scoring**: throw accuracy 10 + up to 40, a clean hop 5, a cleared box 20 × its number, a first try 60, no rest 40,
  sawah 100 + 25 × box. Stars come from the tuning (1 ≈ p10, 2 ≈ median, 3 ≈ top 15 to 20 %).
- **The keyboard power** runs up and down over 2.4 s (1.6 s at first: a scripted keyboard throw missed once at that
  speed, so it was slowed for keyboard players).
- **Costumes.** `plain` stays in the core as the placeholder and the fallback. A figure built before its costume
  arrived is rebuilt in the games' blink step; the SVG renders plain on the server and while hydrating (no hydration
  mismatch), unless the costume was registered at import time (tests, the dev gallery).
- **The village's costume.** `provinsi=` or `from=jelajah-<slug>` of one of the five villages, else the old default.
  Gasing's and Congklak's opponents are drawn from the other provinces; Egrang's computer keeps the variant's costume
  (it already wore another province's when the player follows the village).
- **Light entries.** A game imports `flat/canvas` or `flat/svg` instead of the full index. Turbopack put the whole
  index into one chunk shared by every game, so every game carried both renderers and every game's poses.

## 5. Deviations

- **JS budget for Gasing and Congklak missed.** The target was +15 KB gzip over their pre-Phase-40 size (275.1 / 267.7
  KB, Phase 40 report; today's `main` measures exactly Phase 40's numbers, so they are comparable). Result: Gasing 293.7
  KB (+18.6), Congklak 285.1 KB (+17.4); against `main`: +1.0 / −0.4 KB.
  - What worked: the flat-character library chunk fell from 14.1 KB (all five costumes, both renderers) to 7.9 KB (the
    canvas entry) / 8.4 KB (the SVG entry).
  - What ate it: both games show TWO provinces (the opponent is from another province, as required), so they load two
    costume chunks, 4.0 to 4.9 KB together. Separately they compress worse than the five did inside one chunk. The
    shared navbar / links chunk also grew about 1 KB (the Engklek texts and links).
  - Galasin (+0.4 KB) and Dapur Rasa (+0.2 KB) are about the same as on `main`; Egrang is 0.2 KB smaller. The villages
    are 1.0 to 3.0 KB smaller.
  - What would close the gap: draw the opponent in the player's province (against "opponents stay from another
    province"), or precompute the costumes' shapes at build time (a larger change).
- **No `.mp4`**: Playwright's `.webm`, without sound (as in Phases 39 and 40); the sound was checked with the offline WAV.
- **Hidden-tab check.** A headless page is never hidden by switching tabs; the scripted check sets `document.hidden`
  and fires `visibilitychange`.
- **The worktree** stays at `D:/dev-cache/tmp/phase-40/main-wt` (`git worktree move` failed with "Permission
  denied"); it was updated to `main` `12c9c44` and reused.
- **Step 2 commit** contains the costume-loading core (the Engklek UI was built on it); its three integration tests
  turned green with step 3, as the commit says.

## 6. Verification

Disk before: C: 7.4 GB, D: 335 GB free. After: C: 7.8 GB, D: 335 GB. Production was never contacted: the harness aborts
every request to `api.nusantaralegacy.org`. The local backend (`:3002`, local dev database, found running and left
running) and the Phase 19 fake Supabase (`:54329`) served the login-gated villages.

| Command / check | Result |
|---|---|
| `pnpm test` (`vitest run`, final HEAD) | exit 0, **150 files, 2,133 tests passed**, 0 failed, 0 skipped (Phase 40: 146 / 2,040) |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = baseline**; the same 50 files have problems; none of the 73 touched files |
| `pnpm check:jelajah` | `check:jelajah OK` |
| Production build, supabase mode | exit 0, `○ /main/engklek` static |
| Production build, local auth mode | exit 0 |
| axe (WCAG 2.0 / 2.1 A + AA) | **102 pages, 0 violations** (after one fix: the start screen's surface label at full contrast) |
| Scripted interaction (production build) | **30 / 30 checks, 0 page errors** (list below) |
| Village prompts (production) | all five: on the court "Lapangan Engklek · Main Engklek" → `/main/engklek?provinsi=<slug>&from=jelajah-<slug>`; 0 page errors |
| Bumper game scene | 6 buttons, all on screen, ≥ 44 px: 1 row at 1440x900, 3 rows of 2 at 844x390 and 390x844 |
| Screenshots | `D:/dev-cache/screens/phase-41/engklek/<province>/<portrait\|landscape\|desktop>-<light\|dark>-<1-start…7-end>.png` (210), `…/village/`, `…/bumper/`, `…/look/` (poses sheet, first looks) |
| Recording | `D:/dev-cache/screens/phase-41/video/engklek-jawa-tengah-sedang-1280x800.webm` (28.1 MB, a whole live Sedang game by the typical player: 191 s game time, 9 boxes, 1 Meleset, sawah in box 6, 2,685 points) |
| Offline game WAV | `…/video/engklek-jawa-tengah-sedang.wav`: 198.4 s, 656 cues, peak −5.2 dBFS, RMS −24.9 dBFS, **0 clipped samples**, ≤ 8 voices (cap 24) |

Axe scope: `/main/engklek` (start, start with the assist, about sheet, rules sheet, tutorial, aiming, a trip with
"Ambil" shown, paused, end screen, assist end screen), `/main`, `/main/gasing` and `/main/congklak` opened from a
village, the start screens of `/main/egrang`, `/main/galasin` and `/main/dapur-rasa`, the bumper's game scene, the
villages' full and 2d tiers. Each at 390x844, 844x390 and 1440x900, light and dark (the villages in two viewports). The
bumper must be read after its fade-in has settled: at 600 ms the light desktop scene was sometimes still fading
(blended colours; the branch in 2 of 4 runs, `main` in 0 of 4); at 1,200 ms both had 0 violations in 6 of 6 runs.

The 30 scripted checks:

- **Tutorial**: shows step 1 of 3, "Lewati" closes it, remembered after a reload.
- **Throw by drag** (mouse: drag back, release) lands in box 1 and starts the trip; the live region names the target.
- **A full clean turn with "Ambil"** (buttons by click, "Ambil" by Space): box 1 cleared without a Meleset; the needs
  were 1,1,2,1,2,2 up, then 2,1,2,1,1, Ambil, 1, 2 home; the live region said "Di kotak 2. Berikutnya: 1 KAKI." etc.
- **Throw by keyboard** (hold and release Space) lands in box 3.
- **Pause**: P pauses (the game clock stops), the resume button resumes, a hidden tab pauses.
- **Each Meleset cause**: the wrong button (S = 2 KAKI on a single box; the HUD shows "Meleset 1/3", the live region
  "Meleset 1 dari 3: salah tombol."), stepping on the gacuk (2 KAKI on its double row), balance lost (waiting on one
  foot), a throw onto a line.
- **3 Meleset end the game**: the end screen with "Tentang permainan" and the curator note; a best score stored; "Main
  lagi" starts a new game.
- **Sawah and assist**: the sawah throw ends the game with the sawah tile; the assist badge shows, the end note shows,
  no best is stored.
- **The costume follows the village**: Gasing from `from=jelajah-aceh` (player Aceh, computer Kepulauan Riau),
  `provinsi=jawa-tengah` (Jawa Tengah vs Sulawesi Selatan) and from `/main` (Kepulauan Riau vs Sumatera Selatan); Congklak
  from `from=jelajah-sulawesi-selatan` (player 1 Sulawesi Selatan) and from `/main` (Sumatera Selatan); every costume
  loaded (no placeholder left).
- **0 page errors.**

## 7. Manual checks (for the boss)

1. Open `/main`: a sixth card "Engklek". Open it.
2. The start screen shows five courts with their ground ("tanah" or "pasir"); Jawa Tengah is chosen the first time.
   Choose Sedang and "Mulai main".
3. The tutorial shows 3 steps (Lempar gacuk, 1 KAKI / 2 KAKI, Ambil gacuk). "Lewati" closes it, and it does not come
   back after a reload.
4. **Throw**: drag backwards from anywhere on the court (like a slingshot) and let go. A short dotted guide shows the
   way on Sedang (longer on Mudah, none on Sulit). The gacuk flies, lands and slides a little. It must stop fully inside
   box 1, not on a line.
5. **Hop**: press "1 KAKI" for a single box and "2 KAKI" for the boxes side by side and the head. Jump over the box
   with the gacuk. On one foot a small meter above your character fills up: press again before it turns red. On two
   feet you can rest.
6. At the head your character turns. On the way back, at the box before the gacuk, the red "Ambil" button appears
   between the two big buttons: press it, then hop home with "2 KAKI". "Kotak 1 selesai!", the friends cheer.
7. Try a mistake: the wrong button, "2 KAKI" on the side-by-side boxes when the gacuk lies in one of them, waiting too
   long on one foot, or a throw onto a line. "Meleset!" with the reason; the friends gasp; the HUD shows "Meleset 1/3".
   Three end the game.
8. Clear all nine boxes (Mudah is easiest) for the bonus "Sawah": one more throw; the box where it stops gets a flag.
9. The end screen shows stars, Skor, boxes, sawah, the best streak, the best score on this device, "Main lagi", "Ganti
   provinsi" and "Tentang permainan".
10. With a keyboard: arrows aim, hold Space and let go to throw; A or 1 = 1 KAKI, S or 2 = 2 KAKI, Space = Ambil, P or Esc
    pauses. "Bantuan waktu" on the start screen gives more time on one foot and the aim guide on every difficulty (no
    best score then).
11. Try a phone in landscape: the court lies sideways and the two buttons stay at the bottom. Try the dark theme.
12. In Jelajah, every village has a chalk court with a "Lapangan Engklek" sign. Standing on it shows "Main Engklek",
    which opens the game in that province; "Kembali ke desa" returns.
13. The intro bumper's game scene has six buttons (one row on a computer).
14. Open Gasing or Congklak from a village (e.g. Aceh): your character wears Aceh's costume; from `/main` it wears the
    old one (Gasing: Kepulauan Riau, Congklak: Sumatera Selatan). The opponent always wears another province's costume.

## 8. Findings

### Step 0: PROT search (local dev database, read-only; `lib/prot`; the docs)

The query ran inside `BEGIN READ ONLY … ROLLBACK` against `nusantara_play_dev` (11 PROT records). It matched names on
engklek / engkle / dengklek / sondah / sunda manda / ingkling / teprok / deprok / tengge / lompat kotak / cak lingking /
hopscotch, and descriptions and "cara bermain" on the same words plus gacuk / gaco / "satu kaki". **No record matched.**
The code and the docs have no engklek data either (only the marketing sentence on `/menu`, "… dari Pencak Silat hingga
Engklek."). So "Tentang permainan" states only the general shape of the game and lists "sondah", "dengklek", "sunda
manda" and "ingkling" as unverified names, without regions. Every line awaits the curator.

### Engklek tuning (the documented typical player, 300 seeded games per difficulty and province)

| Difficulty · province | Minutes p10 / p50 / p90 | Boxes p10 / p50 / p90 | All 9 | Sawah claimed | Score p25 / p50 / p75 / p90 | Stars 0 / 1 / 2 / 3 | Throws in | Meleset causes (wrong / gacuk / balance / throw) |
|---|---|---|---|---|---|---|---|---|
| Mudah · Aceh | 2.0 / 3.0 / 3.3 | 5 / 8 / 9 | 48 % | 26 % | 1,642 / 2,290 / 2,589 / 2,715 | 13 / 113 / 100 / 74 | 91 % | 220 / 78 / 90 / 274 |
| Mudah · Sumatera Selatan | 2.1 / 3.0 / 3.3 | 5 / 8 / 9 | 50 % | 23 % | 1,630 / 2,289 / 2,557 / 2,702 | 15 / 110 / 112 / 63 | 91 % | 234 / 63 / 70 / 264 |
| Mudah · Kepulauan Riau | 2.0 / 3.0 / 3.3 | 5 / 9 / 9 | 54 % | 27 % | 1,661 / 2,401 / 2,617 / 2,734 | 12 / 108 / 99 / 81 | 93 % | 260 / 82 / 74 / 190 |
| Mudah · Jawa Tengah | 2.1 / 2.9 / 3.3 | 5 / 8 / 9 | 47 % | 26 % | 1,603 / 2,198 / 2,590 / 2,708 | 15 / 117 / 97 / 71 | 90 % | 216 / 69 / 82 / 295 |
| Mudah · Sulawesi Selatan | 2.1 / 3.0 / 3.3 | 5 / 9 / 9 | 56 % | 30 % | 1,730 / 2,425 / 2,673 / 2,752 | 14 / 96 / 98 / 92 | 93 % | 236 / 81 / 90 / 203 |
| **Sedang** · Aceh | 1.7 / **2.6** / 3.3 | 3 / **6** / 9 | 22 % | 11 % | 1,203 / 1,601 / 2,125 / 2,591 | 20 / 124 / 94 / 62 | 86 % | 180 / 71 / 181 / 370 |
| Sedang · Sumatera Selatan | 1.6 / 2.6 / 3.3 | 3 / 6 / 9 | 23 % | 12 % | 1,103 / 1,599 / 2,143 / 2,601 | 25 / 116 / 92 / 67 | 87 % | 196 / 58 / 173 / 359 |
| Sedang · Kepulauan Riau | 1.8 / 2.7 / 3.3 | 4 / 7 / 9 | 25 % | 13 % | 1,232 / 1,662 / 2,328 / 2,609 | 15 / 117 / 92 / 76 | 89 % | 233 / 63 / 185 / 296 |
| Sedang · Jawa Tengah | 1.7 / 2.6 / 3.3 | 3 / 6 / 9 | 19 % | 11 % | 1,203 / 1,522 / 2,095 / 2,562 | 19 / 135 / 91 / 55 | 86 % | 198 / 55 / 175 / 377 |
| Sedang · Sulawesi Selatan | 1.7 / 2.7 / 3.3 | 3 / 7 / 9 | 31 % | 18 % | 1,230 / 1,753 / 2,442 / 2,658 | 18 / 107 / 84 / 91 | 89 % | 209 / 76 / 171 / 302 |
| Sulit · Aceh | 1.5 / 2.2 / 3.0 | 3 / 5 / 7 | 3 % | 1 % | 855 / 1,137 / 1,484 / 1,761 | 21 / 136 / 89 / 54 | 84 % | 152 / 57 / 312 / 368 |
| Sulit · Sumatera Selatan | 1.4 / 2.1 / 3.0 | 2 / 4 / 7 | 2 % | 1 % | 757 / 1,025 / 1,467 / 1,757 | 31 / 135 / 88 / 46 | 85 % | 159 / 51 / 346 / 337 |
| Sulit · Kepulauan Riau | 1.5 / 2.2 / 3.0 | 3 / 5 / 7 | 4 % | 2 % | 885 / 1,207 / 1,531 / 1,793 | 22 / 114 / 109 / 55 | 87 % | 177 / 56 / 329 / 320 |
| Sulit · Jawa Tengah | 1.4 / 2.1 / 3.0 | 3 / 5 / 7 | 2 % | 1 % | 851 / 1,151 / 1,442 / 1,824 | 26 / 124 / 95 / 55 | 85 % | 163 / 45 / 322 / 361 |
| Sulit · Sulawesi Selatan | 1.5 / 2.2 / 3.1 | 3 / 5 / 8 | 5 % | 2 % | 876 / 1,190 / 1,508 / 1,978 | 15 / 123 / 106 / 56 | 86 % | 183 / 52 / 318 / 326 |

With "Bantuan waktu" (Jawa Tengah, 300 games each): Mudah all 9 in 58 %, Sedang 41 % (median 2.9 min, 8 boxes), Sulit
28 % (7 boxes); balance failures drop from about 175 to 61 (Sedang).

- **Targets met.** Sedang: median 2.6 to 2.7 min and 6 to 7 boxes (target 2.5 to 4 min, 5 to 7 boxes). Mudah clears all
  nine about half the time (47 to 56 %). Sulit rarely (2 to 5 %).
- **Province.** Sand stops the gacuk sooner and with less spread, so throws land a little more often there (Kepulauan
  Riau and Sulawesi Selatan 89 to 93 % against 86 to 91 % on earth); the trip does not depend on the province.
- **What ends games.** Throws are the most common cause on Mudah and Sedang; on Sulit balance catches up (the window
  is 0.52 s at box 9). Most Meleset happen at boxes 4 to 8 (the double rows and the long throws).
- **Model** (`lib/games/engklek/sim-player.ts`):
  - Aims 3 to 7 s at the box's centre; angle error 0.045 rad, distance error 6 %. A full-length guide makes them 80 % /
    40 % smaller.
  - Does not know the slide at first and learns 60 % of it per throw.
  - Presses 0.32 ± 0.13 s after the settle; 2 % too early; 1.2 % lapses of 0.4 to 1.4 s; rests on two feet 30 % of the
    time (0.6 to 2.2 s).
  - Presses the wrong button 0.6 % of the time, 3 % on the tricky hops (one foot next to the gacuk, after a jump over
    it); forgets "Ambil" 2 %.

### Performance (`main` vs branch, interleaved, one session, CPU 4×, 2 rounds, overlays hidden)

**Villages.** "Court" = the camera in front of the Lapangan Engklek; on `main` the same camera sees empty ground.

| Village | phone first | phone court | desktop first | desktop court | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Aceh | −3.4 % | −5.1 % | +3.3 % | 0.0 % | +1 | +0.1k |
| Sumatera Selatan | −0.5 % | +9.8 % | −0.6 % | +11.2 % | +1 | −0.3k |
| Kepulauan Riau | +2.0 % | −0.5 % | +1.9 % | +0.6 % | +1 | +0.1k |
| Jawa Tengah | +0.6 % | +2.8 % | +0.7 % | +0.8 % | 0 to +1 | ± 0 |
| Sulawesi Selatan | 0.0 % | +0.6 % | +2.5 % | −1.4 % | 0 to +1 | −0.1k |

First views are equal within noise; at the court −5.1 % to +11.2 % (budget +20 %). The court is about a hundred
triangles; the +1 draw call is its sign. Absolute: first view 7.4 to 10.9 fps this session.

**Games** (frame-time change, branch vs `main`):

| Game, moment | phone 390x844 | landscape 844x390 | desktop 1440x900 |
|---|---|---|---|
| Gasing, aiming / tops spinning | −0.9 / −2.0 % | +0.3 / 0.0 % | −1.5 / −0.6 % |
| Congklak, idle / sowing | −6.3 / −2.2 % | +2.1 / +1.4 % | +0.3 / −3.9 % |
| Galasin, mid-run Sedang | +0.2 % | −0.2 % | +1.2 % |
| **Engklek** (new), a trip on Sedang | 29.0 fps, 0 long tasks / 5 s | 24.9 fps, 0 | 13.7 fps, 3 (Galasin 12.9, 8 to 9) |

**JS** (gzip transfer, cache off, phone, the game started so the costume chunks are counted; `main` → branch):

| Page | main | branch | Change | Beyond `/main` |
|---|---|---|---|---|
| `/main` | 253.5 KB | 253.5 KB | 0.0 | — |
| `/main/engklek` | (404 page) | 313.6 KB | new | 67.6 KB (+ the audio runtime while sound is on) |
| `/main/gasing` | 292.7 KB | 293.7 KB | +1.0 | 46.7 → 47.7 KB (pre-Phase-40 275.1: **+18.6**) |
| `/main/congklak` | 285.5 KB | 285.1 KB | −0.4 | 39.5 → 39.1 KB (pre-Phase-40 267.7: **+17.4**) |
| `/main/galasin` | 307.4 KB | 307.8 KB | +0.4 | |
| `/main/dapur-rasa` | 317.4 KB | 317.6 KB | +0.2 | |
| `/main/egrang` | 316.5 KB | 316.3 KB | −0.2 | |
| `/jelajah` | 549.7 KB | 549.7 KB | +0.1 | |
| `/jelajah/aceh` full | 661.6 KB | 658.6 KB | −3.0 | |
| `/jelajah/aceh`, `/jelajah/jawa-tengah` 2d | 353.9 KB | 352.9 / 352.8 KB | −1.0 / −1.1 | |

Before the light entries the costume split alone gave Gasing +1.6, Congklak +2.6, Galasin +1.4, Dapur Rasa +1.3 KB
against `main`, because the library stayed one chunk shared by every game. The light entries cut the shared core to
7.9 / 8.4 KB; the remaining growth is the second costume chunk (section 5).

## 9. Out-of-scope observations

- **Bumper fade and axe.** The bumper's game scene fades in, so axe measured too early sees blended button colours. On
  the branch the light desktop scene was still fading at 600 ms in 2 of 4 runs (`main`: 0 of 4); at 1,200 ms both are
  clean. Not a real contrast problem, but the scene may take a little longer to settle with six buttons.
- **Headless speed.** The recorded game took 571 s of wall time for 191 s of game time (1280x800 recording + SwiftShader).
  The fixed-step engine keeps the game correct, but recordings take long; real devices are not measured yet.
- **Keyboard throw precision.** With the power running up and down, a keyboard throw depends on release timing (one
  scripted miss at 1.6 s per cycle, none at 2.4 s). If keyboard players struggle, a stepwise power (arrows up / down)
  could be added.
- **Leftover processes.** This phase's own servers (dev server, branch :3101, `main` :3102, fake Supabase :54329) were
  stopped at the end; the backend on :3002 was left running, as found. A stray `next build` of the `main` worktree,
  started by a mistyped command after all `main` measurements, was stopped; that worktree must be rebuilt before the
  next A/B. The worktree stays at `D:/dev-cache/tmp/phase-40/main-wt`.
- **The branch's `.next`** is the local-auth build (the last build); rebuild in supabase mode before serving it again.

## 10. Open questions

1. **Curator**: Engklek's "Tentang permainan" text; the four unverified names (sondah, dengklek, sunda manda, ingkling)
   and their regions; whether a PROT record of engklek can be added as a real source.
2. **Boss**: does the feel match the concept: the slingshot throw, "Ambil" between the two buttons, the wobble meter on
   one foot, the sideways court on landscape phones?
3. **Rules to confirm**: one foot in the free box when the gacuk lies in a double row; the turn at the 7-8 row when the
   gacuk lies in the head; "2 KAKI" to land home. These are common ways to play but were our choice.
4. **JS budget**: accept Gasing +18.6 / Congklak +17.4 KB over pre-Phase-40, or have the opponent wear the player's
   province (saves the second costume chunk, about 2 to 2.5 KB) or precompute the costume shapes at build time?
5. **Costumes**: Egrang's computer keeps the variant's costume when the player follows the village. Fine?
6. **Stars**: the thresholds come from the tuning; adjust them after the boss has played?

## 11. Ready for next phase?

Yes. Nothing blocks it. The curator review (Engklek's texts), the boss's feel check, and the decision on the JS budget
(question 4) can happen in parallel.
