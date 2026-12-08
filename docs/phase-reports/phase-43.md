# Phase 43: Playtest fixes from the boss (Lagu Daerah on phones, back buttons in every game, Engklek onboarding, Dapur Rasa Sulit)

## 1. Summary

All four parts of the boss's playtest are fixed on `phase-43-playtest-fixes` in the frontend (nothing pushed):

- **Lagu Daerah on phones (A1 to A3).** The causes were reproduced in phone emulation and fixed. On a phone the first
  song was silent because the sounds were never requested. After a wait on the select screen, "Lagu selesai!" came at
  once (a clock rebase jumped the song forward by the time the page had been open), and it repeated on every restart. A
  stale output timestamp froze the song after the background. Now the song clock starts only once the phone's audio
  really plays ("Ketuk untuk mulai suara"), pauses if it stops ("Suara terhenti — ketuk untuk lanjut"), never jumps and
  never ends without real progress. Phones get a 12-voice cap and a one-time calibration suggestion, and `?debug=1` has
  a diagnostics panel with "Salin info".
- **Melody (A4).** The content team's submission `docs/lagu-daerah/submissions/cublak-cublak-suweng.txt` is imported
  unchanged with the Phase 42 parser; charts and stars were regenerated. **Correction:** Step 0 recorded the file as
  missing, which was true at that check (10:05). The file appeared at 10:12 and was only noticed during the final
  checks, so the import was done at the end. "Dicek oleh" is empty, so the "melodi perlu dicek" mark stays.
- **Back control in every game (B).** All seven games have one shared back link. During a round it pauses and asks
  first (Lanjut / Main ulang / Keluar), and the browser or Android back gesture opens the same sheet.
- **Engklek (C).** A guided first turn, a hint line and a glowing button, Meleset 5 / 4 / 3, and an easier Mudah and
  Sedang.
- **Dapur Rasa (D).**
  - Sulit now has two plates, three stoves and faster arrivals, plus a heart back after five correct dishes in a row
    (an addition to meet the lives target: owner to confirm).
  - Every round that runs out of time ends with "Waktu habis!", a kentongan and the gong.

**The phase is complete, with these open points:**
- The long-task target for Lagu Daerah was not met in emulation.
- Engklek Mudah is easier than the ~75 % target (94 %).
- Lagu Daerah Sulit's accuracy is 0.6 points above its old band with the new melody.
- Real phones have not been tested (manual checks in section 7).

## 2. Git

| Repo | Branch | Base | Commits (oldest first) |
|---|---|---|---|
| nusantara-play-fe | `phase-43-playtest-fixes` | `main` `93c791a` | `47e5d29` step 1 Lagu Daerah phone audio · `805b1ef` step 2 back link · `a5e4721` step 3 Engklek · `0a02bc5` step 4 Dapur Rasa · `85de69d` A4 melody import · `5ed3257` CLAUDE.md |
| nusantara-play-be | `phase-43-playtest-fixes` | `main` `e2c7541` | `6348c26` step 0 plan and reproduction · the final commit (this report, CLAUDE.md) |

`git diff --stat main..HEAD`:
- Frontend: 66 files changed, 4,161 insertions(+), 813 deletions(−).
- Backend: CLAUDE.md (+34 lines in the shared sections) and this report.

Nothing was pushed. Before branching, both repos had `main` = `origin/main` (0 / 0 after `git fetch`), and no `phase-*`
branch was missing from `origin/main`.

## 3. Changes

**Frontend, step 1 (Lagu Daerah on phones):**
- `lib/games/lagu-daerah/audio-clock.ts` (new): the audio timeline guard.
  - The context is `ready()` only when it is running and its time advanced over 100 ms.
  - The output timestamp is used only when it agrees with currentTime and is fresh; otherwise currentTime minus the
    latency.
- `lib/games/lagu-daerah/conductor.ts` (new): owns the song clock.
  - Phases `waiting` / `running` / `stalled` / `over`.
  - Every reading and rebase uses the clock's own source; jumps are absorbed; the end needs real progress.
- `lib/games/lagu-daerah/diagnostics.ts` (new), `components/games/lagu-daerah/Diagnostics.tsx` (new): the `?debug=1`
  panel and the "Salin info" text.
- `components/games/lagu-daerah/LaguPlay.tsx`:
  - the conductor and the two prompts;
  - pointerdown only, `touch-action: none`;
  - low-tier sound layers;
  - a spark pool, memoised poses, idle sprite prewarm;
  - the diagnostics.
