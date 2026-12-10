# Phase 45: Sound design for Congklak and Gasing

> Step 0 (plan and cue sheets). The full report replaces this file at the end of the phase.

## Step 0: Plan

### What exists (read for this plan)

- `lib/audio/`: `core.ts` renders every sound offline into buffers (one self-contained function, also run in a Blob
  worker). `engine.ts` has the buses: music → lowpass → duck, sfx, voice → master → compressor → −1 dB trim. It also
  has a shared reverb and a voice pool that steals the oldest voice: 24 voices, 12 on touch devices (Phase 43).
  `context.ts` holds the one shared AudioContext. `session.ts` gives the status (starting / on / blocked / muted /
  unsupported); `wake()` inside a pointerdown resumes a suspended or "interrupted" context and replaces a closed one.
  `offline.ts` renders a cue sheet to a WAV.
- The other games: `use-galasin-sound.ts`, `use-egrang-sound.ts`, `use-engklek-sound.ts`, `use-dapur-sound.ts`,
  `use-lagu-sound.ts` and their `sound.ts` cue sheets. Each one has its own session, shares the mute key
  `np_sound_muted_v1` (muted = no AudioContext at all) and shows `SoundControls` 🔊/🔇 first in the play toolbar.
  "Mulai main" or a tap unlocks audio. A hidden tab or a pause suspends the context. A kendang / gamelan loop is
  scheduled a little ahead.
- Phase 43 phone rules (Lagu Daerah): wake on pointerdown (capture); resume on visibilitychange, pageshow and a
  `statechange` to "interrupted" / "suspended" while visible; the touch voice cap is 12, oldest stolen first; every
  node of a finished voice is disconnected.
- Congklak today: `applyMove()` returns ordered events (`pickup`, `sow`, `relay`, `capture`, `extra-turn`, `turn-end`,
  `sweep`, `game-over`). `CongklakGame.step()` shows one event per timer tick (`eventDelayMs`: Normal 230 ms, Cepat
  90 ms per seed, faster after 40 seeds; 0 for "Tanpa animasi" and reduced motion). "Lewati animasi" jumps to the end.
  Illegal holes are `aria-disabled`, and a tap on them does nothing. Sound: only the Phase 43 end gong
  (`useMatchEndSound`, every tap wakes audio, no toggle).
- Gasing today: `physics.ts` emits `throw`, `land` (strength 1.9 to 3.7, measured), `hit` (impact 0.28 to 2.6, median
  1.5), `stop` and `out`. Spin is up to about 140 rad/s and a round lasts 6 to 8 s. `GasingArena` runs a 120 Hz
  fixed-step loop and draws the live aim (drag power or keyboard power). There is no countdown. `lib/games/gasing/sound.ts`
  is a silent `cueSound()` stub. The end gong comes from `useMatchEndSound`.

### Architecture

1. **Engine** (`lib/audio/engine.ts`, small and backward compatible):
   - `PlayOptions.loop`: a looping buffer, which sounds until it is stopped.
   - `sustain`: a voice the pool steals last; loops are always sustained.
   - `Voice.panner`, so a sustained voice can be panned live.
   - `engine.stop(voice, ms, at?)`.
   - A `played` counter for the WAV stats.
   - Nothing changes for the existing games.
2. **New synthesized sounds** in `core.ts`. All are rendered by the same core; no files and no samples.
   - `biji`: a small wooden "tok". `hz` sets the pitch; `v` is one of 3 timbre variants.
   - `dug`: a deep, round wooden knock (a seed into a store).
   - `rattle`: seeds rattling in a hand. `v` sets the density (1 to 5); `v` 6 is the capture sweep.
   - `dengung`: the gasing hum, a SEAMLESS loop (whole-number Hz partials over 2 s, with a slow beat and a tremolo).
   - `tali`: rope creak under tension, a seamless 1 s loop.
   - `kayu`: wood-on-wood "tak". `v` 0 / 1 / 2 runs from dull to bright.
   - `ooh`: a small crowd's "ooh".
   - `clatter`: a top tipping over and rattling to rest.
   - Reused sounds: `dang`, `tak`, `bonang`, `saron`, `gambang`, `gong`, `chime`, `whoosh`, `thud`, `dust`, `slide`,
     `bamboo` (kentongan), `sparkle` and `tap`.
