# Phase 40: Galasin, flat 2D characters in Gasing and Congklak, Dapur Rasa follow-ups

> Step 0 (plan and baseline). The full report replaces this file at the end of the phase.

## Preflight

- Phase number 40 (no `phase-40*` branch existed). Branch `phase-40-galasin` created in both repos from `main`.
- Both repos: `git fetch --prune origin`; local `main` = `origin/main` (0 / 0); `git branch --no-merged origin/main` is
  empty in both repos (Phase 39 is merged: frontend PR #36 `3fd56d4`, backend docs on `main` `305b13f`).
- Disk before: C: 7.1 GB free, D: 335 GB free.
- Production is never contacted: the browser harness aborts every request to `api.nusantaralegacy.org`; the local
  backend (`:3002`, local dev database) and the Phase 19 fake Supabase (`:54329`) serve the login-gated villages.

## PROT search (local dev database, read-only; `lib/prot`)

Query (inside `BEGIN READ ONLY`): PROT whose name matches galasin / galah asin / gobak / gobag / sodor / hadang /
benteng / cak bur / margala, or whose description mentions galasin / gobak / gobag / hadang / sodor / cak bur / margala.

| Title | Province | Status | Note |
|---|---|---|---|
| DEMO Gobak Sodor | Jawa Barat (32) | ARSIP_NASIONAL (local seed) | the local DEMO seed (`db:setup`); text "DEMO data for local development only." |

No real record. `lib/prot` and the frontend sources contain no such record; the earlier phase reports record none
either. Consequence: the game's "Tentang permainan" card has **no archive source**. Every regional name in it is
marked "belum terverifikasi" for the curator, and every cultural line "menunggu tinjauan kurator". No facts beyond
the general shape of the game (two teams, guards on lines, cross and come back) are claimed.

## Calm performance re-measurement

Conditions (kept for every A/B of this phase): production builds served locally (`main` worktree on :3102, the branch
on :3101), headless Chrome 158 + SwiftShader, CPU throttled 4×, full tier, debug overlays hidden, the Phase 39 harness
(`D:/dev-cache/tmp/phase-40/scripts/perf40.mjs`). Before the runs: a duplicate backend watcher left over from an earlier
phase (`nest start --watch`, serving nothing, about 4,000 CPU seconds since its start) was stopped; the backend that
serves `:3002` stayed up. Nothing else heavy ran (Windows load ≈ 5 % idle; the owner's Chrome, VS Code, Steam,
Docker were idle and left alone). During a run the load is ≈ 100 %: SwiftShader rasterises on all 6 cores. Free RAM:
2.0 to 2.7 GB of 16 GB.

Mean fps (first view 4 s, Egrang mid-race 5 s with the computer model playing the player's side). "calm" = `main`,
3 rounds; "A/B" = `main` and the **Phase 37 code** (merge `9053edd`, built the same way) interleaved, 2 rounds.

| Measure | Phase 37 report | Phase 39 report | calm `main` | A/B `main` | A/B Phase 37 code |
|---|---|---|---|---|---|
| Aceh phone 390x844 | 9.4 (main 10.1) | 8.4 | 7.6 (6.8 / 7.7 / 8.3) | 7.9 | 7.5 |
| Aceh desktop 1440x900 | 7.3 | 6.5 | 6.2 | 6.4 | 6.3 |
| Jawa Tengah phone | 8.3 | 7.8 | 6.8 | 6.8 | 6.7 |
| Jawa Tengah desktop | 6.9 | 6.5 | 5.5 | 5.2 | 5.6 |
| Egrang Batok phone / landscape / desktop | (Phase 38: 15.6 / 14.1 / 9.3) | 12.8 / 12.8 / 8.6 | 11.2 / 11.5 / 7.4 | 10.7 / 11.3 / 7.7 | 11.1 / 11.1 / 7.3 |
| Egrang Bambu phone / landscape / desktop | (Phase 38: 18.0 / 17.4 / 10.5) | 14.3 / 14.8 / 9.1 | 12.7 / 13.3 / 8.4 | 11.2 / 11.4 / 7.3 | 11.3 / 12.4 / 7.3 |

Answer: **the drop is not our code and not other programs' load.** The Phase 37 code, measured today under the same
conditions, is as slow as today's `main` (within ±6 %, the noise of single samples is ±15 %). Other programs were idle.
What changed is the measuring environment itself: the headless Chrome / SwiftShader build on this machine (Chrome
158.0.8127.89 runs; .108 is installed and waits for a restart) and possibly the low free memory. Consequence for this
phase: every A/B is `main` against the branch **interleaved in one session**, ≥ 2 rounds, and only relative numbers
are compared with earlier phases. Data: `D:/dev-cache/tmp/phase-40/perf/baseline-calm.json`, `main-vs-p37.json`.

## Plan

**Step 1: engine** (`lib/games/galasin/`, pure, no React or DOM, seeded mulberry32 state in the game state, fixed
step 1/120 s): `types.ts`, `rules.ts` (EVERY number: lines per difficulty 4 / 5 / 6, hop 180 ms, speeds, speed step
per lap, speed cap, pattern schedule, hitbox 70 %, near-miss distance, scoring, semangat, stars, assist ×0.6),
`random.ts`, `guards.ts` (guard motion: sweep, feint pause, mirrored pair on a wide line, early reverse with a 250 ms
foot-stamp telegraph; a step function over guard state), `engine.ts` (`createGame`, `stepGame(state, inputs)` →
events `hop`, `cross`, `nearMiss`, `turn` "Balik!", `lap` "Pulang!", `speedUp`, `pattern`, `stamp`, `out` "Mati",
`over`; `cloneGame`, `simulate`), `sim-player.ts` (the documented typical player), `texts.ts` (EVERY Indonesian
string, rules sheet generated from rules.ts, "Tentang permainan" with the curator marks), `settings.ts`,
`from-link.ts`, `sound.ts`. Tests: determinism (also after cloning), one input = one hop, buffer of exactly one,
collision during the hop and while standing, near-miss, scoring, speed steps and cap, pattern schedule, and a
reachability proof by simulation (every line of every difficulty and pattern, up to the speed cap, has a safe hop
start within a bounded wait). Tuning table: 300 seeded runs per difficulty and province.

**Step 2: UI** (`components/games/galasin/`, `app/main/galasin/page.tsx`): mirrors Dapur Rasa: page component
(start / play / end, `?provinsi=`, `?from=`, `?debug=1` with `window.__nlGalasin` autoplay + fps), static court canvas
(chalk court on the province's ground, rumah adat silhouette and props from the existing province looks, fallback) and
a live canvas (guards, player, teammates, effects), the whole play area one labelled `<button>`, HUD in DOM, tutorial
(Lompat, Tunggu celah, Pulang), pause, assist "Bantuan waktu", end screen with the "Tentang permainan" card. Flat
characters through a small sprite bank (one canvas cache per quantised animation frame, so moving guards are drawn
as cached images). Sounds: the Phase 21 engine with three new synthesized sounds in `lib/audio/core.ts` (`step`,
`cheer`, `whistle`), the rest reused (`whoosh`, `sparkle`, `thud`, `dang` / `tak` for the kendang loop whose tempo
follows the guard speed).

**Step 3: integration**: `/main` card, `lib/games/links.ts` (`galasin`, allowlist, `provinsi=`), bumper (five
buttons: one row at 1440x900, wrapping on phones), and a `lapangan` game spot ("Lapangan Galasin": a chalk court on
the ground and a small sign) appended LAST in every village with a validated area (script search + a test with the
warung's rules); the court has no collider (only the sign's thin post), the meshes, colliders and camera solids of
everything else stay byte-identical (`withoutGameSpots`).

**Step 4**: Gasing: the player's flat character and a computer character from another province (seeded per match)
beside the arena, wind-up / throw synced to the launch, idle sway, win / disappointed; tags through Egrang's
`placeTag`. Congklak: both characters at their sides of the board, reactions (sowing, "Tembak!", extra turn, win /
lose), the turn shown by pose and text. A/B: JS ≤ +15 KB gzip each, frame time ≤ +10 %.

**Step 5**: the warung's canvas sign "Warung Dapur Rasa" (appended last), the local best on the start screen, the
desktop canvas cap if `?debug=1` fps at 1440x900 stays well below the phone (measured before / after).

**Steps 6 and 7**: verification at the Phase 39 bar, screenshots and a `.webm` in `D:/dev-cache/screens/phase-40/`,
offline WAV, CLAUDE.md in both repos, the full report.

Files expected to change (frontend): new `lib/games/galasin/*`, `components/games/galasin/*`,
`app/main/galasin/page.tsx`, tests `tests/games/galasin-*.test.ts`; changed `lib/games/links.ts`,
`lib/games/registry.ts`, `components/jelajah/bumper/GameScene.tsx`, `lib/audio/core.ts`, `lib/jelajah/scenes/*.ts`
(gameSpots), `lib/jelajah/scenes/types.ts`, `lib/jelajah/engine/{collision,camera-volumes,pavilion}.ts`,
`lib/jelajah/three/village-geometry.ts`, the village sign code, `components/games/gasing/*`,
`components/games/congklak/*`, `components/games/dapur-rasa/{StartScreen,DapurRasaPlay,DapurRasaGame}.tsx`, tests,
`CLAUDE.md`. Backend: `CLAUDE.md`, this report.
