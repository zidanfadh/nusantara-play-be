# Phase 42: Lagu Daerah (a rhythm mini game, data-driven songs; first song Cublak-Cublak Suweng) + small follow-ups

## 1. Summary

The seventh hosted game, **Lagu Daerah**, is at `/main/lagu-daerah` (public, records nothing). Notes of a regional song
fall down lanes themed as gamelan instruments; the player taps them on the hit line ("Pas!" / "Bagus" / "Meleset"), and
each tap plays that note in its lane's instrument, so the player plays the melody. A soft suling sings every note the
player misses, so the song never falls apart.

- **Songs are data.** A song is a file in not angka (the Indonesian songbook notation) with syllable-aligned lyrics,
  validated by a schema. The content team can submit songs as text: `nusantara-play-fe/docs/lagu-daerah/FORMAT.md`
  (Indonesian, worked example, rights / origin / melody-check checklist). The charts are generated from the melody.
- **Song rights.** Only "Cublak-Cublak Suweng" (Jawa Tengah; traditional, often attributed to Sunan Giri, stated as an
  attribution only) is in the game. **Its melody was written from memory and is marked "melodi perlu dicek oleh
  pemusik/kurator"**; curator status "menunggu tinjauan". The other four provinces show "Lagu segera hadir".
- **Play.** Mudah (2 lanes), Sedang (3), Sulit (4 lanes, held notes) and "Mode dengar" (one big button, tap on the beat,
  announced by a live region). A "Semangat" meter ends Sedang and Sulit when it empties. Karaoke line, calibration,
  3-step tutorial, end screen with "Tentang lagu".
- **Timing.** One song clock on the AudioContext's heard time; taps are judged at their own timestamps; pause / resume
  keeps sync (tested to the millisecond).
- **Tuning.** A documented simulated player: Sedang median accuracy 87.4 % with 87 % of songs finished (targets 85–92 %,
  ~85 %); Sulit 78.8 % (target 70–80 %).
- **Follow-ups.** The `/main` card, the links, the bumper's seven buttons (its game scene now settles in under 600 ms),
  a "Lagu Daerah" link in the Jawa Tengah village's 2d tier and screen-reader list (no prefetch), Engklek's keyboard
  power with ↑ / ↓, and the accepted Gasing / Congklak JS budget in CLAUDE.md.

**The phase is complete.** The melody needs a musician's or curator's check before the game is shown as authoritative
(section 10).

## 2. Git

| Repo | Branch | Base | Commits (oldest first) |
|---|---|---|---|
| nusantara-play-fe | `phase-42-lagu-daerah` | `main` `8e8098d` | `4e6abcd` step 1 song format, parser, first song, FORMAT.md · `6a18ae6` step 2 engine · `e7df5f0` step 3 UI + step 4 integration · `dc1b991` stage layer, clap fix, UI tests · `5140666` debug autoplay (perfect player) · `73739f0` lint · `d247a1a` layers sized to their areas · `7408bd7` karaoke band · `201f563` CLAUDE.md |
| nusantara-play-be | `phase-42-lagu-daerah` | `main` `a4c194d` | `b32f1a1` step 0 plan · the final commit (this report, CLAUDE.md) |

`git diff --stat main...HEAD`: frontend 49 files changed, 5,919 insertions(+), 44 deletions(−); backend: CLAUDE.md and
this report. Nothing was pushed. Before branching, both repos had `main` = `origin/main` (0 / 0 after `git fetch`), and
every `phase-*` branch, local and remote (01 to 41), was an ancestor of `origin/main`.

## 3. Changes

**Frontend** (`nusantara-play-fe`):

- **Song format and the first song**, new in `lib/games/lagu-daerah/`:
  - `types.ts`; `notangka.ts` (tokenizer, line parser, lyrics, alignment, keys, pitches); `schema.ts` (`validateSong`,
    `compileSong`); `submission.ts` (a text submission → song data, errors with line numbers).
  - `songs/cublak-cublak-suweng.ts` (the only song), `songs/index.ts` (the catalogue).
  - `docs/lagu-daerah/FORMAT.md` (new, Indonesian): the format for the content team, a worked example, the checklist.
