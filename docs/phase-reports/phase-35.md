# Phase 35: Village revision part 2: rumah adat after the design team's references, village gates, small fixes

> DRAFT (step 0). This file is completed at step 9; until then it records the preflight, the plan and the baseline.

## Step 0: preflight

- Both repos: `phase-35-rumah-adat` created from the latest `main` (frontend `8702be2` = `origin/main`, Phase 34 merged
  through PR #31; backend `93164cf` = `origin/main`). No unmerged earlier phase branch in either repo (`git branch -a
  --no-merged origin/main` empty). The local frontend `main` was stale (`4c44134`) and was fast-forwarded (local only).
- Disk before: C: 14 GB free, D: 336 GB free.
- Design files committed in the frontend (`ed62dc0`): `docs/design/rumah-adat/<provinsi>/*.jpg` (originals `.jfif`,
  bytes unchanged), `docs/design/karakter/rekomendasi-konsep-art-style-karakter.pdf`. The description of every
  reference image, the sampled palette and the plan per house (parts, sizes relative to the player, triangle
  estimates, placement, gates) are in `nusantara-play-fe/docs/design/rumah-adat/README.md`.
- My reading of the images matches the owner's for all four houses. Extra details noticed: Krong Bade's entrance is
  under the FRONT gable (the ridge runs front to back) and its front stair is an open ladder; the stilts stand without
  footings; a scalloped band runs under the floor line. Riau (Selaso Jatuh Kembar) is committed only.

## Step 0: baseline (`main`, before any change)

Production build of `main` (`D:/dev-cache/tmp/phase-35/main-wt`, :3102), headless Chrome + SwiftShader, CPU 4x,
`?debug=1`, 2 rounds; per sample 4 s standing + 4 s walking in the first view, then two orbit views (looking back at
15° pitch, "back-low"; from the west at 60°, "west-high"), 3 s each. **Reference only**: this run overlapped with
type checks and tests on the same machine (Jawa Tengah desktop full 3.4 fps vs 6.2 in the Phase 34 A/B), so the budgets
are judged by the interleaved A/B at step 8, not against these absolute numbers.

| Province | Viewport | Tier | build | fps first view (samples) | back-low fps | west-high fps | draw calls first / back-low / west-high | triangles k first / back-low / west-high | JS gz KB |
|---|---|---|---|---|---|---|---|---|---|
| sumatera-selatan | phone 390x844 dpr2 | full | main | 8.3 (8.9, 7.7) | 7.8 | 8.8 | 43 / 50 / 43 | 19.1 / 22.7 / 20.1 | 608.7 |
| sumatera-selatan | phone 390x844 dpr2 | lite | main | 11.9 (11.5, 12.4) | 13.2 | 14.5 | 35 / 39 / 33 | 10.8 / 13.2 / 10.8 | 608.7 |
| sumatera-selatan | desktop 1440x900 | full | main | 7.1 (6.9, 7.3) | 7.4 | 7.7 | 46 / 68 / 52 | 19.4 / 26.8 / 21.8 | 615.7 |
| sumatera-selatan | desktop 1440x900 | lite | main | 8.6 (9.2, 8.1) | 9.4 | 9.4 | 38 / 51 / 39 | 11.1 / 15.2 / 12 | 615.7 |
| aceh | phone 390x844 dpr2 | full | main | 10.2 (10.2, 10.2) | 10.7 | 11.0 | 34 / 40 / 43 | 18.1 / 20.6 / 19.8 | 608.7 |
| aceh | phone 390x844 dpr2 | lite | main | 16.1 (16, 16.2) | 15.8 | 16.6 | 28 / 28 / 33 | 10.2 / 11.8 / 11.1 | 608.7 |
| aceh | desktop 1440x900 | full | main | 8.2 (8.3, 8.1) | 8.5 | 8.8 | 35 / 55 / 43 | 18.1 / 23.2 / 19.5 | 615.7 |
| aceh | desktop 1440x900 | lite | main | 8.1 (9.3, 6.8) | 8.9 | 8.9 | 29 / 40 / 34 | 10.3 / 12.9 / 11.1 | 615.7 |
| kepulauan-riau | phone 390x844 dpr2 | full | main | 5.9 (5.9, 5.9) | 6.3 | 5.9 | 32 / 50 / 44 | 16.3 / 21.2 / 17.6 | 608.7 |
| kepulauan-riau | phone 390x844 dpr2 | lite | main | 14.2 (13.4, 15) | 15.0 | 15.5 | 24 / 37 / 33 | 10.1 / 12.9 / 10.6 | 608.7 |
| kepulauan-riau | desktop 1440x900 | full | main | 7.4 (7.4, 7.4) | 7.8 | 8.1 | 35 / 61 / 39 | 16.5 / 24.4 / 17.8 | 615.7 |
| kepulauan-riau | desktop 1440x900 | lite | main | 6.9 (7.4, 6.4) | 8.2 | 6.8 | 27 / 45 / 30 | 10.4 / 13.9 / 10.4 | 615.7 |
| jawa-tengah | phone 390x844 dpr2 | full | main | 5.8 (5.4, 6.3) | 6.3 | 6.8 | 29 / 35 / 34 | 18.3 / 20.7 / 20.9 | 608.7 |
| jawa-tengah | phone 390x844 dpr2 | lite | main | 9.9 (8.7, 11.2) | 11.1 | 12.1 | 22 / 24 / 23 | 10.9 / 12.2 / 12.4 | 608.7 |
| jawa-tengah | desktop 1440x900 | full | main | 3.4 (3.3, 3.5) | 3.8 | 3.8 | 30 / 50 / 38 | 18.4 / 23.9 / 21.9 | 568.2 |
| jawa-tengah | desktop 1440x900 | lite | main | 4.7 (4.5, 4.8) | 4.9 | 4.9 | 24 / 37 / 27 | 11 / 14.1 / 12.5 | 615.7 |
| sulawesi-selatan | phone 390x844 dpr2 | full | main | 9.8 (9.5, 10.1) | 9.4 | 9.4 | 30 / 44 / 39 | 14.6 / 17.5 / 15.8 | 608.7 |
| sulawesi-selatan | phone 390x844 dpr2 | lite | main | 15.6 (15.2, 15.9) | 15.2 | 15.3 | 24 / 35 / 30 | 9 / 11 / 9.1 | 608.7 |
| sulawesi-selatan | desktop 1440x900 | full | main | 7.2 (7.2, 7.2) | 7.3 | 7.8 | 33 / 58 / 40 | 14.9 / 20.9 / 16.3 | 615.7 |
| sulawesi-selatan | desktop 1440x900 | lite | main | 8.9 (8.9, 9) | 9.4 | 10.0 | 27 / 46 / 30 | 9.3 / 12.3 / 9.4 | 615.7 |

Village mesh triangles on `main` (merged mesh only; the rest of the triangles are the Nature Kit models): Sumatera
Selatan 2,180 (houses 1,308), Kepulauan Riau 3,674 (1,852), Aceh 2,094 (1,224), Jawa Tengah 3,176 (1,308), Sulawesi
Selatan 2,714 (1,392).
