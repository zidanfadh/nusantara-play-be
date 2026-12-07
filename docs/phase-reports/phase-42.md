# Phase 42: Lagu Daerah (a rhythm mini game, data-driven songs; first song Cublak-Cublak Suweng) + small follow-ups

> Step 0 (plan and baseline). The full report replaces this file at the end of the phase.

## Step 0: preconditions

- Both repos: `main` = `origin/main` after `git fetch` (0 / 0). Every `phase-*` branch, local and remote (01 to 41),
  is an ancestor of `origin/main`. Next free number: **42**. Branch `phase-42-lagu-daerah` in both repos from `main`
  (frontend `8e8098d`, backend `a4c194d`).
- Disk before: C: 7.9 GB free, D: 335 GB free.
- The A/B worktree `D:/dev-cache/tmp/phase-40/main-wt` is at `12c9c44` (Phase 40's merge); it is moved to `main`
  `8e8098d` and rebuilt (supabase mode) before any A/B.

## Step 0: song search (read-only)

- Local dev database `nusantara_play_dev`, inside `BEGIN READ ONLY … ROLLBACK`: 11 PROT records (`jenis` is only
  `PERMAINAN_RAKYAT` or `OLAHRAGA_TRADISIONAL`; there is no song type). Names matched on lagu / tembang / dolanan /
  cublak / suweng / kidung / nyanyi / lir-ilir / gundul / jamuran / macapat / gamelan / syair / pantun; descriptions and
  "cara bermain" on lagu / tembang / dolanan / cublak / suweng / kidung / nyanyi / bernyanyi / syair. **No record
  matched.** Only names, provinces and status were selected; no personal data.
- `lib/prot`, the frontend and backend code and docs: no lagu daerah, tembang or dolanan data.
- So the song's "Tentang lagu" card states only what is widely known, with every uncertain point marked (attribution
  to Sunan Giri "sering dikaitkan, belum pasti"; the melody "ditulis dari ingatan, perlu dicek pemusik/kurator").

## Plan

### Step 1: song format and the first song (frontend `lib/games/lagu-daerah/`)

- `types.ts`: `SongSource` (what a song file holds: metadata + the not angka text) and `Song` (parsed: notes, sections,
  bars).
- `notangka.ts`: parser from a not angka text block to the note list. Tokens are space-separated beats: `1`–`7`, a dot
  BEFORE a digit lowers an octave (`.5`), a dot AFTER raises it (`1.`, also `1'`), `.` alone a rest, `-` holds the
  previous note one more beat, `[3 5]` two (or more) notes sharing one beat (the "garis paro"), `|` bar lines (checked
  against the time signature). Lyrics: syllables separated by spaces and hyphens (`Cu-blak cu-blak su-weng`), `_`
  for a melisma (no new syllable), aligned one syllable per sung note. Errors in Indonesian with line and column.
- `schema.ts`: validates a song file (title, province, tempo 40–200, time signature, key "Do = X", sections, metadata:
  origin note, pencipta, melody source, curator status from a fixed list, the "perlu dicek" note). A test validates every
  song in `songs/`.
- `songs/cublak-cublak-suweng.ts` (written from memory, no recording or arrangement fetched; marked "melodi perlu dicek
  oleh pemusik/kurator", curator status "menunggu tinjauan"), `songs/index.ts` (the catalogue; the four other enterable
  provinces have NO song entry, only a "Lagu segera hadir" card in the UI).
- `docs/lagu-daerah/FORMAT.md` (frontend, Indonesian): the format, a worked example, the checklist (rights, origin, who
  checked the melody).

### Step 2: rhythm engine (pure, deterministic)

- `chart.ts`: chart from the melody. Mudah 2 lanes (mostly notes on strong beats, minimum gap), Sedang 3 lanes (most
  notes, very fast pairs thinned), Sulit 4 lanes (all notes, long notes become holds). Lanes follow the melodic contour
  (higher pitch → further right, a step up/down moves at least one lane when possible, repeated pitch = same lane),
  `laneOverrides` per song and difficulty. Mode dengar: one lane, every beat.
