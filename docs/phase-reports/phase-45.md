# Phase 45: Sound design for Congklak and Gasing

## 1. Summary

Congklak and Gasing now have full in-game sound and music, like the other games. Every sound is synthesized with
`lib/audio`: no recordings, no samples, no new dependency.

- **Congklak** plays:
  - a small wooden tok for every seed, timed with the animation, on a slendro-like pitch walk;
  - rattles when seeds are picked up, a deeper knock for the store;
  - a kendang and a seed sweep on a capture, a bonang on an extra turn, and a soft two-note figure when the turn
    passes;
  - a calm 63 bpm gamelan loop.
- **Gasing** plays:
  - a rope creak that follows the wind-up, then the throw and the landing;
  - one hum per spinning top, which drops and wobbles as the top slows;
  - wood hits, with a crowd "ooh" on strong hits;
  - the clatter of a falling top and the scrape of one leaving the ring;
  - a kentongan at the start of each round;
  - a livelier 104 bpm loop whose kendang follows the action.

Both games have the 🔊/🔇 toggle in the same place as the other games. The old "any tap turns sound on" behaviour is
gone: the first tap only unlocks audio and never overrides the saved choice. The pause sheet, a hidden tab or leaving
the page silences everything at once.

The mix stays under its limits in offline renders of whole matches: peak −5.5 dBFS or lower, 0 clipped samples, at most
8 voices in Congklak and 9 in Gasing. **The phase is complete.** The sound has not yet been heard by a person: section
7 lists what to listen for.

## 2. Git

Nothing pushed.

**nusantara-play-fe**: branch `phase-45-congklak-gasing-sound` from `main` 29be3ac.
- 58a6917 feat(congklak): in-game sound, music and sound toggle (Phase 45 step 1)
- 7849b20 feat(gasing): in-game sound, hums, music and sound toggle (Phase 45 step 2)
- deb7a82 test(games): Phase 45 sound tests; per-game voice cap steals enough voices
- d057da6 docs: Phase 45 Congklak and Gasing sound (cue sheets, toggle rule)

`git diff --stat 29be3ac`:

```
 CLAUDE.md                                       |  98 +++++++++-
 components/games/congklak/CongklakBoard.tsx     |   9 +-
 components/games/congklak/CongklakGame.tsx      |  38 +++-
 components/games/congklak/use-congklak-sound.ts |  23 +++
 components/games/gasing/GasingArena.tsx         | 105 +++++++---
 components/games/gasing/GasingGame.tsx          |   6 +
 components/games/gasing/use-gasing-sound.ts     |  33 ++++
 components/games/shared/use-game-sound.ts       |  75 +++++++
 components/games/shared/use-match-end-sound.ts  |  73 -------
 lib/audio/core.ts                               | 239 ++++++++++++++++++++++-
 lib/audio/engine.ts                             |  35 +++-
 lib/audio/pitch.ts                              |  16 ++
 lib/audio/replay.ts                             |  88 +++++++++
 lib/audio/session.ts                            |   3 +-
 lib/games/congklak/sound-player.ts              | 114 +++++++++++
 lib/games/congklak/sound.ts                     | 164 ++++++++++++++++
 lib/games/end-sound.ts                          |   4 +-
 lib/games/game-sound.ts                         | 247 ++++++++++++++++++++++++
 lib/games/gasing/sound-player.ts                | 210 ++++++++++++++++++++
 lib/games/gasing/sound.ts                       | 193 +++++++++++++++---
 lib/games/sound-kit.ts                          | 123 ++++++++++++
 tests/audio/engine.test.ts                      |  19 ++
 tests/games/congklak-sound.test.ts              | 158 +++++++++++++++
 tests/games/end-sound.test.ts                   |  10 +-
 tests/games/game-sound.test.ts                  | 195 +++++++++++++++++++
 tests/games/gasing-sound.test.ts                | 152 +++++++++++++++
 26 files changed, 2286 insertions(+), 144 deletions(-)
```

**nusantara-play-be**: branch `phase-45-congklak-gasing-sound` from `main` 5d3acfd.
- 92384a0 docs: Phase 45 step 0 (plan and cue sheets for Congklak and Gasing sound)
- the final commit "docs: Phase 45 report and CLAUDE.md" (see the hand-over message)

