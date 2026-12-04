# Phase 36: Quick fixes from the boss's review: see-through village camera, Egrang Batok timing and indicator, "JUARA" finish banner

## 1. Summary

The village camera no longer moves by itself: the Phase 34 camera collision (pull-in, lift over houses, camera-area
walls) is removed, and whatever stands between the camera and the player (walls, roofs, stands, gates, trees) now fades
in a soft dithered circle around the player, with the whole building cleared when the camera ends up inside one; only a
height clamp above the ground and the terrain remains. Egrang Batok was investigated with a new `?debug=1` timing log
before anything changed: the kendang was heard 27 to 35 ms after the beat that judges the steps, the beat was shown a
frame or more late, steps were judged at the end of their 1/120 s step, a stall moved the beat grid, a slip cost one or
two beats depending on its timing, and the first beat came without a count-in. All of it is fixed (the beat is heard on
the judging clock, every tap is judged at its own timestamp, one tap never counts twice, stalls are caught up, a slip
costs exactly one beat, count-in, obstacle window ±100 ms), with a new rhythm-game beat track over the "Kiri" / "Kanan"
pads, feedback after every step and an optional "Kalibrasi ketukan". The Egrang finish banner reads "JUARA" in #D3AF37
with a dark-brown outline. Tests, type check, lint, `check:jelajah`, axe (41 pages, 0 violations) and both production
builds pass. The A/B found two performance problems during verification, both fixed in step 4: the always-on
see-through cost +9 to +20 % frame time in the first view (now −1.2 to +4.5 %: it is compiled in only while something
is between the camera and the player), and the Batok indicator was expensive (cheaper drawing; Batok portrait still
20.3 → 15.6 fps in headless software rendering, see section 8 and the open questions). **The phase is complete.**

## 2. Git

