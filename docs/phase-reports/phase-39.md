# Phase 39: Dapur Rasa (draft: step 0 plan and baseline)

> Draft written at step 0. Sections 1 to 11 are filled in at step 8; the plan below stays as the record of what was
> planned before the code was written.

## Step 0: preflight

- Branches: `phase-39-dapur-rasa` in both repos from the latest `main`. Backend `main` = `origin/main` = 399db54. Frontend:
  the local `main` was 17 commits behind; `origin/main` = 2359da3 (merge of PR #35, `phase-38-egrang-2d`), fast-forwarded
  first. No earlier phase branch is unmerged in either repo (`git branch -a --no-merged origin/main` empty in both).
- Disk: C: 7.1 GB free, D: 335 GB free (rule: stop below 3 GB on C:).
- Baseline (frontend, the branch = `main`): `pnpm test` 134 files, 1805 tests passed; `tsc --noEmit` exit 0; `pnpm lint`
  32 errors, 61 warnings (the documented Phase 38 baseline). Build sizes and frame times are measured A/B against
  `main` in ONE session at step 7 (the owner's rule), not here.

## Rules mapping (the boss's concept → the engine)

| Rule (Canva "Variasi Mini Games", p. 7 to 10) | Where |
|---|---|
| Regional dishes; any province, the dishes differ | one menu per province in `texts.ts` (`MENUS`), 5 provinces |
| 3 minutes; orders keep coming while time is left | `rules.ts` `ROUND_SECONDS` 180; the spawner never stops before 0:00 |
| Serve as many as possible | the end screen counts dishes served; pacing ramps over the 3 minutes |
| 3 lives; a wrong order costs a life | `LIVES` 3; `serve` with a plate that is not the order = −1 life |
| Score for every correct order | base points by complexity + speed bonus × combo multiplier |
| HUD: "Skor: 0" left, "3.00" centre, three hearts right | DOM HUD over the canvas (timer shown as 3:00) |
| Warung: striped awning, glass cases, customers in costume with a speech bubble, a plate, ingredient trays | canvas scene + DOM buttons |

## Gameplay design (owner's design; my detail decisions marked ◆)

- Seats: up to 3. A customer = a Phase 38 flat character, random gender and skin tone, the province's costume; about
  15 % wear another province's costume ("tamu dari daerah lain"). Bubble = an order ticket: dish picture, dish name and
  ◆ the row of its component icons (with "×2" and a flame mark for cooked parts), so the recipe is always visible (the
  name-on-hover alone does not tell a player what to build). Patience bar under the bubble (length + face, not colour
  only).
- Plate: up to 4 components (◆ cap), a component may appear twice (◆ recipes are multisets: "Timphan ×2"). Base
  components (rice, a bowl of broth, noodles) must go first: ◆ adding a base to a non-empty plate is refused with
  "Alas dulu" (no penalty) instead of becoming a wrong dish later.
- Serve = tap the customer (or drag the plate onto them). Correct → points, happy face, customer leaves. Wrong → −1 life,
  surprised face, ◆ the plate is cleared and the customer keeps waiting (the order still stands), combo broken. Empty
  plate → nothing. Trash button: empties the plate, no penalty.
- Cooking: tap a raw tray → it goes to a free station of its method (goreng / rebus / bakar, ◆ plus `kukus` for
  Aceh's timphan); cooking ring ≈ 3 to 5 s → "Matang!" window ≈ 3 s → "Gosong!" (tap = into the bin, puff). Tapping a
  ready item puts it on the plate. No free station of that method → "Kompor penuh".
- Patience over → the customer leaves tired: no life lost, combo broken.
- Score: base = 30 × components + 20 × cooked components; speed bonus = 50 × remaining patience share; × combo
  multiplier ×1 → ×1.5 → ×2 → ×3 for 1-2 / 3-4 / 5-7 / 8+ consecutive correct FAST serves (◆ fast = at least 40 % patience
  left; a slow correct serve resets the streak). "Pelanggan Istimewa" (◆ about 8 % of arrivals, never two at once):
  gold badge, +150 tip.
- Pacing: seats in use 2 → 3, complexity weights shift to 3-4 component and cooked dishes, patience × 1 → × 0.8 over the
  round; the last 45 s "Jam Sibuk!" (arrivals × 0.7, faster music). Game over at 0:00 or at 0 lives.
- Stars: 1 to 3 by fixed score thresholds per difficulty (0 when nothing was served), set from the tuning runs.
  Local best per province and difficulty in `localStorage['games.dapur-rasa.best.v1']` (try/catch; never sent).
- Difficulty Mudah / Sedang / Sulit: patience, arrival gaps, cook time, ready window (`rules.ts`).
- Tutorial: 3 steps (Ambil bahan, Masak, Sajikan), skippable, `localStorage['games.dapur-rasa.tutorialSeen.v1']`.

## Menus (owner's dish list; components designed from common knowledge; ALL "Aturan dasar, menunggu tinjauan kurator")

Trays ≤ 7, stations ≤ 2 per province. B = base (goes first), M = main, S = side, Sa = sauce, G = garnish; → method = raw
tray cooked at a station.

| Province | Trays | Stations | Dishes (components) |
|---|---|---|---|
| Aceh | Nasi (B), Mi kuning (→ goreng: Mi Aceh), Ayam (→ goreng: Ayam tangkap), Kuah beulangong (Sa), Emping (S), Acar bawang (G), Adonan timphan (→ kukus: Timphan) | goreng, kukus | Mie Aceh = Mi Aceh + Emping + Acar bawang · Ayam Tangkap = Nasi + Ayam tangkap · Kuah Beulangong = Nasi + Kuah beulangong + Emping · Timphan = Timphan ×2 |
| Sumatera Selatan | Adonan pempek (→ goreng: Pempek), Cuko (Sa), Kuah udang (B), Bola tekwan (→ rebus: Tekwan), Soun (S), Ikan patin (→ rebus: Patin), Kuah pindang (B) | goreng, rebus | Pempek = Pempek ×2 + Cuko · Tekwan = Kuah udang + Tekwan + Soun · Model = Kuah udang + Pempek + Soun · Pindang Patin = Kuah pindang + Patin |
| Jawa Tengah | Nasi (B), Kuah soto (Sa), Kuah gandul (Sa), Kulit lumpia (→ goreng: Lumpia), Tahu (→ goreng: Tahu goreng), Gimbal (S), Bumbu kacang (Sa) | goreng, goreng | Soto Kudus = Nasi + Kuah soto · Lumpia Semarang = Lumpia ×2 · Nasi Gandul = Nasi + Kuah gandul · Tahu Gimbal = Tahu goreng + Gimbal + Bumbu kacang |
| Sulawesi Selatan | Kuah coto (B), Ketupat (S), Bawang goreng (G), Kelapa sangrai (G), Kuah konro (B), Iga sapi (→ bakar: Iga bakar), Pisang (→ bakar: Pisang epe) | bakar, bakar | Coto Makassar = Kuah coto + Ketupat + Bawang goreng · Pallubasa = Kuah coto + Kelapa sangrai + Bawang goreng · Konro = Kuah konro + Iga bakar + Ketupat · Pisang Epe = Pisang epe ×2 |
| Kepulauan Riau | Mi kuning (B), Kuah lendir (Sa), Telur rebus (S), Gonggong rebus (M), Sambal (Sa), Otak-otak mentah (→ bakar: Otak-otak), Adonan luti (→ goreng: Luti gendang) | bakar, goreng | Otak-otak = Otak-otak ×2 + Sambal · Gonggong = Gonggong + Sambal · Mie Lendir = Mi kuning + Kuah lendir + Telur rebus · Luti Gendang = Luti gendang ×2 |

Simplifications for the curator (stated in the rules sheet): broths with their meat are one component ("Kuah soto"),
garnishes are reduced to one per dish, Model uses the pempek dough piece, Jawa Tengah's tauge/lontong and Kepulauan Riau's
tauge are left out (7-tray limit). One factual "Tahukah kamu?" line per dish, no origin claims beyond the common ones.

## Layout sketches (in words)

- Portrait phone (390x844): toolbar row; HUD row (cook avatar + "Skor", timer centre, hearts right, pause); canvas:
  warung awning on top, three customers behind the counter in the upper third with bubbles above their heads; the
  counter in the middle with the plate centred, stations left and right of it, trash beside the plate; trays in two
  rows (4 + 3) at the bottom, each a 44 px+ button with the food drawn, a name and its number key.
- Landscape phone (844x390) and desktop: the same scene wider: customers spread over the top, the counter row
  stations | plate | trash, trays in ONE row at the bottom; the HUD stays one compact row.
- Overlays: start screen (province cards, difficulty, "Mulai main", "Cara bermain", "Tentang hidangan"), tutorial,
  pause, end screen (score, served, best combo, stars, local best, "Main lagi", "Ganti provinsi", "Kenali hidangan"
  cards).

## Engine and tuning targets

- `lib/games/dapur-rasa/`: pure, fixed step 1/60 s, seeded mulberry32 (re-exported from gasing like egrang), no
  DOM/Date/Math.random. `createGame` / `stepGame(state, inputs)` → events; `simulate(...)` headless.
- Documented typical player (`sim-player.ts`): taps every 0.45 to 0.7 s, 0.6 s to pick a new order, works the most
  impatient order first, starts cooking first, about 3 % wrong taps per item (60 % noticed and trashed, the rest
  served wrong), short distractions. Targets for that player per difficulty (300 seeded rounds × 5 provinces):
  served 12 to 18 (Mudah) / 20 to 28 (Sedang) / 28 to 40 (Sulit); losing all lives rare on Mudah (< 5 %).

## Integration plan

`/main/dapur-rasa` (public, `?provinsi=`, `?from=`), `/main` card, registry, `lib/games/links.ts` (`dapur-rasa` with all
five provinces allowlisted), every village gets a "Warung Dapur Rasa" game spot (Aceh: replaces the "Game segera hadir"
sign; others: a second spot, the scene engine generalized to several game spots, appended after everything else so the
other fingerprints stay), bumper button "Main Dapur Rasa", Egrang name tags kept off the finish banner and the landscape
HUD chips.