Diff against 5d3acfd: `CLAUDE.md` (+20) and `docs/phase-reports/phase-45.md` (this file).

## 3. Changes

Frontend (all paths in `nusantara-play-fe`).

### Audio engine (`lib/audio/`)

| File | Status | Why |
|---|---|---|
| `lib/audio/engine.ts` | modified | `loop` (a looping voice until `stop`), `sustain` (stolen last), `Voice.panner`, `engine.stop(voice, ms, at)`, `played` counter; stealing prefers short voices. Existing games unchanged. |
| `lib/audio/core.ts` | modified | New synthesized sounds: `biji`, `dug`, `rattle`, `dengung` (seamless hum loop), `tali` (rope creak loop), `kayu`, `ooh`, `clatter`. |
| `lib/audio/pitch.ts` | modified | `SLENDRO_CENTS`, `slendroStep(n, octave)`. |
| `lib/audio/session.ts` | modified | `toggle()` now mutes while the status is "starting" (it used to turn sound on). |
| `lib/audio/replay.ts` | new | Offline replay of recorded player calls → WAV and stats (cues, peak voices, peak / RMS dBFS, clipped samples). |

### Shared game sound layer (`lib/games/`)

| File | Status | Why |
|---|---|---|
| `lib/games/sound-kit.ts` | new | `GameSound`, `playGameSound`, `playCapped` (per-game voice cap), `duckMusic`, `glideParam`, `createMusicLoop` (audio clock), `seededRandom`. |
| `lib/games/game-sound.ts` | new | Framework-free controller. It handles the saved choice, unlock, pause, a hidden tab / pageshow / "interrupted", the music pump, `stopAll`, the `?debug=1` call record and dispose. |
| `lib/games/end-sound.ts` | modified | Doc comment only: the phrase is now played by each game's player. |

### Congklak

| File | Status | Why |
|---|---|---|
| `lib/games/congklak/sound.ts` | new | THE Congklak cue sheet: events, pitch walk, rattle sizes, compressed move, music, sound list, voice cap 8. |
| `lib/games/congklak/sound-player.ts` | new | Plays the cue sheet: `event`, `summary`, `invalid`, `music`, `musicStop`, `end`, `stopAll`. |
| `components/games/congklak/use-congklak-sound.ts` | new | Thin hook; debug hook `__nlCongklakAudio`. |
| `components/games/congklak/CongklakGame.tsx` | modified | Toggle first in the toolbar. Sound per animation step, the compressed move, the end phrase, music on during play, pause on the sheets. |
| `components/games/congklak/CongklakBoard.tsx` | modified | `onInvalid` for a tap on an unplayable hole during the player's turn. |

### Gasing

| File | Status | Why |
|---|---|---|
| `lib/games/gasing/sound.ts` | rewritten | THE Gasing cue sheet (it was the silent `cueSound()` stub): wind-up, throw, landing, hum, hits, ooh, stop, out, round cues, music by intensity, voice cap 10. |
| `lib/games/gasing/sound-player.ts` | new | Plays the cue sheet. One looping voice for the rope and one per top, updated at most every 50 ms; stereo only on desktop. |
| `components/games/gasing/use-gasing-sound.ts` | new | Thin hook (stereo unless the pointer is coarse); debug hook `__nlGasingAudio`. |
| `components/games/gasing/GasingGame.tsx` | modified | Toggle first in the toolbar; passes the controller to the arena. |
| `components/games/gasing/GasingArena.tsx` | modified | Calls the player on throw, land, hit, stop, out, round start and end, plus wind-up and hum updates. Pause, restart and unmount stop everything. |

### Shared hooks

| File | Status | Why |
|---|---|---|
| `components/games/shared/use-game-sound.ts` | new | Generic React wrapper of the controller (used by both games). |
| `components/games/shared/use-match-end-sound.ts` | deleted | Replaced by the games' own sessions; it held the "any tap turns sound on" behaviour. |

### Tests

