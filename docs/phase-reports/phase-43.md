# Phase 43: Playtest fixes from the boss (Lagu Daerah on phones, back buttons in every game, Engklek onboarding, Dapur Rasa Sulit)

> Step 0 (plan and reproduction). The full report replaces this file at the end of the phase.

## Step 0: preconditions

- Both repos: `main` = `origin/main` (0 / 0 after `git fetch`); no `phase-*` branch, local or remote, is missing from
  `origin/main`. Branches `phase-43-playtest-fixes` created from `main` (frontend `93c791a`, backend `e2c7541`).
- Free space before: C: 13 GB, D: 334 GB.
- `nusantara-play-fe/docs/lagu-daerah/submissions/cublak-cublak-suweng.txt` does **not** exist: the melody stays as it is,
  with its "melodi perlu dicek" mark (A4).
- The `main` worktree (`D:/dev-cache/tmp/phase-40/main-wt`) was moved to `origin/main` `93c791a`, reinstalled and
  rebuilt; it serves on :3102 for the reproduction and every later A/B.

## Step 0: reproduction (Lagu Daerah, phone conditions)

Harness (scratch, `D:/dev-cache/tmp/phase-43/scripts/`): headless Chrome, 390x844 dpr 3, touch, CPU 6×, the local
production build of `main`, production aborted. An init script (`phone-audio.js`) gives the real AudioContext the
conditions a phone has: a context that starts suspended and only resumes during user activation (`resume()` stays
pending otherwise, as in Chrome), output timestamps that stall after a resume, `getOutputTimestamp` missing or returning
0, iOS "interrupted" mid-song, 44.1 kHz with 40 / 300 ms latencies, a hidden tab. It counts buffer sources started.

| Scenario (Mudah unless noted) | What happened on `main` |
|---|---|
| Context running at load (the laptop case) | Normal: song on the audio clock, 59 sources in 14 s. |
| Context suspended at load, started by the "Mulai main" tap (every iPhone; Android opened from a chat link) — also with stalled / zero / missing timestamps, 44.1 kHz, 300 ms latency, interruption | **The whole first song is silent: 1 source started in 22 s** (the silent unlock buffer). The clock runs on audio time; no note, guide, backing or tap sound plays. |
| Same, then the song ends ("Coba lagi" on Sedang) and "Main lagi" | The second song has sound (21 sources) — "Main lagi" itself works. |
| Context suspended at load, **75 s on the select screen**, "Mulai main", then restart mid-song | **The restarted song is over on its first frame**: song clock 75.18 s, all 48 notes "Meleset", "Lagu selesai!" (A1). Every further restart does the same. |
| Song paused by a hidden tab (20 s), visible again, "Lanjut" | **The song freezes for ~20 s** (silent, nothing moves): the resume anchor lands 21.75 s ahead of the audio clock. No shim needed: real Chrome. |
| iOS "interrupted" 6 s into the song (no resume) | The song runs on silently (notes all missed) while the context is frozen. |

Long tasks on the phone profile (Sedang, typical player, 20 s windows, `main`): 6.0 and 2.25 per 5 s (max 98 ms).

### Causes found (each confirmed by the runs above)

