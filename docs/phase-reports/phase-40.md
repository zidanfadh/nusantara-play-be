# Phase 40: Galasin (a timing mini game), flat 2D characters in Gasing and Congklak, Dapur Rasa follow-ups

## 1. Summary

The fifth hosted game, **Galasin**, is at `/main/galasin` (public, records nothing). The boss's five rules are kept
exactly: guards walk left and right along their lines, they speed up as the game goes on, one input (Space, tap,
click; Enter too) moves the player forward, a touch ends the run ("Mati!"), and it is a timing game.

- **How it plays.** The player hops box by box across a gobak sodor court drawn in chalk, turns at the far end
  ("Balik!") and comes home ("Pulang!"). Each lap speeds the guards up and adds new moves: feints, a wide line with two
  crossing guards, early turns announced by a foot-stamp.
- **Engine and tuning.** The engine is pure and seeded, and a simulation proves every box stays reachable. It is tuned
  with a documented simulated player: on Sedang the median run is 63–66 s and 3 laps.
- **Accessibility.** "Bantuan waktu" slows the guards 40 % for keyboard and screen-reader players.
- **Villages.** Every village has a "Lapangan Galasin" (a flat chalk court with a sign) that opens the game in that
  province. The warung's board now reads "Warung Dapur Rasa", and the intro bumper has five buttons.
- **Gasing and Congklak** show their players as flat 2D characters with reactions. Both stay within +10 % frame time,
  but their JS grew +17.6 / +17.8 KB gzip against a +15 KB budget (section 5).
- **Dapur Rasa** shows the local best on its start screen and caps its live canvas.
- **Measuring environment.** The calm re-measurement showed that the Phase 39 frame-rate drop comes from the
  measuring environment, not from our code.

**The phase is complete**, with one budget miss (Gasing / Congklak JS) reported as a deviation with a way to fix it.

## 2. Git

| Repo | Branch | Base | Commits (oldest first) |
|---|---|---|---|
| nusantara-play-fe | `phase-40-galasin` | `main` `3fd56d4` | `54a1a23` step 1 engine · `3e960bd` step 2 UI · `874d35a` step 3 integration (+ the warung sign of step 5) · `a593cf5` step 4 Gasing / Congklak characters · `bbfc58a` step 5 Dapur Rasa · `fc4f1d7` Gasing performance · `a9f3ff5` Gasing axe fixes · `0b3aefa` CLAUDE.md |
| nusantara-play-be | `phase-40-galasin` | `main` `305b13f` | `7e448cd` step 0 plan and baseline · the final commit (this report, CLAUDE.md) |