| File | Status | Why |
|---|---|---|
| `tests/games/congklak-sound.test.ts` | new | 9 tests: cue sheet, pitch walk (every step ≤ 1), voices per burst over whole games, compressed move, invalid-tap rate. |
| `tests/games/gasing-sound.test.ts` | new | 11 tests: cue sheet, hum mapping, hums cleaned up after stop / out / new round, ooh rate, music intensity, voice cap. |
| `tests/games/game-sound.test.ts` | new | 9 tests: silence when muted, first tap only unlocks, pause suspends, hidden tab, stopAll while paused, toolbar placement. |
| `tests/audio/engine.test.ts` | modified | Loop / sustain test. |
| `tests/games/end-sound.test.ts` | modified | Follows the removal of the old hook. |

### Docs

| File | Status | Why |
|---|---|---|
| `CLAUDE.md` | modified | New section "Congklak and Gasing sound (Phase 45)", the Phase 43 match-end text updated, the Gasing file list updated; shared sections (item 9, lint, decisions log). |

Backend: `CLAUDE.md` (the same shared sections) and this report.

## 4. Decisions

1. **Layers**: cue sheet → framework-free player → controller → thin hook. Every player method takes the context time
   `at` last. The `?debug=1` WAV therefore replays the recorded calls on the same code, and the render is what was
   heard.
2. **Congklak in slendro, Gasing in pelog bem.** Slendro (5 × 240 cents on the shared tonic) gives Congklak a calmer,
   distinct colour; Gasing stays with the scale of the other games.
3. **Pitch walk as a wave** (changed during step 4, see section 5). The walk rises over the mover's holes (steps 0 to
   6) and falls back over the other side (n 7 → 6, n 8..14 → 14 − n, n 15 → 0). The test found that the planned
   octave wrap jumped up to 5 steps between neighbouring seeds; now every step is ≤ 1. The range is still 293.7 to
   674.6 Hz.
4. **One looping voice per hum and one for the rope.** Each is changed with `setTargetAtTime` at most every 50 ms,
   never a node per frame. Looping voices are stolen last.
5. **Per-game voice caps** via `playCapped`: Congklak 8, Gasing 10, both under the touch cap of 12. When over the
   cap, as many short voices are stolen as needed, oldest first.
6. **The end phrase moved from the music bus to the sfx bus**, at the same loudness (× 0.42 / 0.8). The music bus
   now fades and ducks under it, so the phrase is no longer ducked with the music.
7. **Gasing has no countdown**, so the kentongan marks the start of each round.
8. **Strong hit = impact ≥ 1.6** (the measured median is 1.5). The "ooh" plays at most once per 4 s, so a
   multi-contact collision does not repeat it.
9. **Computer throw power** is derived from its flight time (`powerFromFlight`). The physics event carries no power
   value.
10. **Phones are mono** (no panner on coarse pointers). This saves a node per voice, and phone speakers are mono
    anyway.
11. **A tap on 🔊 while the session is "starting" now mutes.** Before, it turned sound on, which looked like a
    no-op.
12. **The invalid-tap thud** plays only when the player has a playable hole (`playable.size > 0`). During the
    computer's turn, taps stay silent.

## 5. Deviations

- **Pitch walk**: changed from the Step 0 "octave wrap" to the wave described in Decision 3 (a test showed 5-step
  jumps).
- **`lib/audio/offline.ts`** was listed in the Step 0 file list but was not changed. The replay went into a new file,
  `lib/audio/replay.ts`, which uses the existing offline renderer.
- **Performance**: phone frame time while sowing is +7.6 % in the steady state and +11.9 % in the first seconds after
  load, while the sounds render (section 8). No budget was named in the prompt; the muted run equals `main` within
  noise, so the cost is the audio itself.
- Otherwise none.

## 6. Verification

**Free disk space**: before C: 7.56 GB, D: 334.18 GB; after C: 6.53 GB, D: 334.07 GB. C: stayed above 3 GB the whole
time. All caches, builds, recordings and screenshots are on D: (`D:/dev-cache/tmp/phase-45`,
`D:/dev-cache/recordings/phase-45`, `D:/dev-cache/screens/phase-45`).