| repo | branch | base | commits |
|---|---|---|---|
| nusantara-play-fe | `phase-36-quick-fixes` | `e23ba29` (origin/main, PR #32 merged) | `fe5bf95` step 0, `bb0482c` step 1, `359430c` step 2, `f30dd42` step 3, `37858f3` + `03d471d` step 4 (performance fixes), `2adf0cd` step 5 (CLAUDE.md measurements) |
| nusantara-play-be | `phase-36-quick-fixes` | `53ea483` (origin/main) | one commit: CLAUDE.md shared sections + this report (hash in the final message of the phase) |

Not pushed. The local `main` of the frontend was behind `origin/main` (8702be2 vs e23ba29); both phase branches start
from `origin/main`, where every earlier phase branch is merged (checked in both repos: `git branch -a --no-merged
origin/main` lists none). The upstream of both branches was unset so nothing can be pushed to `main` by accident.

`git diff --stat e23ba29...HEAD` (frontend):

```
 CLAUDE.md                                    | 162 +++++++--
 components/games/egrang/CalibrationSheet.tsx | 180 ++++++++++
 components/games/egrang/EgrangGame.tsx       |   7 +
 components/games/egrang/EgrangRace.tsx       | 326 +++++++++++++++++--
 components/games/egrang/StartScreen.tsx      |  23 +-
 components/games/egrang/render.ts            | 305 ++++++++++++++---
 components/games/egrang/use-egrang-sound.ts  |  56 +++-
 components/jelajah/three/VillageScene3D.tsx  | 109 +++++--
 lib/games/egrang/audio-clock.ts              |  29 ++
 lib/games/egrang/beat-track.ts               |  89 +++++
 lib/games/egrang/calibration.ts              | 103 ++++++
 lib/games/egrang/engine.ts                   |  94 ++++--
 lib/games/egrang/input.ts                    |  42 ++-
 lib/games/egrang/rules.ts                    |   7 +-
 lib/games/egrang/sound.ts                    |  17 +-
 lib/games/egrang/texts.ts                    |  55 +++-
 lib/games/egrang/timing-log.ts               | 137 ++++++++
 lib/games/egrang/types.ts                    |  17 +-
 lib/jelajah/engine/camera-collision.ts       | 469 ---------------------------
 lib/jelajah/engine/camera-volumes.ts         | 417 ++++++++++++++++++++++++
 lib/jelajah/engine/see-through.ts            |  86 +++++
 lib/jelajah/three/see-through.ts             | 141 ++++++++
 tests/games/egrang-components.test.tsx       |   8 +-
 tests/games/egrang-engine.test.ts            |   6 +-
 tests/games/egrang-input.test.ts             | 113 ++++++-
 tests/games/egrang-juara.test.ts             |  81 +++++
 tests/games/egrang-texts.test.ts             |   5 +-
 tests/games/egrang-timing.test.ts            | 253 +++++++++++++++
 tests/jelajah/camera-collision.test.ts       | 179 ----------
 tests/jelajah/camera-volumes.test.ts         | 192 +++++++++++
 tests/jelajah/rumah-adat-gates.test.ts       |   2 +-
 tests/jelajah/see-through.test.ts            | 178 ++++++++++
 tests/jelajah/surroundings.test.ts           |   6 +-
 33 files changed, 3038 insertions(+), 856 deletions(-)
```

Backend: `CLAUDE.md` (shared sections) and this report.

## 3. Changes

Frontend:

| file | why |
|---|---|
| `components/jelajah/three/VillageScene3D.tsx` | Camera: the orbit pose as is, plus the height clamp; no collision. See-through applied to the shared village material and the "Game segera hadir" text; one uniform update per frame; inside-a-building detection; step 4: the see-through switched on only while a camera → player segment is blocked (ramp, warm-up), `__nlVillage.seeThrough()`. |
| `lib/jelajah/engine/camera-collision.ts` → `camera-volumes.ts` | Renamed (git mv). The ray / clearance / lift / wall code removed; the volumes kept for the inside test; `terrainSolids`, `cameraFloor`, `clampCameraHeight` added; step 4: `occluderSolids` (+ tree / bamboo canopies and the boundary planting) and `segmentBlocked`. |
| `lib/jelajah/engine/see-through.ts` (new) | The see-through rule and its numbers (`SEE_THROUGH`, `seeThroughFade`), pure and tested. |
| `lib/jelajah/three/see-through.ts` (new) | The same formula as GLSL, `onBeforeCompile` injection (one program cache key), the shared uniform set; step 4: everything behind the define `NL_SEE_THROUGH`, `setActive`. |
| `lib/games/egrang/engine.ts` | `StepInput.at` (judged at the step's own moment; Bambu's sway phase too), `penaltyBeats` slip recovery and `resumeBeat`, obstacle window ±100 ms, `firstCountInBeat`, slip `reason` / `err` / `beat` / `foot`, `ignored` events. |
| `lib/games/egrang/input.ts` | The queue keeps each input's moment, duplicate window 80 ms, `MAX_LAG_SECONDS` 0.5 s and `MAX_STEPS_PER_FRAME` 60 (catch-up instead of skipping). |
| `lib/games/egrang/types.ts`, `rules.ts` | `SlipReason`, the new event fields, `resumeBeat`, `phaseTotal`; `batok.penaltyBeats: 1`. |
| `lib/games/egrang/audio-clock.ts` (new) | `whenHeardAt`: the context time at which a sound is heard at a performance.now() moment. |
| `lib/games/egrang/beat-track.ts` (new) | The indicator's state as data (`beatTrackState`), tested. |
| `lib/games/egrang/calibration.ts` (new) | "Kalibrasi ketukan": median offset, limits, per-browser storage in try/catch. |
| `lib/games/egrang/timing-log.ts` (new) | The `?debug=1` timing log types, join and summary. |
| `lib/games/egrang/sound.ts` | `batokCountIn`; the offline cue sheet counts in on the beat grid for Batok. |
| `lib/games/egrang/texts.ts` | Feedback words and symbols, beat-track labels, calibration texts, the Batok race hint, tutorial and rules; `FINISH_LABEL` "JUARA", `UI.finish` "JUARA!". |
| `components/games/egrang/EgrangRace.tsx` | Inputs with their moments and the calibrated offset, heard-time beat scheduling and count-in, the beat track drawn for the displayed moment, pad "Berikutnya", feedback chip, no extra slip flash, "JUARA!" only for the winner, the timing log and panel. |
| `components/games/egrang/render.ts` | `drawBeatTrack` (replaces the rhythm ring; step 4: thin lane guides and cached marker sprites, `createBeatTrackCache`), Batok player centred, `drawJuaraLabel` on the finish gate. |
| `components/games/egrang/use-egrang-sound.ts` | `atHeard`, `outputClock`; `at` returns the scheduled time. |
| `components/games/egrang/CalibrationSheet.tsx` (new) | The calibration dialog. |
| `components/games/egrang/StartScreen.tsx`, `EgrangGame.tsx` | "Kalibrasi ketukan" button (Batok) with the stored offset; the dialog. |
| `tests/jelajah/camera-collision.test.ts` → `camera-volumes.test.ts` | Collision tests removed; the camera is the orbit pose everywhere (only the height clamp), terrain clamp, inside detection, the chest rule kept. |
| `tests/jelajah/see-through.test.ts` (new) | The fade rule, GLSL constants and injection, the uniform update. |
| `tests/jelajah/surroundings.test.ts`, `rumah-adat-gates.test.ts` | Import path; no camera-area walls. |
| `tests/games/egrang-timing.test.ts` (new), `egrang-juara.test.ts` (new) | Timestamp judging, slip recovery, heard-time scheduling, calibration, indicator states, timing log; JUARA text, colours, contrast, drawing order, no FINIS anywhere. |
| `tests/games/egrang-input.test.ts` | Queue with moments, duplicates, 60 / 15 / uneven fps, a 300 ms stall, a two-finger tap. |
| `tests/games/egrang-engine.test.ts`, `egrang-texts.test.ts`, `egrang-components.test.tsx` | The beat-aligned penalty, "satu ketukan", the count-in cues, new event fields. |
| `CLAUDE.md` | "Village camera (Phase 34)" contract updated (collision removed, see-through rule); Egrang section and "Egrang Batok timing (Phase 36)"; shared sections. |

Backend: `CLAUDE.md` (shared sections identical to the frontend), `docs/phase-reports/phase-36.md`.

## 4. Decisions

- **Dithered see-through, not alpha.** The village is one merged opaque mesh plus instanced models; alpha would need a
  transparent pass with sorting inside one mesh. A 4x4 Bayer `discard` keeps the opaque pass, the depth buffer and the
  player's silhouette pass as they are, costs no draw call and cannot pop (the fade is continuous in space).
- **Which fragments fade.** In front of the player AND inside a soft ellipse (2.4 m wide, 1.3x tall at the player's
  depth) AND only when the line of sight through the fragment still passes above the ground at the player. That last
  test keeps the ground, paths and floors in front of the player solid without any per-mesh flags, so it works on the
  merged meshes. Anything within 0.6 to 1.5 m of the camera fades as well (no cut faces next to a wall).
- **Inside a building**: the Phase 34 volumes (kept, renamed `camera-volumes.ts`) tell when the camera is inside a
  house, stand, pavilion, gate or the boat; the ellipse then covers the whole view and everything standing more than
  0.3 m above the ground fades too (raised floors and posts of the house the camera is in), over 0.18 s (instant with
  reduced motion).
- **Height clamp** follows the terrain the Phase 34 solids already describe (rice terraces, mountain cones) + 0.5 m.
  In practice the orbit never goes below 2 m (pitch ≥ 12° above the chest), so only terrain can trigger it.
- **Camera area walls removed** with the collision (they were part of it). Zoomed out (up to 45 m) the camera can now be
  outside the boundary planting; the planting between the camera and the player is see-through like everything else.
- **Batok: no fixed lateness bias added.** With the beat heard and shown on the judging clock, a player who taps on what
  they hear is judged at +3.7 / +8.5 ms (section 8). What the page cannot see (touchscreen latency, under-reported
  Bluetooth latency) differs per device, so instead of guessing a constant the optional calibration measures it.
- **Duplicate window 80 ms for any foot.** Two inputs that close are one physical action (two fingers, a touch and a key);
  no real step is that fast (Batok beats 420 ms, Bambu half swing 500 ms). It applies to Bambu too (shared input).
- **Slip = one skipped beat** (`penaltyBeats` 1): recovery is predictable and shown on the track ("Mulai lagi"); it is
  also shorter on average than 0.8 s (0.5 to 0.86 s). Inputs during it get the "Tunggu…" feedback instead of
  disappearing silently.
- **Windows**: step ±130 ms and perfect ±45 ms unchanged; obstacle ±75 → ±100 ms (step 0 showed it failing first).
  The AI calibration stayed inside the targets without retuning `LEVEL_SCALE`.
- **Count-in on the beat grid** instead of three per-second taks (Batok only): 7 beats during the 3 s countdown, beat 0
  = the start signal. Bambu keeps its countdown.
- **Beat track layout**: two vertical lanes directly above the pads (measured from the pads, so every layout matches),
  the Batok player moved to the middle of the screen so the lanes never cross the figure. "Either foot" markers show in
  both lanes as outlines. The pad for the next foot is marked by a thick border AND the word "Berikutnya".
- **No "Lepas!" flash for Batok slips** any more: the reason chip ("Terlalu lambat" …), the dimmed lanes, the "Mulai
  lagi" marker and the message line say it; two big texts at once were too crowded on a phone.
- **"JUARA!" only for the winner**: the banner on the finish gate always reads "JUARA"; the big flash when the player
  crosses the line appears only when the player crossed first (shouting "JUARA" at the loser would be wrong). It sits on
  an 85 % dark-brown pill as well as having the outline. "garis finis" in sentences (the finish line) is unchanged.
- **See-through only while needed** (step 4, after the A/B): a shader with `discard` loses the GPU's early depth test
  for everything drawn with it, which cost +9 to +20 % frame time with nothing fading. The code sits behind a define;
  each frame three camera → player segments (feet 0.3, chest 1.1, head 1.9 m) are tested on the CPU against the
  volumes plus tree canopies and the boundary planting, grown 0.5 m, so the fade is already in place when an occluder
  arrives. Both programs are compiled during the first frames, so the switch never stalls. Canopies and boundary
  shrubs are approximated as cylinders (a canopy radius of 0.32 of the tree height).
- **Cheaper Batok indicator** (step 4, after the A/B): no filled lanes (thin guides), every marker look a cached sprite,
  the feedback one always-mounted element written from the frame loop (no React render and no new compositor layer
  per step), the next pad changes colour and the badge's opacity only (no layout).
- **Bambu judged at the event's moment too** (sway phase extrapolated inside the fixed step): same rule for both
  variants; the headless runners and the AI are unchanged, so the calibration numbers are identical.

## 5. Deviations

- The step 0 investigation ran in headless Chrome (desktop and phone emulation with touch), not on a real phone: device
  touch latency and real Android audio latency cannot be measured here. They were modelled as an extra lateness of
  40 / 80 / 120 ms on top of the heard beat (section 8); the real-phone check is in the manual checklist.
- Recordings are `.webm` only: there is no ffmpeg under `D:/tools/ffmpeg`.
- The village A/B ran 3 interleaved rounds per province, viewport and tier; the first attempt reloaded the page under
  4x throttling for the walking sample and was stopped after 4 samples (about 4 minutes per sample); the final script
  teleports back to the spawn instead.
- The commit message of step 3 quotes the outline-on-red contrast as 3.1:1; the measured value is 3.40:1 (section 8).
- Step 4 was larger than planned: the A/B found the two performance problems above and the fixes are in step 4
  (`37858f3`, `03d471d`), followed by a second full village A/B and a second Egrang A/B.
- The /main/egrang A/B hides the `?debug=1` overlays on both builds (the A/B needs `?debug=1` for the autoplay hook;
  production shows no overlay, and the branch's Batok timing panel alone cost about 2 fps).
- The village A/B reports one orbit view ("through a house": the player in front of the house nearest the spawn, the
  camera behind it, pitch 25°) besides the first view, as asked; it is not like-for-like (section 8).
- The session was interrupted once (usage limit) after the screenshots of the portrait layout; the servers were
  restarted from the commits and the remaining screenshots, recordings and checks were run on the final build.

## 6. Verification

Frontend (`nusantara-play-fe`, final commit `2adf0cd`; every cache on D:):

| command | result |
|---|---|
| `pnpm test` | exit 0; **123 files, 1669 tests passed**, 0 failed, 0 skipped |
| `npx tsc --noEmit -p .` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = the Phase 35 baseline**; no file touched by this phase has a problem |
| `pnpm check:jelajah` | exit 0, `check:jelajah OK` (5 scenes × 195.6 KB; player texture 512x512) |
| `pnpm build` (default Supabase mode, local placeholders) | exit 0 |
| `pnpm build` with `NEXT_PUBLIC_AUTH_MODE=local`, `BACKEND_ORIGIN=http://localhost:3002` | exit 0; 0 client chunks contain "supabase" |
| axe 4.10 (WCAG 2.0/2.1 A + AA) on the final build | **41 pages, 0 violations**: the 5 villages (full light + dark, lite, 2d) and /main/egrang (start, calibration dialog, countdown, walking, end screen at 390x844 and 1440x900, light and dark; the Batok tutorial) |
| `vitest run tests/games/egrang-ai.test.ts` (calibration, 300 races per level) | Bambu 78.0 / 47.3 / 28.3 % (identical to Phase 23), Batok 77.0 / 47.7 / 29.7 % (targets 75 / 50 / 30 ± 10) |

Backend: only `CLAUDE.md` and this report changed (no code; tests not affected). The shared sections ("Current
direction" onwards) of both CLAUDE.md files are byte-identical (checked with a script).

Local services: PostgreSQL (Docker on D:), the backend on :3002 against the dev database, the Phase 19 fake Supabase
on :54329; requests to the production API are aborted by the harness. **Production was never contacted.**

Disk: C: 11 GB free at the start, 9.0 GB at the lowest (the Claude app's own `AppData\Local\Claude-Data` grew 1.6 GB
and the owner's Chrome 170 MB: nothing this phase wrote), 11 GB at the end; D: 336 GB free throughout.

Screenshots and recordings (`D:/dev-cache/screens/phase-36/`, 93 files):
- villages, each province × full / lite × 390x844 / 1440x900: `<slug>-first-…` (first view), `<slug>-through-house-…`
  (the camera behind a house, the see-through circle), `<slug>-inside-…` (the camera inside the house);
- Egrang Batok: `egrang-batok-{countdown,walking,slip}-{portrait-390x844,landscape-844x390,desktop-1440x900}-{light,dark}`,
  portrait also `-reduced` (reduced motion), `egrang-batok-juara-…` (the JUARA banner, every layout and theme);
- `egrang-batok-race-on-beat-debug-390x844.webm` (a whole Batok race, sound on, every beat tapped when heard, the
  `?debug=1` timing panel: 77 steps, 0 slips, judged 4.7 ± 5.9 ms), `village-aceh-orbit-behind-houses-390x844.webm`,
  `village-sulawesi-selatan-orbit-behind-houses-390x844.webm`. No `.mp4`: there is no ffmpeg under `D:/tools/ffmpeg`
  (Playwright's own recorder component lives in `D:/dev-cache/ms-playwright`).

## 7. Manual checks

For the boss (production-like build or the Vercel preview of this branch):

**Village camera**
1. Open any village (`/jelajah/aceh`, full tier). Walk behind a house (W/A/S/D or the joystick) so that the house is
   between the camera and the player. Expected: the camera does not move by itself; the roof and walls in front of the
   player become see-through in a soft circle around the player; the player and the ground around them stay visible.
2. Turn the camera with a drag (or Q/E) all the way round while standing next to a house, then zoom in with the wheel
   or a pinch. Expected: the camera only turns and zooms as you ask; it never jumps closer, never rises over a roof.
3. Zoom fully in with the house right behind the player. Expected: when the camera is inside the house, the house is
   cleared; no flickering faces.
4. Repeat 1 on the "Ringan" (lite) tier (Tampilan → Ringan). Same result.
5. With "reduce motion" switched on in the phone/OS settings: the see-through still works; nothing animates.

**Egrang Batok** (on a phone, sound on)
1. `/main/egrang?varian=batok` → "Mulai main". During the countdown you hear the kendang already on the beat and see
   small dots coming down the two lanes above the "Kiri" / "Kanan" buttons.
2. Tap the side written on the marker ("← Kiri" or "Kanan →") when the marker touches the white line, on the drum
   beat. Expected: almost every step shows "✓ Tepat!"; the button for the next foot shows "Berikutnya".
3. Tap a little too early / too late / the same side twice on purpose. Expected: "« Terlalu cepat", "» Terlalu lambat",
   "✕ Kaki salah"; the lanes dim, one beat shows "—", the next one says "Mulai lagi"; tapping on "Mulai lagi" continues.
4. If on-beat taps are still judged late or early on that phone: start screen → "Kalibrasi ketukan" → "Mulai", listen
   to 4 beats, tap along with the next 8 → "Simpan". Play again.
5. Optional: add `&debug=1` to the address; the panel shows every tap's error in ms ("judged"), how late the beat was
   heard ("audio") and shown ("visual"), and the fps line at the top left. Please note the fps on the phone during a
   race (open question 1).
6. Cross the finish line first: the banner says "JUARA" in gold with a dark outline, and "JUARA!" appears.
7. Turn the phone to landscape: the lanes and buttons still match, all text readable.

## 8. Findings

### 8.1 Egrang Batok: root causes (step 0, before any change)

Timing log (`?debug=1`), local production build, headless Chrome with sound on, an in-page player that taps exactly at
a chosen moment (touch pointerdown), and real CDP touches for the duplicate check. Raw data:
`D:/dev-cache/tmp/phase-36/perf/egrang-investigation-before.json` / `-after.json`.

| run | steps / 40 | slips | judged error mean ± sd | beat heard after the judging clock | beat shown after it | outputLatency / baseLatency |
|---|---|---|---|---|---|---|
| desktop, tap on the judged beat | 40 | 0 | +9.4 ± 13.2 ms | +31.2 ms | +157 ms | 40 / 10 ms |
| desktop, tap on the HEARD beat | 40 | 0 | +30.6 ± 14.2 ms | +27.5 ms | +159 ms | 48 / 10 ms |
| desktop, heard + 120 ms | 5 | 18 (+17 ignored) | +141.7 ms | | | |
| phone 390x844 (touch), tap on the HEARD beat | 40 | 0 | +37.3 ± 10.7 ms | +28.0 ms | +131 ms | 48 / 10 ms |
| phone, heard + 80 ms | 38 | 1 | +114.7 ms | | | |
| phone, heard + 120 ms | 0 | 20 (+20 ignored) | +156.7 ms | | | |

1. **The beat was heard late**: `outputLead` compensated outputLatency minus one frame and at most 80 ms, scheduled as
   "delay from `currentTime`" at an unspecified moment after the frame → heard 27 to 35 ms after the judging clock here;
   phones and Bluetooth report more (everything above 80 ms was not compensated at all).
2. **The beat was shown late**: the ring was drawn at the interpolated render time, a frame or more behind.
3. **Device latency the page cannot see** (touchscreen, under-reported Bluetooth) adds to that. With a typical player's
   spread (±55 ms, the documented `TYPICAL_HUMAN`) the chance that a step counts: 97.9 % at 0 ms extra lateness, 85.4 % at
   60 ms, 62.8 % at 100 ms; on an obstacle (±75 ms) 75 % at 30 ms and 36 % at 80 ms (`perf/window-odds.txt`).
4. **"Stuck"** = 3 in a chain: every on-beat step judged late → slip → the next two taps ignored (0.8 s) → slip again
   (heard + 120 ms: 0 to 5 of 40 steps counted).
5. **Frame drops moved the beat grid**: a 300 ms main-thread stall made the page drop the simulation time beyond 100 ms
   (`MAX_LAG_SECONDS`): heard beat gaps 567 to 623 ms instead of 420, 2 to 3 'late' slips per 30 beats, spread ±39 to ±42 ms.
6. **Judged at the end of the 1/120 s step**: +2.9 to +4.4 ms (small, systematic).
7. **Slip recovery** depended on the slip's timing (0.8 s from the tap: one or two beats lost) and swallowed taps
   silently (no feedback): first accepted step 1062 ms after the slipped tap.
8. **First beats**: countdown taks every 1.0 s, the first beat 0.42 s after "Mulai!": no beat to lock on to.
9. **Duplicates: none from one touch** (12 CDP taps → 12 pointerdowns, 12 touchstarts, 12 compat mousedowns, 12 clicks
   → 12 inputs; only pointerdown steps). A two-finger tap (both sides at once) gave two inputs → the second slipped.
10. **The obstacle window (±75 ms)** was the first to fail with any lateness.

### 8.2 Egrang Batok: after the fixes

| | before | after |
|---|---|---|
| beat heard vs the judging clock | +27 to +35 ms | **0 ms** |
| tap on the heard beat, judged (phone / desktop) | +37.3 / +30.6 ms | **+3.7 / +8.5 ms** (sd 4.0 / 10.3) |
| heard + 80 ms (phone) | 38 steps, 1 slip, +114.7 ms | 40 steps, 0 slips, +84.6 ms |
| heard + 120 ms (phone / desktop) | 0 / 5 steps counted | 32 / 26 steps counted (the calibration removes the rest) |
| judged vs the event's own moment | +2.9 to +4.4 ms | **0** |
| 300 ms stalls, CPU 1x | 3 slips, ±38.8 ms | **0 slips, ±3.2 ms**, one beat not heard during the stall |
| slip recovery | 2 taps lost, back after 1062 ms | **exactly 1 beat**, back after 648 ms, taps in between answered "Tunggu…" |
| two fingers at once | 2 inputs → slip | **1 input** (`duplicate`) |
| whole race tapped on the heard beat (recording) | | **77 steps, 0 slips, 4.7 ± 5.9 ms** |
| beat shown vs judging clock | +100 to +159 ms | +38 to +69 ms here = up to one frame of this software renderer (40 to 70 ms per frame); at most one frame (≤ 17 ms) at 60 fps |

Windows: step ±130 ms (unchanged), perfect ±45 ms (unchanged), **obstacle ±100 ms** (was ±75). AI calibration after the
changes (300 seeded races per level): Batok 77.0 / 47.7 / 29.7 % (was 76.7 / 48.0 / 29.7), 3.7 slips per race (was
about 4), median race 43 s; Bambu 78.0 / 47.3 / 28.3 % (identical: the headless path did not change). No `LEVEL_SCALE`
change was needed.

### 8.3 JUARA contrast

| pair | contrast |
|---|---|
| gold #D3AF37 on the outline #2A1A0E (the letters' edge) | **7.95:1** |
| outline on the banner's red #D4302A / white | 3.40:1 / 16.77:1 |
| gold on an 85 % #2A1A0E pill over white / over the light sky | 5.02:1 / 5.65:1 (the "JUARA!" flash) |
| gold alone on white / on red (why the outline is needed) | 2.11:1 / 2.34:1 |

### 8.4 Village A/B (camera and see-through, final build)

Production builds, `main` (:3102, worktree at e23ba29) and the branch (:3101) interleaved in ONE session, headless
Chrome + SwiftShader, CPU 4x, 3 rounds per row. Per sample: load, settle, 4 s standing in the first view + 4 s walking
(W held), and the "through a house" view 3 s (the player in front of the house nearest the spawn, the camera behind it,
pitch 25°). Frame time = 1000 / fps. Data: `D:/dev-cache/tmp/phase-36/perf/village-ab.json`.

| province | viewport | tier | first view fps main → branch | frame time | through-house fps main → branch | frame time | draw calls (first / house) main → branch | triangles k (first / house) main → branch |
|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr2 | full | 10.2 → 10.0 | +1.3 % | 4.8 → 7.3 | -33.8 % | 43/37 → 43/45 | 27.3/27.7 → 27.3/28.3 |
| sumatera-selatan | phone 390x844 dpr2 | lite | 16.2 → 16.0 | +1.7 % | 8.4 → 12.5 | -32.9 % | 35/27 → 35/35 | 15.4/15.5 → 15.4/16.1 |
| sumatera-selatan | desktop 1440x900 | full | 7.8 → 7.8 | +0.0 % | 6.1 → 6.1 | +0.0 % | 46/36 → 46/58 | 27.6/26.9 → 27.6/30.1 |
| sumatera-selatan | desktop 1440x900 | lite | 9.5 → 9.5 | +0.4 % | 7.1 → 8.1 | -12.4 % | 38/25 → 38/45 | 15.7/14.7 → 15.7/17.2 |
| aceh | phone 390x844 dpr2 | full | 10.6 → 10.4 | +1.6 % | 5.7 → 7.2 | -20.5 % | 34/25 → 34/37 | 24.1/23.9 → 24.1/25.3 |
| aceh | phone 390x844 dpr2 | lite | 16.8 → 16.5 | +2.0 % | 10.2 → 12.6 | -19.3 % | 28/18 → 28/29 | 12.8/12.4 → 12.8/13.8 |
| aceh | desktop 1440x900 | full | 8.0 → 7.8 | +2.6 % | 7.3 → 6.0 | +21.1 % | 35/25 → 35/44 | 24.2/23.9 → 24.2/26.2 |
| aceh | desktop 1440x900 | lite | 10.2 → 10.0 | +2.3 % | 8.5 → 7.8 | +8.5 % | 29/18 → 29/34 | 12.8/12.4 → 12.8/14.2 |
| kepulauan-riau | phone 390x844 dpr2 | full | 10.3 → 10.2 | +1.6 % | 9.1 → 7.9 | +16.1 % | 32/35 → 32/43 | 28.1/28.4 → 28.1/30.2 |
| kepulauan-riau | phone 390x844 dpr2 | lite | 16.5 → 16.0 | +3.1 % | 15.2 → 13.6 | +11.8 % | 24/26 → 24/33 | 15.2/15.4 → 15.2/16.7 |
| kepulauan-riau | desktop 1440x900 | full | 7.9 → 7.8 | +0.9 % | 8.8 → 5.8 | +52.6 % | 35/31 → 35/49 | 28.3/28.1 → 28.3/31.7 |
| kepulauan-riau | desktop 1440x900 | lite | 10.0 → 9.8 | +2.0 % | 10.6 → 7.6 | +38.9 % | 27/23 → 27/37 | 15.4/15.2 → 15.4/17.2 |
| jawa-tengah | phone 390x844 dpr2 | full | 9.3 → 8.9 | +4.5 % | 9.3 → 7.2 | +29.0 % | 29/22 → 29/34 | 24.3/24 → 24.3/25.5 |
| jawa-tengah | phone 390x844 dpr2 | lite | 14.8 → 14.3 | +3.7 % | 14.8 → 12.4 | +19.1 % | 22/15 → 22/24 | 15.9/15.6 → 15.9/17 |
| jawa-tengah | desktop 1440x900 | full | 7.5 → 7.3 | +2.7 % | 9.2 → 5.8 | +59.5 % | 30/23 → 30/41 | 24.4/24 → 24.4/27.4 |
| jawa-tengah | desktop 1440x900 | lite | 9.2 → 9.0 | +2.6 % | 10.8 → 7.2 | +50.0 % | 24/16 → 24/29 | 16/15.6 → 16/17.9 |
| sulawesi-selatan | phone 390x844 dpr2 | full | 11.5 → 11.2 | +3.0 % | 10.0 → 8.4 | +18.2 % | 30/33 → 30/38 | 14.7/15 → 14.7/17.3 |
| sulawesi-selatan | phone 390x844 dpr2 | lite | 17.2 → 17.1 | +1.0 % | 15.7 → 13.8 | +13.3 % | 24/26 → 24/27 | 9.2/9.4 → 9.2/10.4 |
| sulawesi-selatan | desktop 1440x900 | full | 8.4 → 8.5 | -1.2 % | 8.9 → 6.7 | +33.3 % | 33/28 → 33/45 | 15/14.2 → 15/18.2 |
| sulawesi-selatan | desktop 1440x900 | lite | 10.2 → 10.2 | +0.3 % | 10.6 → 8.3 | +28.2 % | 27/23 → 27/35 | 9.5/9.2 → 9.5/11.1 |

- **First view: −1.2 % to +4.5 % frame time (mean +1.7 % full, +1.9 % lite)**; draw calls and triangles identical to
  `main`. The first A/B with the see-through always compiled in measured +8.8 % to +20.5 %
  (`perf/village-ab-always-on-table.md`); the gating fixed it.
- **Through a house: not like-for-like.** On `main` the collision pulls the camera into the roof, so little of the
  village is on screen (25 to 37 draw calls); on the branch the camera stays where the user put it and shows the whole
  village behind the house (29 to 58 draw calls, at most 31.7k triangles; budgets 100 / 100k) with the see-through
  active: −34 % to +60 % frame time, the most on desktop software rendering (every pixel of a `discard` shader is
  rasterised on the CPU here). Real GPUs not measured yet (`?debug=1`).

### 8.5 /main/egrang A/B (final build)

Same session rules, mid-race fps with the computer playing the player's side (`autoplay('sedang')`), CPU 4x, 3 rounds,
the `?debug=1` overlays hidden on both builds (production has none). Data: `perf/egrang-ab.json`.

| variant | viewport | fps `main` → branch | frame time |
|---|---|---|---|
| Batok | portrait 390x844 dpr 2 | 20.3 → 15.6 | +30.2 % |
| Batok | landscape 844x390 dpr 2 | 15.6 → 14.1 | +10.4 % |
| Batok | desktop 1440x900 | 9.9 → 9.3 | +7.2 % |
| Bambu | portrait / landscape / desktop | 17.5 / 17.3 / 10.3 → 18.0 / 17.4 / 10.5 | −2.8 / −0.4 / −1.6 % |

JS /main/egrang +6.7 KB gzip (286.2 → 292.9 KB portrait). Before the step 4 drawing fixes Batok portrait was 18.3 →
13.2. The main thread is LESS busy on the branch than on `main` (task time 1464 vs 1577 ms per 5 s): the remaining cost
is raster in this software renderer. Interleaved isolation (hiding parts with CSS / stubbing canvas calls): the feedback
chip, the pads and the beat track together about 2 to 3 fps, about 2 fps not attributed; the debug timing panel alone
about 2 fps (debug only). Bambu, which shares the input and timing changes, is unchanged.

### 8.6 Search for FINIS labels

`grep -rni finis` over `app/`, `components/`, `lib/`, `tests/`: the only label was the canvas banner `'FINIS'` and the
flash `UI.finish` 'Finis!' (Egrang). Congklak, gasing and /main have none. "garis finis" (the finish line) remains in
three sentences (rules, the aria message, the archive text). The Jelajah practice tracks' finish banner (Jawa Tengah,
Sulawesi Selatan) is geometry without text. `tests/games/egrang-juara.test.ts` fails on any FINIS / Finis! label in
`components/games`, `lib/games`, `app/main`.

## 9. Out-of-scope observations

- The local `main` branch of the frontend is behind `origin/main` (8702be2 vs e23ba29); harmless, both phase branches
  start from `origin/main`.
- The frontend working tree has an uncommitted change that is not from this phase: the deleted
  `docs/design/karakter/rekomendasi-konsep-art-style-karakter.pdf` and an untracked `docs/design/karakter/Karakter/`
  folder (probably the art-style material for village revision part 3). Left untouched and not committed.
- The Egrang toolbar title "Egrang · Batok (irama)" is truncated on 390 px phones ("Batok (ira…"), as on `main`.
- C: is shared with the Claude app's data folder (`AppData\Local\Claude-Data`), which grew 1.6 GB during the phase.

## 10. Open questions

1. **Batok frame rate on a real phone.** In headless software rendering Batok portrait runs at 15.6 fps vs 20.3 on
   `main` (section 8.5). Real phones rasterise on the GPU, where the new pads, chip and sprites should be cheap, but it
   is not measured. Please open `/main/egrang?varian=batok&debug=1` on the target Android phone and on the iPhone 11 and
   note the fps; if it is clearly below `main`, the next step is to draw the pads' highlight into the canvas.
2. **Default lateness compensation.** With the beat heard on the judging clock, no fixed lateness is added; a phone's
   own touch latency is left to the optional "Kalibrasi ketukan". If on-beat taps on the boss's phone still read
   "Terlalu lambat", should a default of about +30 to +40 ms be added for touch input (keyboard unchanged)?
3. **See-through look.** The circle is 2.4 m wide at the player, fully clear inside 55 % and dithered to the rim. Is
   that the look the boss wants, or should the walls stay faintly visible (about 15 %) instead of fully clear?
4. **"JUARA!" flash for the winner only.** The banner always reads JUARA; the big flash appears only when the player
   crosses first (the loser gets the message line only). Confirm, or should the loser see something else?

## 11. Ready for next phase?

Yes. Nothing blocks the next phase (village revision part 3: the new player character, which must respect the
updated camera contract: `CAMERA_TARGET_HEIGHT` and, for a much taller figure, `SEE_THROUGH.radius`).