1. **A2 "no sound at all" (and the silent first song on Mudah):** the buffer store renders only sounds that were
   requested. Lagu Daerah requests its song's sounds in `prepare()` (when the song mounts), but only if the engine is
   already live, and in the session's `turnOn()` (inside the "Mulai main" tap), which runs BEFORE the song mounts, when the
   sound list is still empty (or still the previous mode's list: a different difficulty has other instruments). On a
   phone the context cannot start at page load, so it goes live after `prepare()`: nothing is ever rendered and every
   `play()` returns null. On the laptop the context starts at load, so `prepare()` finds a live engine. It depends on
   how the page was reached, hence "sometimes", and "fine on the laptop". Sedang / Sulit (another mode after a first
   song) also miss the new lanes' instruments.
2. **A1 "Lagu selesai!" at once, "Main lagi" not working:** when a song mounts while sound is already on, `g.pause(false)`
   anchors the clock with `srcAt()`, which returns AUDIO time, while `g.kind` still says `'perf'`. The next frame's
   `syncSource()` "rebases" it from performance time to audio time and moves the song forward by
   (performance.now() − audio time), i.e. by how long the page was open before the context first ran. On the laptop that is
   about 0; on a phone it is the time spent on the select screen before the first tap. Over 67.5 s (the song), the first
   frame is past the end: Mudah ends "Lagu selesai!" (it cannot fail), Sedang / Sulit "Coba lagi". Every later start on
   that page ("Main lagi", the restart button, "Pilih lagu" → "Mulai main") repeats it, so "Main lagi does not work".
   The end condition only checks the song time, never that the song actually progressed.
3. **Freezes after the background / an interruption:** `heard()` extrapolates `getOutputTimestamp()` with wall time. While
   the context is suspended or interrupted that pair is frozen (and stays the pre-suspension pair right after a resume),
   so the clock reads a time the context never reaches: a resume anchored then lands seconds ahead (the song freezes
   silently for as long as the tab was hidden), and a song that keeps running while the context is frozen plays silently
   and then jumps back. Nothing checks that the context is running and its time advancing.
4. **A3 taps "sometimes late, sometimes not":** (a) on the first song no tap sound plays at all (cause 1); (b) a hit's sound
   is played when the pointerdown HANDLER runs, so a main-thread long task (2 to 6 per 5 s on the phone profile, up to
   98 ms) delays it; (c) `onClick` also exists on the pads (screen-reader activation, `detail === 0` only — not a cause).
   The judging itself already uses the event's own timestamp.
5. Engine leak noticed on the way (not a cause of silence in the runs): every music voice connects the shared "bend"
   ConstantSource to its `playbackRate` and never disconnects it, and the panner and reverb-send nodes are not
   disconnected when a voice ends; on a phone's audio thread the graph keeps growing over a song.

## Plan

- **Step 1 (Lagu Daerah).** A pure audio-clock guard (`lib/games/lagu-daerah/audio-clock.ts`): the song clock may run on
  audio time only while the context is `running` AND its `currentTime` advanced in the last ~100 ms; the heard time is
  taken from the output timestamp only when it agrees with `currentTime` (else `currentTime` − latency); a clock source
  change rebases with times on the SAME source (fixes cause 2); the song time never moves by more than the real time
  elapsed plus a small tolerance (no jump forward), and the end needs the song to have progressed on a running clock.
  Start: wait for a running, advancing context, else "Ketuk untuk mulai suara" (the next tap resumes inside the gesture).
  `prepare()` always requests the sounds, also before the engine is live (cause 1). A full reset per song (engine, clock,
  chart cursor, scheduled nodes, finished flags). Audio on phones: unlock on the first `pointerdown`, re-resume on
  `visibilitychange` / `pageshow` / `statechange` ("interrupted"), a single shared context recreated if closed, look-ahead
  batches, a lower voice cap on touch devices (12, oldest first), every node disconnected when its voice ends, fewer
  layers on low tiers, and an audio health check (500 ms without progress while playing → pause with "Suara terhenti —
  ketuk untuk lanjut"). Taps: `pointerdown` only, `touch-action: none`, timestamp → audio clock, output / base latency in
  the offset, a first-time calibration suggestion on touch devices, fewer long tasks (no per-frame React state, no layout
  reads in the loop, cached lyric layout, pooled particles). `?debug=1` diagnostics panel with "Salin info". Regression
  tests with a fake AudioContext (suspended, stalled, interrupted, closed). A4: no submission file → no melody change.
- **Step 2 (all seven games).** One `GameBackLink` (components/games/shared/): top-left, ≥ 44 px, "← Semua game" (/main)
  or "← Kembali ke desa" / "Kembali ke peta" (the allowlisted `from=`; then "Semua game" in the menu too); during play it
  pauses and opens a sheet "Lanjut" / "Main ulang" / "Keluar ke daftar game"; no history entry per round.
- **Step 3 (Engklek).** A guided first turn (animated hand on the gacuk, the right button glows with a hint before each
  hop; mistakes there are explained and retried, never counted), remembered in the settings, replayable from "Cara
  bermain"; the tutorial's last step leads into it. Hints: Mudah always glows, Sedang after 2 s, Sulit never; a text line
  always says what the next row needs. Easier: 5 / 4 / 3 Meleset, auto "Ambil" on Mudah, balance window +20 % / +10 %,
  aim guide full / medium. Retune with the simulated player (Mudah all 9 in ~75 %, Sedang median 7–8 boxes, Sulit kept).
- **Step 4 (Dapur Rasa).** Sulit: two plates (choose by tap / drag / Tab / Q; outlined, "Piring 1 / Piring 2") and three
  stoves (the province's methods + a second stove of the main method; keys 8 / 9 / 0); layout checks at 44 px; retune
  Sulit with a two-plate simulated player; new Sulit stars. Time-up: a synthesized gong + kentongan / whistle and a
  full-width "Waktu habis!" banner for ~1.2 s (reduced motion: fade only). List the other games' end moments.
- **Steps 5 and 6.** Tests, tsc, lint against the Phase 42 file list, check:jelajah, both builds; scripted runs on the
  phone profile (incl. the forced-suspended start); axe; timing and long tasks before / after; screenshots and clips on
  D:; CLAUDE.md in both repos; the full report with the boss's phone checklist.