- **Rhythm engine**, new: `chart.ts` (charts from the melody), `rules.ts` (every number), `engine.ts` (judging),
  `clock.ts` (the song clock), `calibration.ts`, `sim-player.ts` (the documented typical player, the perfect player),
  `sound.ts` (instruments, guide, backing, the offline cue sheet), `layout.ts`, `texts.ts`, `settings.ts`,
  `from-link.ts`, `random.ts`.
- **UI**, new: `app/main/lagu-daerah/page.tsx`; `components/games/lagu-daerah/`: `LaguDaerahGame.tsx`, `SongSelect.tsx`,
  `LaguPlay.tsx`, `stage-art.ts`, `render.ts`, `figures.ts`, `CalibrationSheet.tsx`, `InfoSheets.tsx`, `Tutorial.tsx`,
  `use-lagu-sound.ts`.
- **Audio**: `lib/audio/core.ts` adds `gambang`, `suling`, `clap` (synthesized).
- **Integration**:
  - `lib/games/links.ts`: `lagu-daerah` (path, texts, `PROVINCE_GAMES`), `LINK_ONLY_PROVINCES`, `linkOnlyGames()`; the
    back link accepts the link-only villages.
  - `lib/games/registry.ts`: the `/main` card.
  - `components/jelajah/GamePrompt.tsx`: the icon. `components/jelajah/ProvinceExperience.tsx`: link-only entries on the
    2d tier and in the screen-reader list.
  - `components/jelajah/bumper/GameScene.tsx`: seven buttons, the new grid; `SceneLayout.tsx`: the `quick` entrance.
- **Engklek**: `components/games/engklek/EngklekPlay.tsx` (↑ / ↓ step the power, Enter throws, `KEY_POWER_STEP`),
  `lib/games/engklek/texts.ts` (the key texts).
- **Tests**:
  - New: `tests/games/lagu-daerah-songs.test.ts`, `lagu-daerah-engine.test.ts`, `lagu-daerah-sound.test.ts`,
    `lagu-daerah-ui.test.tsx`.
  - Updated: `games-record-nothing`, `game-links`, `congklak-page-helpers`, `bumper-scenes`, `sound-core`.
- **`CLAUDE.md`**: routes, the feature table, "Lagu Daerah (Phase 42)", the Engklek keys, the accepted JS budget, the
  shared sections.

**Backend**: `CLAUDE.md` (the shared sections, identical to the frontend's) and this report.

## 4. Decisions

- **Notation.** One token per beat; a dot BEFORE a digit lowers, AFTER (or `'`) raises an octave; `.` alone is a rest;
  `-` holds; `[3 5]` shares one beat (the "garis paro"). A short pickup / last bar is allowed only where the line has no
  bar line, so a missing beat is caught.
- **Lyrics.** One syllable per sounding note; `_` is a melisma.
- **The song's shape.** 4/4, 96 bpm, Do = C, a 9-bar verse played three times ("Bait", "Ulang 1", "Ulang 2": the song is
  sung over and over while the suweng goes round), 67.5 s after a 4-beat count-in.
- **Lanes and instruments.** Gambang, bonang, saron, siter, low to high. The kendang is the Mode dengar lane and the
  backing beat; the gong marks section ends.
  - The lane instruments are all pitched, so a hit can play the melody.
  - The prompt's examples kendang and gong are unpitched, so they became the beat and the section marker instead.
  - "Siter" uses the existing plucked kecapi voice; siter fits Jawa Tengah.
- **Chart density.**
  - Mudah: strong beats or long notes, ≥ 0.55 s apart.
  - Sedang: every note except an off-beat repeat of the previous pitch.
  - Sulit: all notes; notes of ≥ 1.5 beats are holds.
  - Mode dengar: beats 1 and 3, the kendang "dang", a calm pace for listening.