3. **Slendro-like scale** in `lib/audio/pitch.ts`: 5 equal steps of 240 cents on the shared tonic 293.66 Hz
   (`slendroStep(n, octave)`). The steps in octave 0 are 293.7, 337.3, 387.5, 445.1 and 511.3 Hz; steps 5 to 8 are
   587.3, 674.6, 775.0 and 890.2 Hz. Congklak's tok and its music use it. Gasing keeps pelog bem, like the other games.
4. **Pure cue sheets**: `lib/games/congklak/sound.ts` and `lib/games/gasing/sound.ts`, with tables like the ones below.
   They hold event → sounds, gains, pitch walk, hum mapping, music patterns and the sound list. They are tested
   directly.
5. **Framework-free players** that drive the engine: `lib/games/congklak/sound-player.ts` and
   `lib/games/gasing/sound-player.ts`.
   - Every method takes the context time `at` last, so live play and the offline WAV run the same code.
   - Gasing: ONE sustained `dengung` voice per top. It starts at landing. Its rate, gain and pan change only with
     `setTargetAtTime`, at most every 50 ms (never a node per frame). It stops on `stop`, `out`, a new round, a pause
     teardown, mute or unmount.
6. **One controller** (`lib/games/game-sound.ts`, framework-free and testable with injected session deps):
   - It owns the session and the music pump (100 ms interval, 0.4 s lookahead, on the audio clock).
   - Pause: it suspends the context at once and resumes on "Lanjut". A hidden tab does not resume a paused game.
   - Wake: pointerdown (capture) wakes audio, except while paused.
   - Resume: on visibilitychange, pageshow and a statechange to "interrupted" / "suspended".
   - Mute: it stops all voices.
   - `?debug=1`: it records player calls, so `renderWav()` replays one match offline.
   - Thin hooks: `use-congklak-sound.ts` and `use-gasing-sound.ts`.
7. **Toggle**: `SoundControls` first in each game's play toolbar, as in Galasin / Engklek / Dapur Rasa / Lagu Daerah.
   It is 44 px, `aria-pressed`, labelled "Suara", keyboard reachable and uses the shared mute key.
   - `useMatchEndSound` and its "any tap turns sound on" behaviour are removed. The end gong and phrase
     (`lib/games/end-sound.ts`, unchanged) now play through each game's own session.
   - Sound follows the saved preference: with no choice saved it is on (as in every game). The first tap only unlocks
     the audio context; it never changes the choice.
8. **Reduced motion** changes visuals only. With "Tanpa animasi" or reduced motion, Congklak still plays a compressed
   version of the move (see the table).

### Congklak cue sheet

Gain is the cue's linear gain before the bus (sfx 0.8, music 0.42). "Max" is the most voices of that kind sounding at
once.