| Command | Exit | Result |
|---|---|---|
| `pnpm test` (frontend) | 0 | Test Files 163 passed (163); Tests 2338 passed (2338); 0 failed, 0 skipped |
| `pnpm exec tsc --noEmit` | 0 | no output |
| `pnpm lint` | 1 (baseline) | 32 errors, 61 warnings, the same 49 files as `main` (compared by file name); none of the 25 new and touched source and test files has a problem |
| `pnpm build`, branch | 0 | OK |
| `pnpm build`, `main` export (A/B) | 0 | OK, after a fresh `pnpm install --frozen-lockfile` with the D: store |
| `npm run build` (backend) | 0 | OK (only docs changed) |
| Shared-section `diff` of both CLAUDE.md files | 0 | identical from "## Current direction" onwards |

**Scripted runs**:
- **Setup**: playwright-core with Chrome and SwiftShader, production build. Every request to api.nusantaralegacy.org
  was aborted (0 seen).
- **Phone** (390x844, touch, CPU 6x):
  - the AudioContext was "suspended" at load (autoplay blocked, emulated) and "running" after the first tap;
  - the toggle is 44×44, labelled "Suara", with `aria-pressed`;
  - the Congklak pause sheet suspended the context, 0 sources started in 1 s, and "Lanjut" made it run again;
  - the mute key '1' set in Congklak carried into Gasing: 0 AudioContexts created, `aria-pressed` false;
  - turning sound on wrote '0' and the context ran;
  - the Gasing pause behaved the same way;
  - every expected player call appeared in `calls()`;
  - 0 page errors.
- **Desktop** (1440x900): same results.

**axe**: 0 violations on 36 screens (2 games × start / play / end × 3 viewports × 2 themes).

## 7. Manual checks for the boss

Use the Vercel preview of the branch. Turn the volume to a normal level. Expect no clicks, no distortion, and the music
always quieter than the game sounds.

### On a laptop (Chrome, speakers or headphones)

**Congklak**: open `/main/congklak`.
1. The 🔊 button is the first icon in the bar at the top right of the game. Press "Mulai main" against the computer
   (Normal speed).
2. While the music starts (a slow, soft gamelan loop with a low gong at the start of each cycle), click a hole.
3. You should hear one small wooden "tok" per seed, in time with the seeds. The toks rise in pitch along your row and
   fall back along the other side, like a gentle wave, never jumping.
4. When the hand picks seeds up, you hear a short rattle (longer for more seeds). A seed into your store is a deeper
   "dug" with a tiny bell.
5. On a capture ("Tembak!"): a drum hit and a sweep of seeds, with the music dipping. On an extra turn ("Main lagi!"):
   one bright gong-like note. When the turn passes: two soft low notes, rising when it becomes your turn and falling
   when it is the computer's.
6. Click a hole on the computer's side during your turn: a short dull thud. Clicking fast still gives only a few
   thuds.
7. Switch the speed to "Cepat" and "Tanpa animasi" in the settings and play: still clear, the toks just shorter or
   compressed into a short run.
8. At the end: the gong, then three rising notes (win) or two falling notes (lose), with the music fading out.
9. Press 🔇: everything stops at once. Reload: still muted. Press 🔊: sound returns.
10. Press "← Semua game" during a round: the pause sheet opens and everything goes silent. "Lanjut": it continues.

**Gasing**: open `/main/gasing`, mode Pangkah.
1. The 🔊 button is in the same place.
2. Drag back to aim: a rope creak grows with the power and stops when you release or cancel.
3. Release: a whoosh (stronger for a harder throw), then a soft thud and dust when the top lands.
4. While the top spins: a steady hum that drops in pitch and starts to wobble as the top slows. It sits slightly left
   or right with the top's position (headphones make it clear).
5. Collisions: a wooden "tak", louder for harder hits. A very hard hit adds a small crowd "ooh" (at most once every
   few seconds).
6. A top that falls: its hum fades and it clatters. A top leaving the ring: a scrape and a thud.
7. Each round starts with two bamboo knocks. A round's result is one note.
8. The music (faster than Congklak) gets busier drums when tops are spinning or after a hit.
9. Match end: the gong and the phrase.
10. Pause, mute and leaving silence everything, the hums included.

### On a phone (Android Chrome, and an iPhone if available)

1. With the volume on, open `/main/congklak`. Nothing plays before the first tap. "Mulai main" starts the music.
2. Play a few moves: the toks keep up with the seeds and do not stutter.
3. Press the home button during a move and come back: the sound resumes. It does not resume while the pause sheet is
   open.