- `rules.ts` (every number): windows Pas / Bagus / Meleset, scores, combo, accuracy weights, the Semangat meter per
  difficulty (Mudah never ends early; Sedang/Sulit end at 0, "Coba lagi"), stars.
- `engine.ts`: song time in, inputs with their own song time, judgements, holds, combo, score, accuracy, meter, events.
- `clock.ts`: the song clock on the AudioContext (song time ↔ context time as heard; pause / resume re-anchor; visuals
  read the same clock; a performance.now() clock when sound is off).
- `calibration.ts`: tap-along offset per device (median, spread limit, clamp), stored in the game's settings; default
  touch +30 ms, mouse / keyboard 0 (as Egrang Batok).
- `sim-player.ts`: documented timing-error model per input type (bias, spread, lapses, lapse streaks, wrong lane,
  early hold release); targets: Sedang 85–92 % accuracy and ~85 % of runs finish; Sulit 70–80 %.
- `sound.ts`: lane instruments (gambang, bonang, saron, siter) play the note's pitch; a soft suling guide plays every
  sung note and fades out when the player hits it (a missed note is still heard); kendang backing; a gong at section
  ends; the offline cue sheet. New synthesized sounds in `lib/audio/core.ts`: `gambang`, `suling`, `clap`.

### Step 3: UI and art

- `app/main/lagu-daerah/page.tsx`, `components/games/lagu-daerah/`: song select by province (Jawa Tengah playable,
  the other four "Lagu segera hadir"), the stage (shared province backdrop + a pendopo, the player in the province's
  costume playing and singing, audience clapping on the beat), the lanes with the instruments drawn in code, the karaoke
  line (lyrics on/off), juice (sparkles, lane flash, combo pop, gong; reduced motion: no shake, fewer particles), lane
  buttons ≥ 44 px, keys D F J K / 1–4, Space / P / Esc pause, a hidden tab pauses, "Mode dengar" (one big button, live
  region), the 3-step tutorial (Lihat jalur, Ketuk saat pas, Kalibrasi), the calibration sheet, the end screen with
  "Tentang lagu". `?provinsi=`, `?from=`, `?debug=1` (autoplay, fps, `renderWav`).

### Step 4: integration and follow-ups

- `/main` card, `lib/games/links.ts` (`lagu-daerah`, `provinsi=`, allowlist), the bumper's game scene (seven buttons,
  ≥ 44 px, tidy rows; its fade-in settles within 600 ms).
- Villages: no new spot. The Jawa Tengah village's 2d tier and the screen-reader list get a "Lagu Daerah" link: both
  lists already render plain `<Link prefetch={false}>` (no prefetch cost), so it is added there as a link-only entry
  (no 3D spot, no prompt).
- Engklek: ArrowUp / ArrowDown change the keyboard power stepwise (Enter throws with it); hold-Space cycling stays.
- CLAUDE.md: the Gasing / Congklak JS budget +19 KB over pre-Phase-40 is accepted (two provinces shown).

### Step 5: verification

`pnpm test`, `tsc`, lint against the baseline (32 errors, 61 warnings), `check:jelajah`, both production builds; parser,
chart, judgement, clock and calibration tests; axe (new and changed pages and sheets, light / dark, 390x844, 844x390,
1440x900); scripted interaction (tutorial, calibration, a full Sedang song by the sim player, a miss streak, Mode dengar,
pause / resume, end screen, "segera hadir" cards not playable, 0 page errors); offline WAV timing (scheduled hit sounds
vs chart times, max drift, clipping, voices); tuning tables; interleaved A/B (games list, bumper) after rebuilding the
`main` worktree; JS table; screenshots and a `.webm` in `D:/dev-cache/screens/phase-42/`.

### Step 6: report and CLAUDE.md (both repos, shared sections identical).

## Baseline

From `main` (= the Phase 41 final state): `pnpm test` 150 files / 2,133 tests passed; `pnpm lint` 32 errors, 61
warnings in the same 50 files; `tsc` clean. Re-run on the new branch before any change: `pnpm test` exit 0, 150 files, 2,133
passed (identical).