| Event | Sound | Gain | Max |
|---|---|---|---|
| Seed into a small hole (`sow`), on the animation tick | `biji` tok, slendro pitch walk (below), seeded variant 0–2, seeded gain ±8 %; cut to `min(0.28 s, 1.6 × step)` | 0.30 | 2 (Normal) / 3 (Cepat) |
| Pick up a hole (`pickup`, `relay`) | `rattle` density `v` by count (1 / 2–3 / 4–6 / 7–11 / 12+), 0.17 to 0.45 s | 0.26 | 1 |
| Seed into the mover's own store (`sow` into a store) | `dug` + `chime` (slendro step 4, octave 1; cut to 1.2 s) | 0.40 + 0.08 | 1 + 1 |
| Capture "Tembak!" (`capture`) | `dang` kendang + `rattle` sweep (v 6, 0.6 s, from +80 ms); music ducked to 50 % for 0.7 s | 0.42 + 0.28 | 1 + 1 |
| Extra turn "Main lagi!" (`extra-turn`) | `bonang` slendro step 7 (775 Hz), cut to 1.4 s; music ducked to 70 % | 0.28 | 1 |
| Turn to player 1 (Kamu) (`turn-end`, next 0) | `gambang` two notes rising, slendro steps 1 → 3, octave −1 (169 → 223 Hz), 0.17 s apart | 0.17 | 2 |
| Turn to player 2 / computer (`turn-end`, next 1) | `gambang` two notes falling, steps 3 → 1, octave −1 | 0.15 | 2 |
| End of game sweep (`sweep`) | `rattle` sweep + `dug` | 0.24 + 0.30 | 2 |
| Invalid tap (empty hole, other side, a hole while not your turn) | `tap` at rate 0.55 (dull, low), at most one per 180 ms | 0.16 | 1 |
| Game over | existing gong + end phrase (`matchEndSounds`), music fades 0.6 s | unchanged | 4 |

- **Pitch walk**: n is the pit's ring position counted from the mover's first hole, so the mover's holes are 0–6, the
  store is 7 and the other side's holes are 8–14. The step is n for n ≤ 6, otherwise ((n − 2) mod 5) + 2. The tok climbs
  293.7 → 674.6 Hz along the mover's row, and past the store it continues one octave down (n 7 → step 2). The wrap is
  always by an octave, never a jump to a far note, and never above 675 Hz (partials stay under about 2.7 kHz).
- **Compressed move** ("Tanpa animasi", reduced motion, or "Lewati animasi" for the rest of a move):
  - the pickup rattle;
  - at most 8 toks 45 ms apart (the last 8 sow events);
  - then the move's capture, store, extra-turn and turn cues, in order.
- **Music**: calm and slow, 63 bpm, a 16-beat slendro balungan on soft gambang (gain 0.10), a low bonang every 4 beats
  (0.08, cut to 1.4 s) and a soft gong at each cycle's start (0.16). On the music bus, during play only, about 3 voices.
- Typical peak voices: music 3, toks 2 to 3, rattle 1, store 2. Target ≤ 8; checked by test and in the offline render.

### Gasing cue sheet

| Event | Sound | Gain | Max |
|---|---|---|---|
| Wind-up (pointer drag or Space charge, while aiming) | `tali` creak loop, ONE sustained voice: rate 0.75 + 0.6·power, gain 0.03 + 0.14·power, `setTargetAtTime` τ 40 ms, at most every 50 ms; fades out 60 ms on release or cancel | ≤ 0.17 | 1 |
| Throw (player or computer) | `whoosh` (0.45 s, falling), rate 0.85 + 0.3·power, power from the flight time | 0.12 + 0.2·power | 1 |
| Perfect release | `sparkle` (pelog bem 5, 7, 9) | 0.10 | 1 |
| Landing | `thud` (light) + `dust` (0.35 s, +20 ms), panned by x on desktop; strength 1.9–3.7 → gain | 0.16–0.26 + 0.08 | 2 |
| Spinning | `dengung` loop, ONE voice per top from landing: rate 0.5 + 0.7·(spin / 140), gain 0.2·(spin / 140)^0.6. Wobble: rate × (1 + 0.04·tilt·sin precession), gain × (1 − 0.3·tilt·(½ + ½ sin precession)). Pan 0.7·x (desktop only; phones mono, no panner). Updates by `setTargetAtTime` τ 60 ms, ≤ every 50 ms | ≤ 0.2 | 2 |
| Collision | `kayu`: v 0 below impact 0.8, v 1 below 1.6, v 2 above; gain 0.14 + 0.3·min(1, impact / 2.5); panned by x | 0.14–0.44 | 1–2 |
| Strong collision (impact ≥ 1.6) | crowd `ooh` (+120 ms), at most once per 4 s; music ducked to 50 % for 0.8 s | 0.20 | 1 |
| Tipping over (`stop`) | hum fades over 120 ms, then `clatter` | 0.30 | 1 |
| Leaving the arena (`out`) | hum fades over 100 ms; `slide` scrape (0.4 s) + `thud` (+250 ms) | 0.24 + 0.22 | 2 |
| Round start (no countdown exists: the start of each round) | `bamboo` kentongan, two taps 0.2 s apart | 0.18 | 1 |
| Round decided (not the last) | one `saron` note (player won the round, pelog bem 7), `bonang` (lost, bem 2) or `bonang` bem 4 (draw) | 0.16 | 1 |
| Match over | existing gong + end phrase; music fades 0.6 s | unchanged | 4 |