4. Mute in Congklak, then open Gasing: it is still muted, and the first tap does NOT turn sound on.
5. In Gasing on the phone the hum is centred (no left/right). Two tops spinning plus a hit must not crackle.
6. Try a phone call or an alarm during a game: afterwards one tap brings the sound back.
7. With "Kurangi gerakan" (reduced motion) on in the phone's settings, the sound is the same (only visuals change).

## 8. Findings

### Final cue sheets

Gain is linear, before the bus (sfx 0.8, music 0.42). "Max" = the most of that kind at once.

**Congklak** (`lib/games/congklak/sound.ts`)

| Event | Sound | Gain | Max |
|---|---|---|---|
| Seed into a small hole | `biji` tok on the slendro wave (below); seeded variant 0–2; cut to min(0.28 s, 1.6 × step) | 0.30 | 2 (Normal) / 3 (Cepat) |
| Pickup / relay | `rattle`, density by seeds in hand (1 / 2–3 / 4–6 / 7–11 / 12+) | 0.26 | 1 |
| Seed into the mover's store | `dug` + `chime` (slendro 4, octave 1, 1.2 s) | 0.40 + 0.08 | 2 |
| Capture | `dang` + seed sweep (+80 ms); music ducked to 50 % for 0.7 s | 0.42 + 0.28 | 2 |
| Extra turn | `bonang` slendro 7 (775 Hz), 1.4 s; music ducked to 70 % for 0.6 s | 0.28 | 1 |
| Turn to player 1 | `gambang` slendro 1 → 3, octave −1, 0.17 s apart | 0.17 | 2 |
| Turn to player 2 / computer | `gambang` 3 → 1 | 0.15 | 2 |
| End sweep | sweep + `dug` (+0.3 s) | 0.24 + 0.30 | 2 |
| Invalid tap (own turn, has a playable hole) | `tap` at rate 0.55; at most one per 0.18 s | 0.16 | 1 |
| Game over | gong + end phrase (`matchEndSounds`) on sfx × 0.525; music fades | unchanged loudness | 4 |
| Music (play only) | 63 bpm, 16-beat slendro balungan: `gambang` 0.10, low `bonang` every 4 beats 0.08, `gong` each cycle 0.16 | music bus | ~3 |