- **Windows and scoring.**
  - ±50 / ±100 / ±150 ms.
  - Accuracy weights Pas 1, Bagus 0.7.
  - Stars by accuracy, so the thresholds mean the same for every song length.
  - A failed song stores no best.
- **The guide.** It plays every note and is faded when the player hits that note, rather than played only after a miss
  (a miss is only known after the note's moment).
- **Clock and pause.**
  - The song clock stands still before its anchor; that gives the count-in and the resume countdown without moving the
    song.
  - Pause lets go of a held lane (judged as released at the pause).
  - The engine trails real time by 30 ms so a late-arriving tap event still finds its note.
- **Calibration** saves automatically when it succeeds (Egrang has a separate save button) and is stored in the game's
  own settings, as the prompt asks. Defaults as Egrang Batok (touch +30 ms).
- **`?provinsi=` of a province without a song** shows "Lagu dari … segera hadir" and keeps Jawa Tengah's song selected.
- **The village link.** The 2d tier and the screen-reader list already render `<Link prefetch={false}>`, so the link
  costs no prefetch. It was added as a link-only entry: no 3D spot, no prompt. The village allowlist for costumes stays
  the five villages with spots.
- **The bumper.**
  - Phones: two columns, the last button spanning both.
  - From `md`: three columns, 3 + 3 + 1, the last spanning the row.
  - From `xl`: one row.
  - The game scene's entrance is faster (about 0.45 s instead of ~1.1 s).
- **Engklek.** ↑ / ↓ change the power by 0.05, shown by the aim guide; Enter throws. ← / → aim, as before; ↑ / ↓
  aimed before this phase.
- **Performance.** The cast is drawn on its own layer, redrawn only when a pose key changes. The moving layers cover only
  their own areas (the stage, the highway).

## 5. Deviations

- **The melody is from memory.** No recording, arrangement or songbook was used (as the prompt requires), so the melody
  may differ from the version people know. It is marked in the data, on "Tentang lagu", in the select screen ("Menunggu
  tinjauan kurator") and here. A musician / curator must check it (section 10).
- **Offline timing drift is reported with the onset detector's bias.**
  - Hit onsets of a perfect Sulit round were found for 147 / 147 hits: mean +8.5 ms, at most +19.8 ms after the chart
    times.
  - The detector's own bias on single notes is +0.3 to +8.5 ms (the instruments' attack ramps). It is larger inside the
    ringing tails of saron / bonang and with 24 kHz buffers.
  - The offline scheduler places every cue at exactly its time, and the cue times equal the chart times (rounded to 1
    ms).
  - Live drift on real phones is not measured (no device).
- **No `.mp4` with sound**: Playwright's `.webm` (no sound) and the offline WAV of the same round, as in Phases 39 to 41.
- **Bumper entrance frame rate.** During the shorter entrance (about 0.45 s), frame rate is equal on phones and 9 to
  13 % lower in landscape and on desktop: the same animations run in less than half the time, plus a seventh button.
  After that the scene is static.
- **Lint file comparison**: the count of files with problems (50) equals `main`'s; Phase 41's list file has another
  format, so names were not compared one by one.

## 6. Verification

Disk before: C: 7.9 GB, D: 335 GB free. After: C: 8.2 GB, D: 334 GB. Production was never contacted: the harness aborts
every request to `api.nusantaralegacy.org`. The local backend (`:3002`, local dev database, found running and left
running) and the Phase 19 fake Supabase (`:54329`, started and stopped by this phase) served the login-gated villages.

| Command / check | Result |
|---|---|
| `pnpm test` (`vitest run`, final HEAD) | exit 0, **154 files, 2,212 tests passed**, 0 failed, 0 skipped (baseline on the branch before any change: 150 / 2,133) |
| `npx tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as on `main`: **32 errors, 61 warnings = baseline**; 50 files with problems as on `main`; all 48 new and touched source / test files have 0 problems |
| `pnpm check:jelajah` | `check:jelajah OK` |
| Production build, supabase mode | exit 0, `○ /main/lagu-daerah` static |
| Production build, local auth mode | exit 0, `○ /main/lagu-daerah` static |
| axe (WCAG 2.0 / 2.1 A + AA) | **103 pages, 0 violations** (list below); bumper game scene clean in 17 of 18 runs at 600 ms (the 18th measured the NEXT scene, see section 9) |
| Scripted interaction (production build) | **36 / 36 checks, 0 page errors** (list below) |
| Offline timing check | perfect Sulit round: 147 / 147 hit onsets found, mean +8.5 ms, max +19.8 ms (section 5); 0 clipped samples |
| Screenshots | `D:/dev-cache/screens/phase-42/lagu/<portrait\|landscape\|desktop>-<light\|dark>-<01-select … 14-select-provinsi-soon>.png` (84), `…/main/`, `…/bumper/`, `…/village/`, `…/look/` |
| Recording | `D:/dev-cache/screens/phase-42/video/lagu-daerah-jawa-tengah-sedang-1280x800.webm` (13.0 MB, a whole live Sedang song by the typical player: 104 Pas / 16 Bagus / 9 Meleset, finished, 11,828 points) + `lagu-daerah-sedang-recorded-round.wav` (the same round offline: 77.8 s, 268 cues, ≤ 8 voices) |
| Offline WAVs | `…/video/lagu-sulit-perfect.wav` and `lagu-sedang-typical.wav`: 77.8 s, 266 cues each, peak −4.5 dBFS, RMS −15.5 / −17.4 dBFS, **0 clipped samples**, ≤ 10 / ≤ 8 voices (cap 24); `…-hits.wav` the hits alone |

Axe scope:

- `/main/lagu-daerah`: select, about sheet, rules sheet, calibration sheet, tutorial, playing with lyrics and combo,
  paused, resume countdown, end "Lagu selesai!", end "Coba lagi", select with `?provinsi=aceh` + Mode dengar + a stored
  calibration, Mode dengar playing.
- `/main`; `/main/engklek` (rules sheet with the new key texts, aiming); the bumper's game scene at 600 ms; the Jawa Tengah
  village (full and 2d).
- Each at 390x844, 844x390 and 1440x900, light and dark (the village in two viewports).

The 36 scripted checks:

- **Select**: four "Lagu segera hadir" cards with no control and no song title; clicking one changes nothing; one song
  only; `?provinsi=aceh` shows the note and keeps Jawa Tengah's song; `?from=jelajah` back link; a foreign `?from=` has
  none.
- **Tutorial**: step 1 of 3 "Lihat jalur", then "Ketuk saat pas"; the song waits; "Lewati" starts the count-in;
  remembered after a reload.
- **Calibration**: 8 taps 40 ms after the beats → +43 to +50 ms stored in the settings; shown on the select screen; kept
  after a reload.
- **Keys**: D F J K hit notes of their lanes, judged at the key event time (6 of 6 Pas / Bagus in three runs).
- **A whole Sedang song by the typical player**: the end screen (finished; accuracy 83 to 88 % in the runs, 2 stars); the
  live region announced "Bagian: Bait / Ulang 1 / Ulang 2" and "Kombo 10 / 25" (and 50 in one run); the best stored per song and mode;
  the end screen has every element and the curator mark.
- **A miss streak**: the combo breaks, the meter falls from 0.81 to 0, "Semangat menurun!" is said, Sedang ends with
  "Coba lagi"; no best stored.
- **Mode dengar**: one big button (216 x 84 px, "Ketuk pada ketukan (Kendang)"); Enter on the focused button taps on the
  beat (4 of 4 Pas / Bagus); the live region speaks.
- **Pause**: P pauses and the clock stops; Space resumes with "3" while the song stands where it stopped; afterwards the
  song advanced exactly the time since the countdown ended (0.798 s = 0.798 s); the pause button; a hidden tab pauses.
- **End**: Mudah ends "Lagu selesai!"; "Tentang lagu" (origin, meaning, Tradisional (NN), Sunan Giri as uncertain, the
  curator mark); "Main lagi" restarts; "Pilih lagu" returns.
- **Engklek**: ↑ × 6, ↓, Enter → a throw at power 0.25.
- **Village**: Jawa Tengah 2d and full: the link `/main/lagu-daerah?provinsi=jawa-tengah&from=jelajah-jawa-tengah`, no
  request to it before a click; Aceh: no link; from the village "Kembali ke desa" → `/jelajah/jawa-tengah`.
- **0 page errors.**

## 7. Manual checks (for the boss)

1. Open `/main`: a seventh card "Lagu Daerah". Open it.
2. The select screen lists five provinces: Jawa Tengah with "1 lagu", the other four "Lagu segera hadir" (they do nothing).
   The song "Cublak-Cublak Suweng" shows "Pencipta: Tradisional (NN) · Menunggu tinjauan kurator".
3. Choose Sedang and "Mulai main". The tutorial shows 3 steps (Lihat jalur, Ketuk saat pas, Kalibrasi); "Lewati" closes it.
4. Turn the sound on (🔊). Four kendang taps count in, then notes fall down three lanes (Gambang, Bonang, Saron). Each note
   shows its not angka number. Tap a lane (or D, F/J, K) when the note touches the line: "Pas!", "Bagus" or "Meleset".
   Each tap plays that note on the lane's instrument; a missed note is still sung softly by a suling.
5. The karaoke line above the lanes highlights the syllable being sung. The player in the pendopo nods and strikes; the
   audience claps on the beat; the gong rings at the end of each verse.
6. Miss several notes on purpose: the "Semangat" bar falls; when it is empty the song stops with "Coba lagi".
7. Press P (or the pause button): the song stops. Resume: "3", "2", "1" with kendang taps, and the song goes on exactly
   where it stopped.
8. Play to the end: stars, Skor, Ketepatan, Kombo terbaik, Pas / Bagus / Meleset, the best on this device, "Main lagi",
   "Pilih lagu", "Tentang lagu" (origin, meaning, the Sunan Giri attribution as "sering dikaitkan", "Melodi perlu dicek
   oleh pemusik/kurator").
9. Try Sulit (four lanes with Siter, long notes to hold) and "Mode dengar" (one big button: tap with the kendang; a screen
   reader hears the sections and combos).
10. "Kalibrasi" on the select screen: listen to 4 beats, tap along 8; the result is stored for this device.
11. On a phone, try landscape (stage left, lanes right) and the dark theme.
12. In Jelajah, Jawa Tengah's 2d view lists "Main Lagu Daerah"; it opens the game with "Kembali ke desa".
13. The intro bumper's game scene has seven buttons (one row on a computer).
14. Engklek with a keyboard: ← / → aim, ↑ / ↓ set the power step by step, Enter throws (holding Space still works).

## 8. Findings

### Step 0: song search (local dev database, read-only; `lib/prot`; the docs)

- The query ran inside `BEGIN READ ONLY … ROLLBACK` against `nusantara_play_dev`: 11 PROT records. `jenis` is only
  `PERMAINAN_RAKYAT` or `OLAHRAGA_TRADISIONAL`; there is no song type.
- Names were matched on lagu / tembang / dolanan / cublak / suweng / kidung / nyanyi / lir-ilir / gundul / jamuran /
  macapat / gamelan / syair / pantun; descriptions and "cara bermain" on lagu / tembang / dolanan / cublak / suweng /
  kidung / nyanyi / bernyanyi / syair. **No record matched.**
- The code and the docs have no song data either. "Tentang lagu" therefore states only widely known points and marks
  every uncertain one.

### Tuning (the documented typical player, 300 songs per mode and input type)

| Mode | Hits (holds) | Input | Accuracy p10 / p25 / **p50** / p75 / p90 | Finished | Stars 0 / 1 / 2 / 3 | Best combo p50 |
|---|---|---|---|---|---|---|
| Mudah | 48 | touch | 77.5 / 87.7 / **92.1** / 94.6 / 96.3 | 100 % | 0 / 22 / 181 / 97 | 30 |
| Mudah | | keyboard | 80.0 / 89.8 / **94.6** / 96.7 / 98.1 | 100 % | 0 / 14 / 128 / 158 | 31 |
| Mudah | | mouse | 78.8 / 89.0 / **93.3** / 96.0 / 97.3 | 100 % | 0 / 18 / 147 / 135 | 30 |
| **Sedang** | 129 | **touch** | 76.3 / 82.6 / **87.4** / 90.2 / 91.9 | **87 %** | 38 / 29 / 177 / 56 | 43 |
| Sedang | | keyboard | 79.8 / 85.7 / **90.7** / 93.4 / 94.8 | 88 % | 36 / 11 / 112 / 141 | 48 |
| Sedang | | mouse | 78.7 / 84.3 / **89.1** / 92.1 / 93.6 | 88 % | 36 / 18 / 140 / 106 | 46 |
| **Sulit** | 147 (6) | **touch** | 66.8 / 74.1 / **78.8** / 82.2 / 83.9 | 79 % | 64 / 4 / 184 / 48 | 24 |
| Sulit | | keyboard | 72.1 / 79.2 / **83.2** / 86.2 / 88.2 | 82 % | 53 / 0 / 89 / 158 | 30 |
| Sulit | | mouse | 71.0 / 77.3 / **81.2** / 84.4 / 86.4 | 82 % | 55 / 0 / 136 / 109 | 28 |
| Mode dengar | 54 | touch | 78.1 / 88.0 / **93.0** / 95.0 / 96.7 | 100 % | 0 / 14 / 174 / 112 | 37 |

- **Targets met** (touch, the phone player): Sedang median 87.4 % (85 to 92 %) with 87 % of songs finished (~85 %); Sulit
  median 78.8 % (70 to 80 %). Keyboard and mouse players do a little better (smaller timing spread). A failed song
  counts 0 stars.
- **Model** (`lib/games/lagu-daerah/sim-player.ts`):
  - Tap timing after the default compensation: touch 12 ± 31 ms, mouse 10 ± 28, keyboard 6 ± 26.
  - The spread × 1.15 when the previous hit is < 0.35 s before, × 1.35 under 0.2 s; × 1.1 with three lanes, × 1.4 with
    four.
  - 2 % single lapses; per note 0.6 % a lapse streak of 4 to 12 notes; a wrong lane 0.6 / 1.4 / 4.5 % with 2 / 3 / 4
    lanes; 10 % of holds let go early.
- **First sweep** (before tuning): Sedang touch 77.7 % (timing spread too wide) and Sulit 84.8 % (too easy); the lane
  load and the Sedang miss penalty (0.095 → 0.085) were the adjustments.

### Performance (headless Chrome + SwiftShader, CPU 4×, overlays hidden; `main` = `8e8098d` rebuilt in supabase mode)

**Games list `/main`** (6 interleaved rounds, medians):

| Viewport | DOMContentLoaded | load | LCP | TBT |
|---|---|---|---|---|
| phone 390x844 | 317 → 156 ms | 611 → 595 ms | 380 → 362 ms | 231 → 261 ms |
| desktop 1440x900 | 179 → 257 ms | 737 → 723 ms | 432 → 474 ms | 360 → 402 ms |

Equal within this harness's noise (one card more; single runs varied by up to 4×).

**Bumper game scene** (3 interleaved rounds, from the moment the scene mounts):

| Viewport | Settled (all buttons fully opaque) main → branch | Frame rate in the first second main → branch |
|---|---|---|
| phone 390x844 | 1,026 / 1,043 / 1,027 → **509 / 545 / 514 ms** | 22.4 / 25.9 / 26.3 → 25.3 / 25.3 / 24.6 fps |
| landscape 844x390 | 1,016 / 1,057 / 1,030 → **570 / 421 / 577 ms** | 33.5 / 31.2 / 34.9 → 28.9 / 30.8 / 27.7 fps |
| desktop 1440x900 | 1,040 / 1,049 / 1,025 → **458 / 540 / 377 ms** | 20.2 / 21.9 / 19.5 → 16.6 / 17.6 / 19.5 fps |

Bumper layout: 7 buttons, ≥ 44 px high (48 on desktop), ≥ 163 px wide, all on screen. Rows: 4 on phones (2 columns), 3 in
landscape (3 columns), 1 on desktop.

**Engklek** (a trip by the typical player, 2 interleaved rounds): phone 21.9 / 22.0 → 21.3 / 20.4 fps, landscape 19.1 /
19.0 → 19.4 / 19.6, desktop 10.6 / 10.7 → 10.9 / 11.0. Unchanged within noise.

**Lagu Daerah** (new; a Sedang song by the typical player, 3 rounds, Engklek in the same session):

| Viewport | Lagu Daerah | Engklek | Lagu Daerah before the layers were cut to their areas |
|---|---|---|---|
| phone 390x844 dpr 2 | 21.8 / 21.5 / 21.3 fps | 21.2 / 21.9 / 21.1 | 18.8 / 17.6 |
| landscape 844x390 | 19.4 / 19.7 / 19.8 | 19.0 / 19.6 / 19.3 | 14.8 / 16.8 |
| desktop 1440x900 | 10.8 / 10.6 / 10.8 | 10.4 / 10.6 / 10.4 | 8.7 / 8.6 |

Long tasks per 5 s: 4 to 8 on phone and landscape (Engklek 0 to 4), total blocking 66 to 95 ms per 5 s.

**JS** (gzip transfer, cache off, phone, the game started; `main` → branch):

| Page | main | branch | Change | Beyond `/main` |
|---|---|---|---|---|
| `/main` | 253.5 KB | 253.5 KB | 0.0 | — |
| `/main/lagu-daerah` | (404 page) | 317.4 KB | new | 71.4 KB (+ the audio runtime while sound is on) |
| `/main/engklek` | 313.6 KB | 314.1 KB | +0.5 | 67.6 → 68.1 KB |
| `/main/galasin` | 307.8 KB | 308.2 KB | +0.4 | |
| `/main/gasing` | 293.7 KB | 293.9 KB | +0.3 | pre-Phase-40 275.1: **+18.8** (budget +19, accepted) |
| `/main/congklak` | 285.9 KB | 285.3 KB | −0.6 | pre-Phase-40 267.7: **+17.6** |
| `/main/dapur-rasa` | 317.6 KB | 318.8 KB | +1.2 | |
| `/main/egrang` | 316.3 KB | 316.7 KB | +0.4 | |
| `/jelajah` | 549.7 KB | 549.9 KB | +0.1 | |
| `/jelajah/aceh` full / 2d | 658.6 / 352.9 KB | 659.2 / 353.5 KB | +0.6 / +0.6 | |
| `/jelajah/jawa-tengah` full / 2d | 658.6 / 352.8 KB | 659.2 / 353.4 KB | +0.6 / +0.6 | |

The +0.3 to +1.2 KB on the other pages is the shared links / texts chunk (the seventh game's names and links).

### Timing check (offline render)

- **Perfect Sulit round** (every input at its chart time; all 147 notes, 6 holds): hits alone rendered, onsets found by a
  second-difference transient detector. 147 / 147 found; detected − chart time: mean +8.5 ms, p95 12.0 ms, max 19.8 ms.
  The detector's bias on single notes is +0.3 to +8.5 ms (gambang mean 2.0, bonang 2.9, saron 1.3, siter 3.3).
- **Typical Sedang round** (hits at the player's own times): 109 / 115 onsets found against the scheduled hit times, max
  16.6 ms.
- **Full mixes**: 0 clipped samples, peak −4.5 dBFS, at most 10 voices sounding (cap 24).

## 9. Out-of-scope observations

- **Bumper scene 5 and axe at 600 ms.** In 1 of 18 runs the measurement landed on the NEXT scene (community: "Event",
  "Anggota", the member count), still fading in, with blended colours. Only the game scene got the quick entrance; the
  other bumper scenes keep the ~1.1 s stagger.
- **Headless recording speed.** The `.webm` took 140 s of wall time for a 72 s song. The song clock is real time, so the
  game stays correct, but frames are sparse.
- **Phase 41's lint file list** is not in a comparable format; the next phase can compare names against
  `D:/dev-cache/tmp/phase-42/lint-files.txt` (50 files).
- **Leftover processes.** This phase's servers (branch :3101, `main` :3102, fake Supabase :54329) were stopped. The
  backend on :3002 was left running, as found.
- **Builds.** The branch's `.next` is now the local-auth build (the last build); rebuild in supabase mode before serving
  it again. The worktree `D:/dev-cache/tmp/phase-40/main-wt` is at `main` `8e8098d`, built in supabase mode.
- **Live drift not measured.** Real phones' touch-to-sound latency is not measured; `?debug=1` shows the clock source.
  A timing log like Egrang's could be added if players report lag.

## 10. Open questions

1. **Curator / musician (blocking before the game is presented as authoritative)**: check Cublak-Cublak Suweng's melody
   (written from memory, Do = C, 96 bpm) and lyrics (spelling variants listed), the origin and meaning texts, and the
   Sunan Giri wording ("sering dikaitkan…, belum dapat dipastikan"). Then fill "Dicek oleh" and set the status.
2. **What the content team must deliver per song** (exactly the `docs/lagu-daerah/FORMAT.md` checklist):
   - **Hak pakai jelas**: a traditional song without a living author, OR written permission from the author / rights
     holder (attached). Nothing is copied from a recording, arrangement or songbook; the melody is written out by the
     team.
   - **Persetujuan proyek**: who approved the song for the game, and the date.
   - **Asal**: written honestly; what is certain as fact, what is not as "sering dikaitkan dengan …".
   - **Pencipta**: "Tradisional / NN", or the author's name with permission.
   - **Sumber melodi**: a songbook (title, publisher, year, page), a musician, or "from memory".
   - **Melodi sudah dicek**: by a musician or curator who knows the song: name, role, date ("Dicek oleh").
   - **Lirik sudah dicek**: regional-language spelling, with the common variants listed.
   - **Makna**: in simple words, read by the curator.
   - **The submission text** itself: title, province (one of the five villages), Do = …, time signature, tempo, sections
     with `not:` / `lirik:` pairs, the order of sections. The automatic check must pass (the developers run it).
3. **Boss**: does the feel match the idea? The lanes as instruments, the suling guide, the karaoke line, the pendopo stage,
   Mode dengar. Should the song play three times, or once or twice?
4. **Lane instruments**: gambang, bonang, saron, siter (kendang = the beat, gong = section ends). Keep, or prefer other
   instruments per province once more songs arrive?
5. **Stars**: the thresholds come from the tuning (Sedang 60 / 82 / 91 %); adjust after the boss has played?
6. **Next songs**: which provinces' songs are cleared next, so the "Lagu segera hadir" cards can be filled?

## 11. Ready for next phase?

Yes. Nothing in the code blocks it. The curator / musician check of the melody (question 1) should happen before the game
is announced, and the content team can start preparing songs with FORMAT.md in parallel.