- **Music**: livelier, 104 bpm, 16-beat cycle in pelog bem.
  - Saron balungan on beats 2, 4, 6, 8 (gain 0.09, cut to 1.0 s) and a soft gong at the cycle's start (0.15).
  - The kendang follows the match intensity: 0 = nobody spinning (dang on 1 and 5); 1 = a top spinning (+ tak on 3
    and 7); 2 = both spinning or a hit within 3 s (+ tak off-beats).
- Typical peak voices: hums 2, music 3 to 4, hit 2, landing 2. Target ≤ 10; checked by test and in the offline render.

### Mix and safety rules

- Master peak ≤ −3 dBFS and 0 clipped samples in both offline renders; gains are lowered if not.
- Voice targets: Congklak ≤ 8, Gasing ≤ 10, both under the touch cap of 12. Sustained voices (hums, creak) are stolen
  last.
- **Pause**: the pause sheet (and in Gasing also the rules / about sheets) suspends the context at once, so everything
  stops on the spot. "Lanjut" resumes it, and the hums go on where they were.
- **Leaving**: a hidden tab suspends the context. Leaving the page stops every voice (hums included) and closes the
  session. Mute stops the hums and the creak at once.

### Files to touch (frontend)

- New: `lib/games/game-sound.ts`, `lib/games/congklak/sound.ts`, `lib/games/congklak/sound-player.ts`,
  `lib/games/gasing/sound-player.ts`, `components/games/congklak/use-congklak-sound.ts`,
  `components/games/gasing/use-gasing-sound.ts`, `lib/audio/replay.ts` (offline replay of recorded calls), and tests
  `tests/games/congklak-sound.test.ts`, `tests/games/gasing-sound.test.ts`, `tests/games/game-sound.test.ts`.
- Changed: `lib/audio/core.ts`, `engine.ts`, `pitch.ts`, `offline.ts`, `lib/games/gasing/sound.ts` (the stub becomes
  the cue sheet), `components/games/congklak/CongklakGame.tsx`, `CongklakBoard.tsx` (`onInvalid`),
  `components/games/gasing/GasingGame.tsx`, `GasingArena.tsx`, `tests/games/end-sound.test.ts`, and
  `tests/audio/engine.test.ts` (loop and sustain).
- Deleted: `components/games/shared/use-match-end-sound.ts` (replaced by the games' own sessions).
- Docs: `CLAUDE.md` in both repos, this report.

### Verification plan

- `pnpm test` (new tests listed in the prompt), tsc, lint against the Phase 44 baseline (32 errors / 61 warnings, 49
  files), both production builds.
- Offline WAVs of one full match per game (`?debug=1` `renderWav()`): length, cue count, peak, RMS, clipped samples and
  max voices.
- Scripted runs (phone 390x844 touch, CPU 6x; desktop):
  - the toggle persists across games;
  - sounds start for each listed event;
  - the pause sheet silences everything;
  - the context is suspended at start and unlocked by the first tap;
  - 0 page errors.
- axe on start, play and end screens with the toggle: light and dark, three viewports.
- Interleaved perf A/B against `main` (frame time while sowing and during a 2-top spin), and JS transfer per page.