`git diff --stat main...HEAD`: frontend 66 files changed, 5,333 insertions(+), 240 deletions(−); backend: CLAUDE.md
and this report. Nothing was pushed. Before branching, both repos had `main` = `origin/main` (0 / 0 after
`git fetch --prune`). `git branch --no-merged origin/main` was empty in both, so no earlier phase was left unmerged
(Phase 39: frontend PR #36, backend docs on `main`).

## 3. Changes

**Frontend** (`nusantara-play-fe`):

- **Galasin engine**, new in `lib/games/galasin/`:
  - `types.ts`: state, guards, events.
  - `rules.ts`: every number.
  - `guards.ts`: guard motion and patterns.
  - `engine.ts`: the 120 Hz deterministic engine and the headless runner.
  - `sim-player.ts`: the documented typical player.
  - `layout.ts`: the court on screen.
  - `texts.ts`: every Indonesian string; the rules sheet is generated from `rules.ts`; "Tentang permainan" carries the
    curator marks.
  - `settings.ts`: settings, tutorial flag, best score.
  - `sound.ts`: what plays for what, the kendang tempo, the cue sheet.
  - `from-link.ts`, `random.ts`.
- **Galasin UI**, new in `components/games/galasin/` and `app/main/galasin/page.tsx`:
  - `GalasinGame.tsx`: the page.
  - `GalasinPlay.tsx`: loop, canvases, the court button, HUD, pause, end screen.
  - `court-art.ts`: the static court and backdrop.
  - `render.ts`: the live layer and effects.
  - `figures.ts`: characters, poses, sprite banks.
  - `StartScreen.tsx`, `InfoSheets.tsx`, `Tutorial.tsx`, `use-galasin-sound.ts`.
- **Shared backdrop.** `components/games/shared/province-backdrop.ts` (new) holds the province looks, landscapes,
  rumah adat silhouettes and `shadeOf`. They moved out of Dapur Rasa's `warung-art.ts`, which now imports them, as does
  `food-art.ts`. Drawing is unchanged.
- **Dapur Rasa.**
  - `StartScreen.tsx`, `DapurRasaGame.tsx`, `lib/games/dapur-rasa/texts.ts`: the local best on the start screen.
  - `DapurRasaPlay.tsx`: the live canvas capped at 1.6 MP (`liveRatio`, `?debug=1&cap=`).
- **Gasing.**
  - `components/games/gasing/players.ts` (new): the characters, their spots and poses, cached tags.
  - `GasingArena.tsx`: draws them. The `throw` event starts the throw. The tags move above the heads. The axe fixes:
    round dots `role="img"`, a darker turn banner.
  - `GasingGame.tsx`: passes the character choice.
- **Congklak.**
  - `components/games/congklak/BoardPlayers.tsx` (new): the characters, reactions, the "Giliran" badge.
  - `CongklakGame.tsx`: reactions from the move events, the board flanked by the players, the result card over the
    board only.
- **Audio.** `lib/audio/core.ts` adds `step`, `whistle` and `cheer`, synthesized.
- **Links and listing.**
  - `lib/games/links.ts`: `galasin`, its village allowlist, `PROVINCE_GAMES`, `GAME_SPOT_TITLES`.
  - `lib/games/registry.ts`: the `/main` card.
  - `components/jelajah/bumper/GameScene.tsx`: five buttons.
  - `components/jelajah/GamePrompt.tsx`: the court's title and icon.
- **Villages.**
  - New: `lib/jelajah/engine/court.ts` (the court's numbers, area, sign collider), `lib/jelajah/engine/spot-sign.ts`
    (sign frames), `lib/jelajah/three/spot-sign.ts` (the two-sided sign mesh).
  - `lib/jelajah/three/canvas-textures.ts`: `createSpotSignTexture`.
  - `components/jelajah/three/VillageScene3D.tsx`: `SpotSigns`.
  - `lib/jelajah/three/village-geometry.ts`: `addCourt`.
  - `lib/jelajah/engine/collision.ts`: the court's area and `gameSpotColliders`.
  - `lib/jelajah/engine/camera-volumes.ts`: the sign's camera solid.
  - `lib/jelajah/scenes/types.ts`: the `lapangan` style.
  - The five scene files: the court spot, appended after the warung.
- **Tests.**
  - New: `tests/games/galasin-engine.test.ts` (engine, reachability proof, tuning), `galasin-ui.test.ts`,
    `phase40-characters.test.tsx`, `dapur-rasa-start-best.test.tsx`, `tests/jelajah/court-spots.test.ts`.
  - Updated: `games-record-nothing`, `game-links`, `congklak-page-helpers`, `sound-core`, `bumper-scenes`,
    `camera-volumes`, `province-scenes`, `warung-spots`.
- **`CLAUDE.md`**: routes, the feature table, "Galasin (Phase 40)", the Gasing / Congklak / Dapur Rasa notes, the
  shared sections.

**Backend**: `CLAUDE.md` (the shared sections, identical to the frontend's) and this report.

## 4. Decisions

- **One axis, one column of boxes.** One input only moves forward (rule c), so the player always crosses on the
  middle axis; the challenge is *when* to hop. Waiting in a box is always safe: the depth reach is 0.07 court units,
  less than half a box.
- **Guard reach.** With arms out the guard's body is 0.28 court widths wide, and a touch uses the inner 70 % of both
  bodies. The first value (0.20) let the typical player rush through: 7 laps in 54 s on Sedang.
- **The pair line.** The two guards walk the *whole* line in opposite directions, crossing each other (offset 0.08 of a
  round trip, × 0.7 speed). The first version (each guard on its own half, half a period apart) blocked the middle
  about 80 % of the time and caused over half the deaths.
- **The early reverse** stands and stamps for 250 ms, then turns, at 0.22 to 0.34 past the middle. A test proves that
  a hop started when the stamp begins is never touched by that guard.
- **Feints** never stop inside the middle band: a feint misleads, it never simply blocks the way.
- **Speed** grows per lap only (× 1.12 / 1.2 / 1.2), up to a cap per difficulty that keeps every box reachable
  (tested). Each line gets a random factor (± 8 to 12 %) per lap, so lines are never in step.
- **Scoring** follows the prompt. Semangat drains 0.1 / s while waiting (after the first hop) and refills 0.12 per hop;
  its bonus is up to 10 points per line.
- **Stars** are set from the tuning: 1 star ≈ finishing a lap, 2 ≈ the median, 3 ≈ the top 15 to 20 %.
- **Typical player.** The model waits for a guard to *pass* (a 0.5 s buffer), not just for "a gap now". People play
  like that; the version without the buffer rushed in front of guards.
- **Costumes.**
  - Gasing: the player wears Kepulauan Riau's (the archive record's province).
  - Congklak: the player wears Sumatera Selatan's (the village with the congklak pavilion). This is a costume, not a
    claim about where congklak comes from.
  - Opponents are drawn from another province, seeded per match.
  - Galasin's guards wear the "alt" headwear, so the teams differ by more than colour. The player and the teammates
    have a dotted ring, and the player also has a tag.
- **The village court** is flat with no collider, as asked.
  - Only its sign blocks the player: the board is at chest height, so the post-and-board footprint is both its
    collider and its camera solid.
  - The sign stands centred in front of the home line. No single side position worked in all five villages; this one
    does, with Aceh's court moved 0.4 m north of the first pick.
  - Standing anywhere on the court shows "Main Galasin".
- **Spot signs** are one mesh each (front and back quads in one geometry, one draw call), outside the merged mesh. That
  is how the warung got its sign without changing any fingerprint.
- **Assist and best score.** Galasin remembers the assist setting. A run with the assist never stores a best, and the
  end screen says so.
- **The bumper** uses two columns on phones (the fifth button spans both) instead of five stacked buttons, which would
  push the scene off short screens.

## 5. Deviations

- **JS budget missed for Gasing and Congklak.** Gasing grew +17.6 KB gzip and Congklak +17.8 KB, against +15 KB each.
  - 14.1 KB of each is the shared flat-character library chunk (renderers, skeleton, face, five costumes). Egrang
    carries the same library (+16.5 KB in Phase 38).
  - Changing imports would save only a few hundred bytes: the five costumes alone are about 12 KB of source gzip.
  - Fix for a later phase: load the costumes per province asynchronously (about 6 KB less per game), an API change of
    the shared library.
  - Frame time is within budget (section 8).
- **Dapur Rasa canvas cap.** It changes nothing at 1440×900: that live canvas is 0.82 MP, smaller than the phone's
  1.0 MP, and the slower desktop comes from the environment (section 8). The 1.6 MP cap is kept for HiDPI laptops and
  large screens.
- **The pair line** is two crossing guards, not halves (section 4).
- **Regional names.** None are attributed to a region: no PROT record exists, so the three names are listed as "belum
  terverifikasi".
- **Gasing's top tags** ("Kamu" / "Komputer" beside the tops in hand) moved above the characters' heads, so each side
  has one tag.
- **Gasing accessibility fixed beyond the prompt.** Two axe violations already on `main` (round dots, turn-banner
  contrast) were fixed, because the page was being changed anyway.
- **Commits.** The warung sign (step 5) shares its code with the court sign, so it is in the step 3 commit.
- **No `.mp4`**: Playwright's `.webm`, without sound (as in Phase 39); the sound was checked with the offline WAV.
- **Hidden-tab check.** A headless page is never hidden by switching tabs, so the scripted "tab switch pauses" check
  sets `document.hidden` and fires `visibilitychange`.

## 6. Verification

Disk before: C: 7.1 GB, D: 335 GB free. After: C: 7.0 GB, D: 335 GB. Production was never contacted: the harness
aborts every request to `api.nusantaralegacy.org`. The local backend (`:3002`, local dev database) and the Phase 19
fake Supabase (`:54329`) served the login-gated villages.

| Command / check | Result |
|---|---|
| `pnpm test` (`vitest run`, final HEAD) | exit 0, **146 files, 2,040 tests passed**, 0 failed, 0 skipped (Phase 39: 141 / 1,939) |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = baseline**; the same 50 files; none of the 65 touched files has a problem |
| `pnpm check:jelajah` | `check:jelajah OK` |
| Production build, supabase mode | exit 0, `○ /main/galasin` static |
| Production build, local auth mode | exit 0 |
| axe (WCAG 2.0 / 2.1 A + AA) | **92 pages, 0 violations** after the Gasing fix (before: 18 on the 12 Gasing pages, the same 18 on `main`) |
| Scripted interaction (production build) | 32 checks: 31 in each run, all 32 across two runs; see below |
| Village prompts (production) | all five: on and next to the court "Lapangan Galasin · Main Galasin" → `/main/galasin?provinsi=<slug>&from=jelajah-<slug>`; 2d tier cards too; 0 page errors |
| Bumper game scene | 5 buttons, all on screen, ≥ 44 px: 1 row at 1440x900, 2 at 844x390, 3 at 390x844 |
| Screenshots | `D:/dev-cache/screens/phase-40/galasin/<province>/<portrait\|landscape\|desktop>-<light\|dark>-<1-start…6-end>.png` (180), `…/village/`, `…/bumper/`, `…/look/` (Gasing, Congklak) |
| Recording | `D:/dev-cache/screens/phase-40/video/galasin-jawa-tengah-sedang-1280x800.webm` (19.3 MB, a whole live Sedang run by the typical player: 113 s game time, 5 laps, 51 lines, 2,318 points) |
| Offline run WAV | 120.5 s, 286 cues, peak −4.9 dBFS, RMS −25.6 dBFS, **0 clipped samples**, ≤ 5 voices (cap 24) |

Axe scope: `/main/galasin` (start, about sheet, rules sheet, tutorial, mid-run, paused, end screen), `/main`,
`/main/gasing` and `/main/congklak` with the characters (play and end), `/main/dapur-rasa`'s start screen with a
stored best, the bumper's game scene, and the villages' full and 2d tiers. Each at 390x844, 844x390 and 1440x900, light
and dark; the villages in two viewports.

The 32 scripted checks:

- **Galasin**:
  - Jawa Tengah preselected.
  - The tutorial shows its 3 steps, "Lewati" skips it, and it is remembered.
  - A tap hops one box; Space on the court button hops one (no double hop); Enter hops one.
  - Four presses during one hop: exactly one buffered.
  - A whole lap gives "Balik!" and "Pulang!", which the live region speaks.
  - P pauses and the clock stops; the resume button resumes; Esc pauses and resumes.
  - A hidden tab pauses.
  - A guard placed in the way gives "Mati!", the end screen with "Tentang permainan" and the curator mark, a stored
    best, and the live region. "Main lagi" starts a new run.
  - Assist: the badge shows; every guard is at most 0.45 × 1.1 × 0.6; the end note shows; no best is stored.
- **Gasing**: a whole Pangkah match with the characters ends.
- **Congklak**:
  - Both characters stand beside the board; the turn shows by pose and badge.
  - Reactions seen: turn, sowing (a run at "cepat"), capture, extra turn, surprised, win and lose (a run at "tanpa").
- **0 page errors.**

## 7. Manual checks (for the boss)

1. Open `/main`: a fifth card "Galasin". Open it.
2. The start screen shows five courts (Aceh … Sulawesi Selatan); Jawa Tengah is chosen the first time. Choose Sedang
   and "Mulai main".
3. The tutorial shows 3 steps (Lompat, Tunggu celah, Pulang). "Lewati" closes it, and it does not come back after a
   reload.
4. Tap the court (or press Space or Enter). Your character hops one box. Guards in costume walk left and right with
   their arms out.
5. Wait in a box until the guard in front has passed, then tap. At the far end "Balik!" appears; come back to the
   start line for "Pulang!" (your two teammates cheer). The guards then get faster.
6. On later laps: a guard may stop for a moment (a feint); a wide (double) line may have two guards crossing; a guard
   may stamp its foot and turn back early (watch for the stamp).
7. Let a guard touch you: a whistle, "Mati!", then the end screen. It shows stars, score, laps, lines, the best
   "Nyaris!" streak, the best score on this device, "Main lagi", "Ganti provinsi" and the "Tentang permainan" card.
8. Press P or Esc to pause and again to continue. Switching to another tab pauses too.
9. On the start screen, tick "Bantuan waktu": the guards are clearly slower, the HUD says "Bantuan waktu aktif", and
   the end screen says the score does not count as a best.
10. Try every province (the costumes and the landscape change), the dark theme, and a phone in portrait and in
    landscape.
11. In Jelajah, every village has a chalk court with a "Lapangan Galasin" sign. Near it or on it, "Main Galasin" opens
    the game in that province; "Kembali ke desa" returns. The warung's board now reads "Warung Dapur Rasa".
12. In the intro bumper's game scene there are five buttons, all on one row on a computer.
13. Gasing:
    - Your character stands beside the arena (in Kepulauan Riau's costume), the computer's on the other side in
      another province's costume.
    - While you pull back, your character winds up; on release it throws. At the end the winner cheers and the loser
      is disappointed.
14. Congklak:
    - The two characters stand beside the board. The one whose turn it is raises a hand and has a "Giliran" badge.
    - While sowing, the character moves its arms; a capture shows "Tembak!", an extra turn "Main lagi!".
    - At the end: "Menang!" with a cheer, or disappointment.
15. Dapur Rasa: the start screen shows "Skor terbaik di perangkat ini" for the chosen warung and difficulty.

## 8. Findings

### Step 0: PROT search (local dev database, read-only; `lib/prot`; the phase reports)

The query ran inside `BEGIN READ ONLY`. It matched names on galasin, galah asin, gobak / gobag, sodor, hadang,
benteng, cak bur and margala, and descriptions on the same words except galah asin and benteng.

| Title | Province | Status | Note |
|---|---|---|---|
| DEMO Gobak Sodor | Jawa Barat (32) | ARSIP_NASIONAL (local seed only) | the `db:setup` DEMO record; text "DEMO data for local development only." |

There is no real record. Galasin's "Tentang permainan" therefore states only the general shape of the game, and lists
"gobak sodor", "galah asin" and "hadang" as unverified names without regions. Every line awaits the curator.

### Step 0: calm performance re-measurement

Before measuring, a duplicate backend watcher from an earlier phase (`nest start --watch`, about 4,000 CPU s, serving
nothing) was stopped. Nothing else was busy (idle load about 5 %; the owner's Chrome, VS Code, Steam and Docker were
idle and left alone). Free RAM was 2.0 to 2.7 GB. All runs: headless Chrome 158 + SwiftShader, CPU 4×, full tier,
overlays hidden.

Mean fps. "Calm" = `main`, 3 rounds; "A/B" = `main` and the **Phase 37 code** (`9053edd`, built the same way)
interleaved, 2 rounds.

| Measure | Phase 37 report | Phase 39 report | calm `main` | A/B `main` | A/B Phase 37 code |
|---|---|---|---|---|---|
| Aceh phone 390x844 | 9.4 | 8.4 | 7.6 | 7.9 | 7.5 |
| Aceh desktop 1440x900 | 7.3 | 6.5 | 6.2 | 6.4 | 6.3 |
| Jawa Tengah phone | 8.3 | 7.8 | 6.8 | 6.8 | 6.7 |
| Jawa Tengah desktop | 6.9 | 6.5 | 5.5 | 5.2 | 5.6 |
| Egrang Batok phone / landscape / desktop | (P38 15.6 / 14.1 / 9.3) | 12.8 / 12.8 / 8.6 | 11.2 / 11.5 / 7.4 | 10.7 / 11.3 / 7.7 | 11.1 / 11.1 / 7.3 |
| Egrang Bambu phone / landscape / desktop | (P38 18.0 / 17.4 / 10.5) | 14.3 / 14.8 / 9.1 | 12.7 / 13.3 / 8.4 | 11.2 / 11.4 / 7.3 | 11.3 / 12.4 / 7.3 |

**The drop is not our code and not machine load.** The Phase 37 code, measured today, is as slow as today's `main`
(within ±6 %; single samples vary ±15 %), and nothing else was running. What changed is the environment itself:
the headless Chrome / SwiftShader build (158.0.8127.89 runs; .108 is installed and waits for a restart), and possibly
the low free memory. The final A/B ran later that night and measured everything about 20 % faster, `main` too. So
every comparison in this phase is `main` vs branch, interleaved in one session.

### Galasin tuning (the documented typical player, 300 seeded runs per difficulty and province)

| Difficulty · province | Run length p10 / p50 / p90 (s) | Laps p10 / p50 / p90 | Score p25 / p50 / p75 / p90 | Stars 0 / 1 / 2 / 3 (of 300) | Deaths by pattern (sweep / feint / pair / reverse) |
|---|---|---|---|---|---|
| Mudah · Aceh | 42 / 90 / 152 | 3 / 7 / 9 | 2,277 / 3,821 / 4,881 / 5,904 | 15 / 115 / 142 / 28 | 145 / 22 / 116 / 17 |
| Mudah · Sumatera Selatan | 35 / 84 / 157 | 3 / 7 / 9 | 1,752 / 3,685 / 4,836 / 5,933 | 27 / 122 / 123 / 28 | 128 / 27 / 128 / 17 |
| Mudah · Kepulauan Riau | 43 / 87 / 151 | 3 / 7 / 9 | 2,281 / 3,854 / 4,822 / 5,903 | 18 / 114 / 141 / 27 | 139 / 29 / 108 / 24 |
| Mudah · Jawa Tengah | 38 / 87 / 153 | 3 / 7 / 10 | 1,762 / 3,761 / 4,810 / 6,820 | 25 / 111 / 131 / 33 | 142 / 31 / 112 / 15 |
| Mudah · Sulawesi Selatan | 38 / 84 / 149 | 3 / 6 / 9 | 2,226 / 3,174 / 4,807 / 5,906 | 16 / 137 / 120 / 27 | 126 / 28 / 128 / 18 |
| **Sedang** · Aceh | 30 / **64** / 122 | 2 / **3** / 5 | 1,173 / 1,319 / 1,854 / 2,428 | 13 / 130 / 99 / 58 | 116 / 36 / 116 / 32 |
| Sedang · Sumatera Selatan | 33 / 65 / 119 | 2 / 3 / 5 | 1,158 / 1,359 / 1,841 / 2,427 | 16 / 122 / 105 / 57 | 122 / 41 / 107 / 30 |
| Sedang · Kepulauan Riau | 27 / 64 / 119 | 2 / 3 / 5 | 842 / 1,336 / 1,850 / 2,437 | 23 / 117 / 98 / 62 | 121 / 49 / 100 / 30 |
| Sedang · Jawa Tengah | 29 / 63 / 107 | 2 / 3 / 5 | 847 / 1,312 / 1,810 / 2,396 | 13 / 131 / 115 / 41 | 102 / 39 / 134 / 25 |
| Sedang · Sulawesi Selatan | 31 / 66 / 122 | 2 / 3 / 5 | 1,167 / 1,346 / 1,838 / 2,449 | 17 / 117 / 107 / 59 | 120 / 39 / 112 / 29 |
| Sulit · Aceh | 18 / 46 / 110 | 1 / 2 / 3 | 441 / 757 / 938 / 1,322 | 27 / 97 / 111 / 65 | 60 / 64 / 142 / 34 |
| Sulit · Sumatera Selatan | 19 / 49 / 103 | 1 / 2 / 3 | 416 / 769 / 1,168 / 1,320 | 23 / 99 / 111 / 67 | 81 / 69 / 118 / 32 |
| Sulit · Kepulauan Riau | 20 / 53 / 106 | 1 / 2 / 3 | 435 / 781 / 1,196 / 1,332 | 17 / 97 / 113 / 73 | 95 / 47 / 119 / 39 |
| Sulit · Jawa Tengah | 19 / 47 / 100 | 1 / 2 / 3 | 425 / 756 / 916 / 1,298 | 20 / 105 / 113 / 62 | 89 / 46 / 138 / 27 |
| Sulit · Sulawesi Selatan | 16 / 52 / 103 | 1 / 2 / 3 | 430 / 786 / 1,209 / 1,322 | 29 / 89 / 104 / 78 | 78 / 54 / 124 / 44 |

- **Targets met.** Sedang: median 63–66 s and 3 laps (target 60–90 s and 2–4 laps). Mudah is forgiving (84–90 s, 6–7
  laps; under 10 % die before the first "Pulang!"). Sulit is tense (46–53 s, 2 laps).
- **Province.** The engine does not depend on the province (only the look does); the per-province rows differ only by
  their seeds.
- **Most dangerous pattern.** The crossing pair line causes 35 to 45 % of all deaths although at most one line per lap
  has it. The stamp telegraph works: early reverses cause about 10 %.
- **Model** (`lib/games/galasin/sim-player.ts`):
  - Looks every 60 ms, after a 0.15 to 0.4 s settle on landing.
  - Sees a guard's place ± 0.02 and predicts its walk; a stopped guard is assumed to walk on. Notices 75 % of stamps.
  - Hops when the predicted clearance is ≥ 0.07 over the touch window plus a 0.5 s buffer. Both shrink 12 % per second
    of waiting, down to 35 %.
  - Makes a rash hop 1 % per look after 3 s of waiting. Presses 0.1 ± 0.045 s after deciding.
- **Reachability proof** (tests): for every difficulty, every pattern and both assist settings, at the speed cap × the
  largest line factor, a safe hop start comes within 3 s and is available ≥ 15 % of the time (12 seeds × 90 s each).

### Performance (main vs branch, interleaved, one session, CPU 4×, overlays hidden)

**Villages** (2 rounds). "Court" = the camera in front of the Lapangan Galasin; on `main` the same camera sees empty
ground. Frame-time change, branch vs `main`:

| Village | phone first | phone court | desktop first | desktop court | Draw calls | Triangles |
|---|---|---|---|---|---|---|
| Aceh | +1.0 % | +9.8 % | −0.7 % | +15.6 % | +2 | ± 0.1k |
| Sumatera Selatan | 0.0 % | +9.6 % | −1.3 % | −0.7 % | +0 to +2 | ± 0.1k |
| Kepulauan Riau | −2.1 % | −3.7 % | +7.0 % | −1.9 % | +2 | −0.2k |
| Jawa Tengah | −2.3 % | +10.1 % | −1.4 % | +6.2 % | +1 to +2 | +0.1k |
| Sulawesi Selatan | +6.6 % | −3.2 % | 0.0 % | +0.7 % | +1 to +2 | +0.1k |

- **First views** are equal within noise.
- **At the court** the frame time is −3.7 % to +15.6 %, inside the +20 % village budget. The court and its sign are
  about a hundred triangles. The +2 draw calls are the two text signs (court and warung).
- **Absolute fps** this session: first view 6.8 to 10.4.

**Games:**

| Game, moment | phone 390x844 | landscape 844x390 | desktop 1440x900 | Budget |
|---|---|---|---|---|
| Gasing, tops spinning (3 rounds) | +3.2 % | +3.9 % | +3.1 % | ≤ +10 % ✓ |
| Gasing, aiming | −2.5 % | +2.0 % | +6.4 % | ✓ |
| Congklak, sowing | +2.3 % | +5.5 % | −6.9 % | ✓ |
| Congklak, idle | +0.2 % (60 fps) | +0.3 % | +0.4 % | ✓ |
| Egrang Batok / Bambu, mid-race | −5.7 / +4.8 % | −0.7 / −0.6 % | 0.0 / 0.0 % | unchanged |
| Dapur Rasa, desktop Jam Sibuk | | | +1.1 % | unchanged |
| **Galasin** (new), mid-run Sedang | 24.8 fps | 24.0 fps | 12.9 fps | (Dapur Rasa desktop 13.2) |

- **Gasing.** The first version used a rotated idle sway and redrew its tag text every frame; it cost up to +10 % on the
  phone. A whole-pixel shift and cached tag images fixed it.
- **Galasin cost.** The walking guards are drawn as cached sprite images (one per quantised pose), so Galasin costs
  about the same as Dapur Rasa and Egrang here. Long tasks during a Galasin run: 1 to 4 per 5 s on phones; on desktop
  every frame is over 50 ms (raster-bound, like the other games).

**Dapur Rasa canvas cap (step 5):**

| Configuration | phone 390x844 dpr 2 | desktop 1440x900 dpr 1 |
|---|---|---|
| `main` (no cap) | 19.4 fps (backing 748x1350) | 10.5 fps (1120x731) |
| branch, cap 1.6 MP (default) | 19.0 (unchanged size) | 10.5 (unchanged size) |
| branch, cap 1.0 / 0.6 / 0.4 MP | 19.0 / 20.0 / 22.1 | 10.4 / 10.2 / 10.6 |
| **Probe: bare page, two canvases, no app code** | 43 fps (374x675 CSS) | 29–30 fps (1120x731 CSS); 38–41 at half the CSS size |

The desktop is slower although its canvas has *fewer* pixels than the phone's. A bare page with no app code shows the
same gap. In headless Chrome + SwiftShader a canvas's on-screen size costs more than its backing pixels, so capping
the backing cannot close the gap. The cap stays at 1.6 MP to limit HiDPI laptops and big screens.

**JS** (gzip transfer, cache off, phone, the game started; `main` → branch):

| Page | main | branch | Change | Beyond `/main` |
|---|---|---|---|---|
| `/main` | 253.5 KB | 253.5 KB | 0.0 | — |
| `/main/galasin` | (404 page) | 307.4 KB | new | 61.4 KB (+ the audio runtime while sound is on) |
| `/main/gasing` | 275.1 KB | 292.7 KB | **+17.6 KB** | 29.1 → 46.7 KB |
| `/main/congklak` | 267.7 KB | 285.5 KB | **+17.8 KB** | 21.7 → 39.5 KB |
| `/main/dapur-rasa` | 317.3 KB | 317.4 KB | +0.1 | |
| `/main/egrang` | 316.9 KB | 316.5 KB | −0.5 | |
| `/jelajah` | 550.6 KB | 549.7 KB | −1.0 | |
| `/jelajah/aceh` full | 653.7 KB | 661.6 KB | +7.9 KB (court, signs) | |
| `/jelajah/aceh`, `/jelajah/jawa-tengah` 2d | 347.3 KB | 353.9 KB | +6.6 KB | |

Gasing's and Congklak's growth is mostly the shared flat-character chunk (14.1 KB gzip); see section 5.

## 9. Out-of-scope observations

- **Measuring environment.** The headless Chrome on this machine is slower than in Phases 36 and 37, for the old code
  too. A Chrome update (158.0.8127.108) is installed and waiting for a restart, and free memory was 2 to 2.7 GB.
  Absolute numbers from different sessions are not comparable (the final A/B ran about 20 % faster than step 0, `main`
  included). Only interleaved A/Bs are reliable.
- **Canvas size costs here.** In this environment a canvas's on-screen size matters more than its pixel count, which
  affects every 2D game at 1440x900. Real desktop GPUs are not measured yet.
- **Pair-line difficulty.** The crossing pair line is the main cause of death on every difficulty. If players find it
  unfair, lower `PAIR.speedFactor` (0.7) in `rules.ts`.
- **Truncated dev-server file.** Stopping `next dev` once truncated `.next/dev/types/validator.ts`, and the next
  `pnpm build` failed on it (the tsconfig includes `.next/dev/types`). Removing that generated file fixed it.
- **CRLF in the working copy.** Files written by scripts got CRLF line endings there; git stores LF
  (`.gitattributes`), so nothing in the repository changed.
- **Leftover processes.** The duplicate backend watcher from an earlier phase was stopped. The backend serving `:3002`
  was left running, as found. This phase's own servers (`main` build on :3102, fake Supabase :54329) were stopped at
  the end. The worktrees `D:/dev-cache/tmp/phase-40/main-wt` and `p37-wt` remain on D: for later A/Bs.

## 10. Open questions

1. **Curator**: Galasin's "Tentang permainan" text; the three unverified names (gobak sodor, galah asin, hadang) and
   their regions; and whether a PROT record of the game can be added as a real source.
2. **Boss**: does the timing feel match the concept: one-tap hops, safe waiting in a box, the stamp before an early
   turn? Should waiting cost more than bonus points?
3. **JS budget**: accept +17.6 / +17.8 KB for Gasing and Congklak, or schedule per-province costume loading (about
   6 KB less)?
4. **Costumes**: Gasing's player wears Kepulauan Riau's costume and Congklak's Sumatera Selatan's. Fine, or should the
   player's costume follow the last visited village?
5. **Stars**: Galasin's star thresholds come from the tuning. Adjust them after the boss has played?
6. **Court size**: the village court (2.6 × 4.0 m, 5 lines) is a symbol, not a real court (about 9 × 15 m). Is that
   right?

## 11. Ready for next phase?

Yes. Nothing blocks it. The curator review (Galasin's texts), the boss's feel check, and the decision on the JS budget
(question 3) can happen in parallel.