- `components/games/lagu-daerah/use-lagu-sound.ts`:
  - `prepare()` always requests the song's sounds (the silent first song);
  - wake inside the first tap;
  - resume on visibilitychange / pageshow / "interrupted";
  - `sample()` for the conductor.
- `lib/audio/engine.ts`: `MAX_VOICES_TOUCH` 12; every node of a finished voice disconnected (panner, reverb send, bend).
- `lib/audio/context.ts`: the voice cap per device; a closed context is replaced; resume from iOS "interrupted".
- `lib/audio/session.ts`: `wake()`.
- `lib/games/lagu-daerah/settings.ts`, `texts.ts`, `sound.ts`, `SongSelect.tsx`, `LaguDaerahGame.tsx`,
  `CalibrationSheet.tsx`: the one-time calibration suggestion on touch devices, the prompt and panel texts, the lite
  sound plan.
- `lib/character/flat/render-canvas.ts`, `components/games/lagu-daerah/figures.ts`, `render.ts`: `bakeFirst` in the
  figure cache (fewer long tasks on the first frames).
- Tests: `tests/games/lagu-daerah-audio-clock.test.ts` and `lagu-daerah-phone.test.ts` (new; a fake AudioContext:
  suspended, stalled, zero / missing timestamps, interrupted, closed, the 75 s restart), `lagu-daerah-ui.test.tsx`,
  `tests/character/flat-core.test.ts`.

**Frontend, A4 (melody):**
- `docs/lagu-daerah/submissions/cublak-cublak-suweng.txt`: the content team's submission, committed as the melody's
  source.
- `lib/games/lagu-daerah/songs/cublak-cublak-suweng.ts`:
  - melody, lyrics, `melodySource` and variants from the file;
  - the other metadata kept;
  - the "perlu dicek" mark kept.