- **Pitch walk** (ring position n from the mover's first hole): step n for n 0..6, 6 at the store (n 7), 14 − n on
  the other side (n 8..14), 0 for n 15. Neighbouring seeds are never more than one step apart.
- **Compressed move** (instant speed, reduced motion, "Lewati animasi"): the rattle, the last ≤ 8 toks 45 ms apart,
  then the move's other cues in order.

**Gasing** (`lib/games/gasing/sound.ts`)

| Event | Sound | Gain | Max |
|---|---|---|---|
| Wind-up | `tali` loop: rate 0.75 + 0.6·p, gain 0.03 + 0.14·p, τ 40 ms, ≤ every 50 ms | ≤ 0.17 | 1 |
| Throw | `whoosh` 0.45 s, rate 0.85 + 0.3·p (computer: p from its flight time) | 0.12 + 0.2·p | 1 |
| Perfect release | `sparkle` (+50 ms) | 0.10 | 1 |
| Landing | `thud` + `dust` (+20 ms), panned on desktop | 0.16–0.26 + 0.08 | 2 |
| Spinning | `dengung` loop per top: rate (0.5 + 0.7 s)(1 + 0.04 tilt·w), gain 0.2 s^0.6 (1 − 0.3 tilt(½ + ½w)); s = spin / 140, w = sin precession; pan 0.7 x (desktop), τ 60 ms, fade-in 80 ms | ≤ 0.2 | 2 |
| Collision | `kayu` v0 (< 0.8), v1 (< 1.6), v2 | 0.14 + 0.3·min(1, impact / 2.5) | 1–2 |
| Strong hit (≥ 1.6) | `ooh` (+120 ms), ≤ once per 4 s; music ducked to 50 % for 0.8 s | 0.20 | 1 |
| Top falls | hum fades, `clatter` | 0.30 | 1 |
| Leaves the ring | hum fades, `slide` 0.4 s + `thud` (+250 ms) | 0.24 + 0.22 | 2 |
| Round start | `bamboo` kentongan ×2, 0.2 s apart | 0.18 | 1 |
| Round result | win `saron` bem 7; lose `bonang` bem 2; draw `bonang` bem 4 | 0.16 | 1 |
| Match over | gong + end phrase, as Congklak | unchanged loudness | 4 |
| Music | 104 bpm: `saron` every 2nd beat 0.09, `gong` each cycle 0.15. Kendang `dang` on 1 and 5 (0.14), + `tak` on 3 and 7 at intensity ≥ 1 (0.10), + off-beat `tak` at 2 (0.07) | music bus | 3–4 |

Intensity: 0 = nobody spinning; 1 = one top spinning or a top in the air; 2 = both spinning or a hit within 3 s.

### Offline renders of whole matches (`renderWav()`)

All WAVs are in `D:/dev-cache/recordings/phase-45`.

| Game | Run | Length | Cues | Peak | RMS | Max voices | Clipped |
|---|---|---|---|---|---|---|---|
| Congklak | phone | 91.6 s | 978 | −5.52 dBFS | −21.18 dBFS | 8 | 0 |
| Congklak | desktop | 76.4 s | 810 | −5.93 dBFS | −21.07 dBFS | 8 | 0 |
| Gasing (Pangkah) | phone | 25.6 s | 69 | −6.96 dBFS | −26.72 dBFS | 9 | 0 |
| Gasing (Pangkah) | desktop | 25.4 s | 67 | −9.38 dBFS | −27.90 dBFS | 8 | 0 |

The limits were peak ≤ −3 dBFS, no clipping, Congklak ≤ 8 voices and Gasing ≤ 10. All met. The first Congklak render
peaked at 9 voices, because music scheduled ahead was already in the pool. The fix: `playCapped` now steals enough
voices.

### Interleaved A/B against `main`

3 rounds each, production builds, means of frame time in ms.

| Scene | `main` | branch | Δ |
|---|---|---|---|
| Congklak sowing, phone (CPU 6x) | 29.70 | 33.23 | +11.9 % (first seconds, sounds rendering) |
| Congklak sowing, phone, after an 8 s wait | 30.44 | 32.74 | +7.6 % |
| Congklak sowing, phone, muted | 31.36 | 32.39 | +3.3 % (noise) |
| Congklak sowing, desktop | 52.18 | 54.12 | +3.7 % |
| Gasing 2-top spin, phone | 38.37 | 40.33 | +5.1 % |
| Gasing 2-top spin, desktop | 57.90 | 59.06 | +2.0 % |

### JS transfer (KB, `main` → branch)

| Page | At load | After start |
|---|---|---|
| `/main/congklak` phone | 295.5 → 300.3 | 300.8 → 304.6 |
| `/main/congklak` desktop | 303.0 → 307.9 | 307.3 → 313.1 |
| `/main/gasing` phone | 292.1 → 310.7 | 308.5 → 315.0 |
| `/main/gasing` desktop | 299.6 → 318.3 | 316.1 → 322.7 |

Gasing loads +18.6 KB at load because the shared audio runtime now loads on the start screen (it holds the sound
toggle). It was already loaded after the start on `main` (the end gong).

## 9. Out-of-scope observations

- **The sound has only been measured, not listened to.** The agent cannot hear the renders: the timbres (especially
  the hum, the rope creak and the "ooh") need a human ear (section 7).
- **Real phones were not measured.** Bluetooth latency and iOS' audio session behaviour need a device.
- **Loading cost**: the first seconds after load cost more on a slow phone while the sounds render in the worker. The
  list could be trimmed or rendered lazily per cue.
- **Headless Chrome** ignores the autoplay flag, so the blocked state was emulated (`startSuspended`).

## 10. Open questions

1. Is the slendro-like scale right for Congklak, or should all games share pelog bem?
2. Should the crowd "ooh" in Gasing stay? It is the only voice-like sound in the games.
3. Should a hum-only "quiet mode" exist for players who find the music too much, or is the toggle enough?

## 11. Ready for next phase?

Yes. Nothing blocks it. Before merging, the boss should listen through section 7 on a laptop and a phone.
