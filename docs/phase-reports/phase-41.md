# Phase 41: Engklek (a throw-and-hop mini game), per-province costume loading, the costume follows the visited village

> Step 0 (plan and baseline). This file is replaced by the full report at the end of the phase.

## Step 0: plan and baseline

### Preconditions

- Phase number: 41 (Phase 40 is the last report; the highest branch number in both repos is 40).
- `main` = `origin/main` in both repos after `git fetch` (0 / 0). Every local and remote `phase-*` branch is an
  ancestor of `origin/main` in both repos, so no earlier phase is unmerged.
- Branches: `phase-41-engklek` in both repos, from `main` (frontend `12c9c44`, backend `985d099`).
- Disk before: C: 7.4 GB free, D: 335 GB free.

### PROT search (local dev database, read-only; `lib/prot`; the docs)

The query ran inside `BEGIN READ ONLY … ROLLBACK` against `nusantara_play_dev` (11 PROT records). Names matched
engklek / engkle / dengklek / sondah / sunda manda / ingkling / teprok / deprok / tengge / lompat kotak / cak lingking /
hopscotch; descriptions and "cara bermain" matched the same words plus gacuk / gaco / "satu kaki". **No record
matched.** `lib/prot`, the frontend and the backend docs have no engklek data either. The only mention is a marketing
sentence on `/menu` ("… dari Pencak Silat hingga Engklek."). So "Tentang permainan" will state only the general shape
of the game, and every regional name will be listed as NOT verified, for the curator (no region attributed).

### Worktrees

- `D:/dev-cache/tmp/phase-40/main-wt` is reused for the `main` side of every A/B, now at `main` `12c9c44`
  (`git worktree move` to the phase-41 folder failed with "Permission denied" on Windows; it stays where it is).
- The stale Phase 37 worktree `D:/dev-cache/tmp/phase-40/p37-wt` was removed (worktree and files).
- Harness scripts were copied to `D:/dev-cache/tmp/phase-41/scripts/` (browser profile, cache and token on D:).

### Plan

**Step 1, engine** (`lib/games/engklek/`, pure, seeded, fixed 1/120 s step, no Date / Math.random / DOM):

- Court in court units (a box is 1 × 1): rows 1, 2, 3 single (box 1, 2, 3), row 4 double (4 left, 5 right), row 5
  single (6), row 6 double (7, 8), row 7 the head (box 9, a half disc of radius 1 on top of row 6). Home is below the
  base line.
- A turn = throw, then the trip. The gacuk must come to rest fully inside the target box (its radius plus the line's
  half width from every edge); otherwise "Meleset" (on a line, in another box, off the court).
- Throw: the UI turns the drag (or the keyboard aim and power) into `{ angle, power }`. The engine computes the rest
  point: flight, then a slide whose length depends on the surface (tanah: Aceh, Sumatera Selatan, Jawa Tengah; pasir:
  Kepulauan Riau, Sulawesi Selatan), plus a small seeded scatter per difficulty.
- Trip: each press moves one row along the path. A single box needs "1 KAKI", a double row and the head "2 KAKI". The
  row holding the gacuk is skipped when it is a single box or the head (a long hop over it). When the gacuk lies in one
  box of a double row, that row needs "1 KAKI" (one foot in the free box), and "2 KAKI" there steps on the gacuk. At the
  top the player turns (the head; the 7–8 row when the gacuk is in 9). On the way back, at the row before the gacuk,
  "Ambil" picks it up (the bend costs balance). After that the gacuk's box is normal and the player hops home ("2
  KAKI", both feet down outside the court). The trip clears the target box; the target moves up.
- Meleset causes: `wrong` (wrong button; also a hop instead of "Ambil" when no gacuk box is next), `gacuk` (stepping
  on the gacuk's box, including a hop instead of "Ambil" into it), `balance` (waited too long on one foot, or the
  wobble from early presses and the bend reached the limit), `throw` (line, wrong box, off the court). A Meleset ends
  the turn (the target stays); 3 end the game.
- Balance: on one foot a wobble meter grows from the landing; a press inside the steady window keeps the balance; a
  press during the short settle after landing is "too early" (not executed, adds wobble); at the end of the window
  the foot goes down. On two feet the wobble decays and the player may rest. Windows tighten with difficulty and with
  the target box number. "Bantuan waktu": wider windows, the aim guide on every difficulty, no best score.
- After 9 boxes: the bonus "Sawah", one backward throw without a guide (a larger seeded scatter); a box where it rests
  fully inside becomes the player's sawah (a flag) and gives bonus points. Then the game ends.
- Scoring in `rules.ts`: throw accuracy, clean hops, a first-try (no Meleset) bonus per box, a no-rest bonus per trip,
  points per box cleared, the sawah bonus. HUD words exactly "Skor" and "Meleset n/3".
- `sim-player.ts`: a documented typical player (aim error in angle and power, smaller with a guide; reaction time
  after landing; lapses; occasional wrong buttons, more on the tricky rows; rests on two feet). Tuning targets: Sedang
  median 2.5 to 4 minutes and 5 to 7 boxes; Mudah clears all 9 about half the time; Sulit rarely. Distributions per
  difficulty and province in the final report.

**Step 2, UI** (`components/games/engklek/`, `app/main/engklek/page.tsx`): like Galasin (start screen with five
provinces and the shared backdrop, tutorial with 3 steps, HUD, pause, end screen, sheets, sound hook, `?provinsi=`,
`?from=`, `?debug=1` with autoplay, fps and `window.__nlEngklek`). The court is drawn top-down; on landscape phones it
lies sideways (bottom → top becomes left → right) so the boxes stay big; the two big buttons "1 KAKI" / "2 KAKI" are
always at the bottom, and "Ambil" takes the middle when relevant. Throw by drag (slingshot) or by keyboard (arrows aim,
hold Space for power, release throws). New poses on the existing IK (one foot with the knee up and arms out, two-foot
landing, hop arc, turn, bend to pick up, throw wind-up and release, wobble, foot down), friends at the side who cheer or
cover their mouths, all through the sprite-bank figure cache. New synthesized sounds in `lib/audio/core.ts` (gacuk
click, slide, "plok" landing, a gentle "aduh" tone) plus the existing cheer and a light gamelan loop.

**Step 3, integration**: `/main` card, `lib/games/links.ts` (`engklek`, its village allowlist, `provinsi=`), the
bumper's six buttons, a "Lapangan Engklek" game spot (style `engklek`: the court in chalk on the ground and a canvas
sign, the same technique and validation as the Galasin court) appended LAST in each village with a valid area,
fingerprints of everything else unchanged.

**Step 4, costumes**: split the flat-character costumes into one dynamic chunk each (`plain` stays in the core as
the neutral placeholder). Games preload what they need on their start screen and redraw when a costume arrives (no
layout shift: same figure box). Gasing, Congklak (and Engklek, Galasin, Egrang, Dapur Rasa) take the player's costume
from `provinsi=` or `from=jelajah-<slug>`; from `/main` the old defaults stay; opponents stay from another province.
JS before and after per game.

**Step 5 and 6**: verification as in Phase 40 (tests, tsc, lint against the baseline, check:jelajah, both builds, axe,
scripted interaction, tuning tables, the interleaved A/B, JS tables, screenshots, a `.webm`, an offline WAV), then
CLAUDE.md in both repos and the full report.