- `lib/games/lagu-daerah/rules.ts`: Sedang stars 60 / 83 / 92, Sulit 58 / 74 / 85 (they keep the Phase 42 star shares).
- `docs/lagu-daerah/FORMAT.md`: a note that its example only shows the shape; the game's melody is the submission.
- Tests: `lagu-daerah-songs.test.ts` now parses the submission and requires the song to equal it (plus the bar error
  with the file's line numbers); `lagu-daerah-engine.test.ts` has the new chart counts and holds, and the Sulit band
  72–82 %; `lagu-daerah-ui.test.tsx` checks the new source line.

**Frontend, step 2 (back control):**
- `lib/games/game-back.ts` (new): targets (`resolveGameBack`), texts, and the pure history-guard decision table
  (`guardAction`).
- `components/games/shared/GameBackLink.tsx` (new):
  - a link outside a round, a button during one;
  - `PauseSheet` (a native `<dialog>`);
  - one history guard entry while a round runs.
- The seven game pages (`CongklakGame`, `GasingGame`, `EgrangGame`, `DapurRasaGame`, `GalasinGame`, `EngklekGame`,
  `LaguDaerahGame`): the back link on the start / end screens and in the play toolbar; `onOver` from the play
  components.
- `DapurRasaPlay`, `GalasinPlay`, `EngklekPlay`, `LaguPlay`, `GasingArena`, `EgrangRace`: report the end of a round;
  resize observers ignore a collapsed wrapper (< 64 px; Dapur Rasa threw a negative-radius error while the page left).
- Tests: `tests/games/game-back.test.tsx` (new), `gasing-integration.test.tsx`.

**Frontend, step 3 (Engklek):**
- `lib/games/engklek/engine.ts`, `types.ts`: practice (a guided turn; a practice Meleset is not counted, the box is
  retried); `autoAmbil` on Mudah; the Meleset limit per difficulty.
- `lib/games/engklek/rules.ts`: Meleset 5 / 4 / 3; balance window +20 % / +10 %; aim guide; hint delays; Sedang
  tightening.
- `lib/games/engklek/settings.ts`: `games.engklek.guidedSeen.v1`.
- `lib/games/engklek/texts.ts`: the coach, hints and rules sheet per difficulty.
- `components/games/engklek/EngklekPlay.tsx`: the `Coach` (animated hand, "Tekan tombol yang menyala", "Lewati
  panduan"), the hint line, the glowing button.
- `components/games/engklek/EngklekGame.tsx`, `InfoSheets.tsx`: guided-turn state, "Main dengan panduan".
- Tests: `engklek-engine.test.ts`, `engklek-ui.test.ts`.

**Frontend, step 4 (Dapur Rasa):**
- `lib/games/dapur-rasa/types.ts`, `engine.ts`: plates (`plates`, `active`, the `plate` input, `serve` / `trash` per
  plate), `lifeBack`, `stationMethods`.
- `lib/games/dapur-rasa/rules.ts`: Sulit — 2 plates, 3 stoves, `lifeBack` 5, arrivals 5.5 → 3.8 s, stars 8,000 /
  12,000.
- `lib/games/dapur-rasa/texts.ts`: `extraStation` per menu; plate, time-up and lifeBack texts.
- `lib/games/dapur-rasa/sim-player.ts`: the two-plate player.
- `lib/games/dapur-rasa/layout.ts`: two plates and three stoves (≥ 44 px), `stationKey`.
- `lib/games/dapur-rasa/sound.ts`: kentongan + gong (`timeUpSounds`), `endPhrase(stars, gong)`.
- `components/games/dapur-rasa/DapurRasaPlay.tsx`: plate buttons and chips, keys Q / Tab / 0, the "Waktu habis!"
  banner, the 1.2 s delay.
- `components/games/dapur-rasa/render.ts`, `warung-art.ts`: plates, the gold mat, three stove labels.
- `components/games/dapur-rasa/use-dapur-sound.ts`, `DapurRasaGame.tsx`: time-up sounds; stoves per round.
- Tests: `dapur-rasa-engine.test.ts` (Phase 43 block, the tuning test per plate count), `dapur-rasa-art.test.ts`,
  `dapur-rasa-sound.test.ts`, `dapur-rasa-texts.test.ts`.

**Both repos:** CLAUDE.md.
- New frontend sections:
  - "Back link and pause sheet in every game (Phase 43)"
  - "Engklek onboarding and retune (Phase 43)"
  - "Dapur Rasa Sulit and the time-up moment (Phase 43)"
  - "Lagu Daerah on phones (Phase 43)"
- The Phase 42 Lagu Daerah facts were updated (song length, charts, stars, tuning).
- Shared sections, identical in both repos (md5 `d68554c3…`): the Current direction item, item 11's two new keys,
  the lint baseline lines and five decisions-log entries.

## 4. Decisions

- **Lagu Daerah: wait for real audio rather than guess.** On a phone the song clock waits for a context that is
  running AND advancing, and asks for a tap after 350 ms. A clock that ran ahead of silent audio was the root of every
  report, and no fixed delay fits every phone.
- **Lagu Daerah: no new song clock source.** The audio clock stays authoritative. The fix is in how it is read
  (timestamp guard, same-source rebases), so Phase 42's sync stays.
- **Touch voice cap 12** (24 elsewhere, oldest stolen first). The Phase 42 offline render peaks at 10 voices, so
  nothing audible is lost.
- **A4: what "keep the metadata" means.** Melody, lyrics and `melodySource` come from the file, as specified. The
  **variants** also come from the file, because they describe the lyrics: the old list quoted the old lyric "pak empo
  lera-lere". Origin, meaning, rights, attribution and the curator status are kept. "Dicek oleh" is empty, so
  `checkedBy` stays null and the "melodi perlu dicek" mark stays.
- **A4 "regenerate the tuning".**
  - The charts regenerate by themselves.
  - Stars: the new melody (one note per beat, no eighth-note pairs) is easier for the same simulated player, so the
    Sedang and Sulit thresholds moved to keep Phase 42's star shares.
  - The player model was not changed. It describes people, not the song.
  - No new Sulit difficulty rule was invented. The Sulit accuracy band moved to 72–82 % (the median is 80.6 %);
    whether Sulit should be made harder again is an open question (section 10).
- **Back control: one guard entry, owned across remounts.** "Main ulang" remounts the round; a module-level owner
  count keeps the single guard instead of pushing another history entry.
- **Back control: Shift+Tab always moves focus in Dapur Rasa Sulit.** Tab without Shift switches plates there, so
  the keyboard can always leave the kitchen.
- **Dapur Rasa: `lifeBack` (5 clean serves give a heart back, Sulit only).** Without it the two-plate Sulit lost all
  lives in 3.7 % of rounds (target < 3 %); slower arrivals would have missed the served-count target. **Owner to
  confirm**; removing it is one number in `rules.ts`.
- **Dapur Rasa third stove = the menu's most-needed cooking method** (`extraStation` per province). It doubles the
  bottleneck stove rather than adding an unused method.
- **Time-up: kentongan + gong**, not a whistle. The whistle already means "Mati!" in Galasin.
- **Engklek Mudah: all requested helps kept, although the result overshoots the target** (section 5).

## 5. Deviations

- **A4 was done at the end, not in step 1.** The submission file did not exist when Step 0 checked (10:05) and appeared
  at 10:12. Later status listings showed the folder as untracked, but I did not open it until the final checks, so
  steps 1 to 5 ran on the Phase 42 melody. It was imported before the final test, build and render runs. The Lagu
  Daerah phone A/B and the long-task A/B ran on the old melody; the clock code they measure is unchanged by A4. One
  phone scenario and an offline render were repeated on the final build (section 6).
- **Engklek Mudah finishes all nine boxes in 94 % of games, not ~75 %.** Meleset 5 alone already gives 84 %. With every
  requested help (auto Ambil, +20 % balance window, full aim guide, the glow) it is 94 %. Reaching ~75 % would mean
  dropping a requested help; left to the owner.
- **Long tasks on Lagu Daerah: the target was not met in emulation.** See section 8; the reduction work is in, but
  headless Chrome + SwiftShader at CPU 6× shows no measurable gain.
- **Lagu Daerah Sulit tuning band 70–80 % → 72–82 %** for the new melody (section 4).
- **A process slip with no effect on the repos:** a one-off `npx prettier` downloaded about 16 MB into the npm cache on
  C: and reformatted two files.
  - The two files were reverted with git and the edits redone by hand.
  - The prettier entries were deleted from C: (`_npx/b388654678d519d9` and 5 `_cacache` files).
  - A note was saved so it does not happen again.
- **Not covered by axe:** the Lagu Daerah "Ketuk untuk mulai suara" prompt and the `?debug=1` diagnostics panel. They
  are covered by unit tests and the phone runs.

## 6. Verification

All against local production builds. Production was never contacted (every request to api.nusantaralegacy.org
aborted; "production requests blocked: 0" in every run).

**Commands:**

| Command | Exit | Output (trimmed) |
|---|---|---|
| `pnpm test` (frontend, final tree) | 0 | Test Files 157 passed (157); Tests 2,277 passed (2,277); 0 failed, 0 skipped |
| `npx tsc --noEmit -p .` | 0 | no output |
| `pnpm lint` | 1 (as on `main`) | ✖ 93 problems (32 errors, 61 warnings); the same 49 files as the Phase 42 list (`lint42-files.txt`; the one extra line `ProtForm.tsx:65:7` is a location inside an existing message of a listed file); none of the new or touched files |
| `pnpm check:jelajah` | 0 | every scene 100.1 KB (limit 8 MB); textures none; "check:jelajah OK" |
| `pnpm build` (frontend) | 0 | "✓ Compiled successfully in 64s"; `/main/lagu-daerah` static |
| `npm run build` (backend) | 0 | `nest build`, no errors |
| `npx vitest run tests/games/lagu-daerah` (after A4) | 0 | 6 files, 82 tests passed |

**Browser checks** (scratch scripts in `D:/dev-cache/tmp/phase-43/scripts/`, headless Chrome, the phone profile =
390x844 dpr 3, touch, CPU 6×):

| Check | Result |
|---|---|
| `back43.mjs`, 7 games, phone light / landscape dark / desktop dark | 7/7 ok each: start link "Semua game" 134x44, the play button 44x44, the game pauses (`data-paused=1`), "Keluar" → `/main`, browser back after leaving returns to the game (one entry), 0 page errors |
| `engklek43.mjs`, phone light, landscape dark + reduced motion | all OK (guided turn, "Lewati panduan", glow at once / after 2 s / never, hint line, Meleset limits), 0 FAIL, 0 page errors |
| `dapur43.mjs` (step 4), 6 configurations | 17/17 checks each (two plates, three stoves, ≥ 44 px, no overlaps, plate keys, drag-serve, "Waktu habis!" 1,193–1,412 ms on screen, reduced motion = fade), 0 page errors |
| `axe43.mjs` (axe-core): 7 games start + pause sheet, Engklek guided throw + trip, Dapur Rasa Sulit playing / paused / "Waktu habis!" / end; 390x844, 844x390, 1440x900; light and dark | 120 screens, **0 violations**, 0 page errors |
| Lagu Daerah phone A/B (`lagu-ab.sh`, below) | 20 runs, 0 page errors |
| Final build, A4 melody, phone profile, suspended start | song plays: 59 sources, song 16.9 s after 20 s, 0 errors |

**Fake-AudioContext tests:** `lagu-daerah-audio-clock.test.ts`, `lagu-daerah-phone.test.ts` (suspended, stalled,
zero / missing timestamps, interrupted, closed, the 75 s restart, "Main lagi" resets). All pass in the 2,277 above.

**Screenshots and clips** in `D:/dev-cache/screens/phase-43/`:
- `back/` (7 games × start / play / sheet × 3 viewports × 2 themes)
- `engklek/`
- `dapur/`
- `clips/`: `lagu-phone-start.webm`, `dapur-sulit-timeup.webm`, `back-sheet-galasin.webm`, `engklek-guided.webm`
  (phone profile, branch build, 0 page errors; recorded with Playwright's ffmpeg from `D:/dev-cache/ms-playwright`)

**Free disk space:**

| | C: | D: |
|---|---|---|
| Before (Step 0) | 13 GB | 334 GB |
| After | 10.3 GB | 333.6 GB |

C: never came near 3 GB. Nothing was written to C: on purpose. The drop on C: is the npm cache slip above (16 MB,
removed) and Windows' own use during the day; the browser caches, builds, recordings and pnpm store are on D:.

## 7. Manual checks

**For the boss, on real phones** (the main open point: emulation cannot reproduce a phone's audio hardware):

1. Phones to use: an iPhone (Safari, iOS 17 or later), a mid-range Android (Chrome), and if possible an older or
   low-memory Android. One test with Bluetooth earphones.
2. Open `https://<preview>/main/lagu-daerah?debug=1` (the preview URL of this branch). The `?debug=1` adds an "Info
   suara (debug)" panel.
3. Choose Mudah, tap "Mulai main".
   - **Expect** the song to start with sound within a moment. If the phone holds the sound back, the play area shows
     "Ketuk untuk mulai suara": tap once, and the song starts with sound after the count-in.
   - It must never jump to "Lagu selesai!".
4. Let it play 20 s, then press the phone's home button for ~15 s and come back.
   - **Expect** the song paused ("Lanjut").
   - After "Lanjut", three kendang taps, then the song goes on from where it stopped, with sound.
5. Finish or fail a song, tap "Main lagi". **Expect** a full new song with sound. Then try Sedang and Sulit:
   **expect** sound from the first note.
6. Wait about a minute on the select screen before "Mulai main", then tap "Main ulang" mid-song. **Expect** the song to
   restart from the beginning, not end.
7. Tap along. If taps feel late or early, use "Kalibrasi" (a touch phone gets the suggestion once).
8. **Send the diagnostics:** in the "Info suara (debug)" panel tap **"Salin info"**, then paste it into a chat message
   to the team. If the phone refuses to copy, the text appears selected in a box: long-press → Copy. It contains only
   the phone's platform, audio numbers and the last events: no personal data.
9. In every game (`/main`, then each game): the top-left "← Semua game" leads back to `/main`. During a round it
   pauses and shows "Permainan dijeda" with Lanjut / Main ulang / Keluar. Android back gesture and the browser's back
   button show the same sheet.
10. Engklek (`/main/engklek`, first visit in this browser): a hand shows the throw, the button to press glows, a miss
    during practice is not counted. Dapur Rasa Sulit: "Piring 1" / "Piring 2", three stoves; at 0:00 "Waktu habis!"
    with a kentongan and the gong, then the result.

**For the curator / a musician:** listen to Cublak-Cublak Suweng (Mode dengar or Mudah) against the submission's
source; fill in "Dicek oleh" when it is right.

## 8. Findings

**Lagu Daerah phone A/B** (interleaved main / branch, one session; the context suspended until the first tap
(`startSuspended`) plus the listed condition; 20 s; no taps, so every note is "missed" by design; Sedang fails on an
empty meter without taps):

| Scenario | `main` sources / result | Branch sources / result |
|---|---|---|
| Mudah start | 1 (silent) / song runs silent | 78 / sound |
| Sedang start | 1 / silent, "Coba lagi" at 5.6 s | 28 / sound, "Coba lagi" at 6.1 s (no taps) |
| Output time stalls after resume | 1 / silent | 70 / prompt, one tap, sound |
| Zero timestamp | 1 / silent, a 1.16 s jump | 72 / no jump |
| No `getOutputTimestamp` | 1 / silent, a 1.23 s jump | 72 / no jump |
| iOS "interrupted" at 6 s | 1 / runs on silently, context left interrupted | 79 / resumed, running |
| 44.1 kHz, 300 ms latency, Sedang | 1 / silent | 5 / sound until "Coba lagi" at 5.5 s |
| Hidden 15 s, then "Lanjut" | 1 / silent | 92 / sound, resumed |
| 75 s on the select screen, then "Main ulang" | 1 / **jumped 70.3 s, "Lagu selesai!" at once (A1)** | 92 / restarted from 0, no jump |
| "Main lagi" after "Coba lagi" | 23 / the second song plays | 54 / the second song plays |

**Long tasks** (Lagu Daerah Sedang, the typical player, 20 s windows, phone profile, 4 interleaved rounds per side):

| | `main` | Branch |
|---|---|---|
| Sedang: long tasks per 5 s / total ms per 20 s / max / fps | 15.7 / 4,465 / 161 ms / 20.8 | 16.8 / 5,137 / 173 ms / 19.8 |
| Mudah: same | 12.3 / 3,669 / 254 ms / 21.7 | 13.1 / 4,001 / 249 ms / 20.4 |

Not met. The earlier rounds in the same phase (lighter machine load) were 6.0 to 6.5 (`main`) vs 3 to 9 (branch) per
5 s. In emulation the main thread is dominated by software raster, not by the code that was reduced.

**Offline renders** (desktop, the debug hooks; Lagu = a perfect Sulit song, Dapur = a Sulit round to the time-up):

| | Length | Cues | Voices | Peak | Clipped |
|---|---|---|---|---|---|
| Lagu `main` (Phase 42 melody) | 77.8 s | 266 | 10 | −4.5 dBFS | 0 |
| Lagu branch before A4 | 77.8 s | 266 | 10 | −4.5 dBFS | 0 |
| Lagu final (A4 melody) | 115.3 s | 326 | 7 | −5.3 dBFS | 0 (147 Pas, 12 holds) |
| Dapur Rasa `main` | 186.6 s | 906 | 19 | −4.2 dBFS | 0 |
| Dapur Rasa branch (with "Waktu habis!") | 187.8 s (+1.2 s) | 950 | 20 | −4.4 dBFS | 0 |

**A4: the new melody vs Phase 42's** (simulated typical player, touch, 300 songs per mode):

| Mode | Notes | Median accuracy (p10–p90) | Finished | Stars 0/1/2/3 (%) |
|---|---|---|---|---|
| Mudah | 48 → 75 | 92.7 → 92.0 (80–96) | 100 % | 0/9/56/35 → 0/3/68/29 (thresholds unchanged) |
| Sedang | 129 → 147 | 86.6 → 88.6 (77–93) | 86 → 82 % | 3/20/60/16 → the same shares with 60/83/92 |
| Sulit | 147 → 147 (6 → 12 holds) | 78.2 → 80.6 (68–86) | 76 → 78 % | 5/14/67/15 → the same shares with 58/74/85 |
| Mode dengar | 54 → 84 | | | |

Song length 67.5 → 105 s (168 beats). Sedang and Sulit now chart the same notes: the Sedang rule only drops off-beat
repeats, and the new melody has none.

**Engklek retune** (300 games per difficulty and province):
- Mudah: all nine boxes 52 → 94 %.
- Sedang: median 8 boxes (p10–p90: 5–9), all nine 38.5 %, 3.2 min.
- Sulit: unchanged (median 5, all nine 2.9 %).

**Dapur Rasa Sulit** (4,500 rounds, 3 seed sets):

| | Before | After |
|---|---|---|
| Served, median | 32 | 36 (p10 30, p90 39) |
| All lives lost | 3.67 % | 1.73 / 2.67 / 2.67 % |
| Jam Sibuk served, median | 8 | 10 |
| 2+ stars | | 61–63 % |
| 3 stars | | 11–12 % |

In the model, two plates do not raise throughput: a one-plate player on the new Sulit rules serves a median 34, loses
all lives in 0.73 % of rounds and scores higher. The gain comes from the third stove and the arrivals. Mudah and Sedang
are unchanged.

**Other games' end moments** (inventory for D; only Dapur Rasa has a round clock):
- Congklak: the result card; the players cheer or are disappointed; no sound.
- Gasing: the end overlay; no sound yet.
- Egrang: the "JUARA" banner, then the gong and the end phrase.
- Galasin: "Mati!" (long whistle and thud), then the end phrase.
- Engklek: the gong and a phrase.
- Lagu Daerah: the section gong, then a cheer or two falling bonang notes.

## 9. Out-of-scope observations

- Gasing and Congklak have no end-of-match sound. A gong and a phrase like the others would be consistent.
- `FORMAT.md`'s worked example still shows the Phase 42 (from-memory) lines as a format example. A note now says so;
  replacing the example is the content team's call.
- The debug clock in Lagu Daerah keeps reporting song time after "over" (debug hook only; the game and engine stop
  correctly).
- Rendering a 3-minute Dapur Rasa round offline takes 5 to 7 minutes in headless Chrome here (debug-only feature).

## 10. Open questions

1. **Dapur Rasa Sulit `lifeBack`** (five clean serves give a lost heart back): keep it? Without it, all lives were lost
   in 3.7 % of simulated rounds.
2. **Dapur Rasa two plates:** in the model they make Sulit busier but not more productive (a one-plate player does as
   well). Keep the two plates for the feel the boss asked for, or keep one plate with three stoves?
3. **Engklek Mudah** finishes all nine boxes in 94 % of games (target ~75 %). Drop one help (for example the auto Ambil,
   or the full aim guide) to get closer, or keep Mudah this easy?
4. **Lagu Daerah Sulit with the new melody:** median accuracy 80.6 % (Phase 42: 78.2 %), and it charts the same notes
   as Sedang. Make Sulit harder (for example a denser Sedang/Sulit split or more holds), or accept it?
5. **Cublak-Cublak Suweng:** who checks the submitted melody ("Dicek oleh")? Until then the game keeps "melodi perlu
   dicek".
6. **Long tasks on phones:** accept the emulation result and judge on real phones (the "Salin info" panel shows long
   tasks), or plan a deeper rework of the Lagu Daerah stage drawing?

## 11. Ready for next phase?

**Yes**, with the real-phone checks in section 7 as the first thing to do on the preview. Nothing blocks the next phase.
The open questions are owner decisions on tuning; none of them blocks merging.

## Addendum (three items, same branch)

Requested after the report above: map flag labels with province names (boss), Lagu Daerah Sedang and Sulit charting
different notes again (owner), and an end-of-match sound in Gasing and Congklak.

### Commits (frontend, `phase-43-playtest-fixes`, not pushed)

| Commit | What |
|---|---|
| 41e6da0 | Map flags show the province names; a short form or a raised pole where flags collide |
| 1ff18c3 | Lagu Daerah: Sedang leaves out half of the weak-beat notes; stars retuned |
| c145802 | Gong and end phrase at the end of a Gasing or Congklak match |
| 62a2250 | Marker positions memoizable for the React compiler (lint) |
| 3ad64e5 | A map flag never covers another marker's pole |
| 29fa633 | CLAUDE.md |

Backend: this report and CLAUDE.md (shared sections identical, md5 a4b41b2d… in both repos).

### 1. Map flag labels

- The flags read "★ " + the province's display name from `ENTERABLE_PROVINCES` (`markerLabel`): ★ Aceh, ★ Sumatera Selatan,
  ★ Kepulauan Riau, ★ Jawa Tengah, ★ Sulawesi Selatan. The short forms are data in the same list (Sumsel, Kepri, Jateng,
  Sulsel; Aceh needs none). Same ★, same flag style.
- Collisions: `lib/jelajah/marker-layout.ts` `layoutMarkers` (pure, 6 tests) checks each flag against the other flags,
  the other markers' poles and the HUD (`[data-toast-avoid]`). Only a flag that collides gets its short form; whatever
  still overlaps gets a raised pole. A label is never hidden. Map3D measures both forms once (re-measured on resize and
  font load) and lays out every frame; Map2D runs the same resolver in map units.
- Measured (production build, 390x844, 844x390, 1440x900 × light / dark × full / lite / 2d = 18 runs):
  - 5 of 5 flags visible everywhere; no flag overlaps another flag, a pole or the HUD; nothing off screen.
  - axe 0 violations on /jelajah (full and 2d tiers, both themes).
  - Enter on the Jawa Tengah flag selects it (`aria-pressed="true"`).
  - 0 page errors, 0 production requests (all blocked).
  - The only short form: "★ Jateng" on the phone's 3D map (full and lite). The full "Jawa Tengah" flag covered
    Sulawesi Selatan's pole and dot there.
  - No pole lifts were needed in any viewport.
  - Screenshots: `D:/dev-cache/screens/phase-43/map/` (18 files).
- Accessible names changed from "Sumatera Selatan, provinsi pilot" / "<name>, desa virtual" to "Desa <name>, bisa
  dimasuki" (`markerAriaLabel`), as in the request's example. Keyboard and click behaviour unchanged.
- Legend: "Bendera ★ dengan nama provinsi: desa virtual, bisa dimasuki".
- **Where "Pilot" remains:** the hub's province list badge (`JelajahHub.tsx`, "Pilot" vs "Desa") and the province card's
  "Provinsi pilot" (`ProvinceCard.tsx`). It no longer appears on the map labels.
- Fingerprint and scene tests unchanged and passing; the label tests (`enterable-provinces`, `paper-map2d`) were updated.

### 2. Lagu Daerah: Sedang vs Sulit

- Sulit keeps every note (147, 4 lanes, 12 holds).
- Sedang (`mostNotes`, `ModeRules.weakDrop` 0.5) drops every second weak-beat note (beats 2 and 4) with an accumulator,
  so the result is deterministic. It never drops two notes in a row or a lyric line's first note, and it keeps the old
  rule for off-beat repeated pitches. Result: 117 notes = 79.6 % of Sulit. Other shares tried: 0.3 → 87.8 %, 0.6 → 75.5 %.
  The test checks the 75–85 % band and that every dropped note is a weak beat, never a line start and never next to
  another dropped note.
- Tuning (sim player, 300 songs, touch):

| Mode | Notes | Accuracy p10 / p50 / p90 | Finished | Stars 0 / 1 / 2 / 3 |
|---|---|---|---|---|
| Sedang before (147 notes) | 147 | 76.5 / 88.6 / 92.6 | 82.3 % | 4 / 18 / 61 / 17 % |
| Sedang now | 117 | 78.1 / 88.3 / 93.1 | 87.0 % | 2 / 21 / 56 / 21 % |
| Sulit (unchanged) | 147 | 67.6 / 80.6 / 86.2 | 78 % | 5 / 14 / 64 / 17 % |

  The star counts for "Sedang now" were measured with the old thresholds (60 / 83 / 92). The thresholds that give
  Phase 42's shares on the new chart are 64.4 / 83.0 / 92.6, so Sedang's stars are now **64 / 83 / 93**. Sulit stays
  inside its 72–82 % band (median 80.6 %).
- This answers open question 4 for Sedang. Sulit's difficulty itself did not change.

### 3. Gasing and Congklak end-of-match sound

- The gong plus the end phrase, synthesized on the Phase 21 engine:
  - win: three rising saron notes;
  - lose: two falling bonang notes;
  - draw: one saron note, then one bonang note on the same pitch. This draw phrase is my choice; the other games have no
    draw phrase to copy.
- Implementation: `lib/games/end-sound.ts` and `components/games/shared/use-match-end-sound.ts`.
- Mute: the shared choice (`np_sound_muted_v1`); muted means no AudioContext at all.
- Activation: these games have no sound button and the request asked for no visual change. Instead, any tap or key on
  the page wakes the audio, unless the visitor muted sound in another game. The sound plays only while the session is on.
- Measured (production build, both games played to the end, 3 viewports × 2 themes, plus muted runs on the phone):
  - The gong and 3 notes started at every match end. For Congklak this is 0.7–0.8 s after the board's `data-over`.
  - Muted: 0 sources and 0 AudioContexts.
  - axe 0 violations on both end screens.
  - 0 page errors.
  - Screenshots: `D:/dev-cache/screens/phase-43/end/`.
  - One first-run Congklak landscape result showed 0 sound starts. The script had recorded the end moment after the
    sound started; three reruns with a wider window found the sound every time.

### Verification

| Check | Result |
|---|---|
| `pnpm test` | 159 files, 2,287 tests passed |
| `tsc --noEmit` | 0 errors |
| `pnpm lint` | 32 errors, 61 warnings: unchanged, no new problems |
| `pnpm check:jelajah` | OK |
| `pnpm build` (production) | exit 0 |
| axe /jelajah | 0 violations (3 viewports × 2 themes, full and 2d) |
| axe Gasing / Congklak end screens | 0 violations (3 viewports × 2 themes) |

No backend was running (Docker unavailable): the browser checks mocked `/backend-api` locally and used the fake
Supabase login. Production was never contacted. Nothing was pushed.

Disk: before the addendum C: 10.3 GB, D: 334.28 GB free; after it C: 10.27 GB, D: 334.25 GB free.
