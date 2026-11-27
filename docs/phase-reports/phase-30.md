# Phase 30: Visual polish (paper map tuning, Krakatau, film scene 5, landscape-phone map layout, login hint)

> Work in progress: this file is filled step by step (commit after every step).

## Step 0: preflight and A/B baseline

**Preflight.**

- Both repos clean. After `git fetch`, no branch is unmerged into `origin/main` in either repo (the frontend's
  `phase-29-local-auth-frontend` was merged by PR #26, `037ff2f`). Branches `phase-30-visual-polish` created from the
  latest `main`: backend `d95bf53`, frontend `037ff2f`.
- Disk: C: 8.1 GB free, D: 342 GB free.
- Local setup for every browser check (as in Phases 26 to 28): local backend on :3002 (`node dist/main`, dev DB in
  Docker), the Phase 19 fake Supabase on :54329 with a real local access token of the Phase 26 seed admin, `next start`
  of a `main` worktree build on :3102 (and of this branch on :3101 later); requests to `api.nusantaralegacy.org` are
  aborted. Production is not contacted.

**Baseline on `main`** (production build, headless Chrome with SwiftShader, CPU 4x, `?debug=1`, 8 s per sample, 3
samples; absolute numbers depend on machine load, so the budget is judged later by an interleaved A/B in one session):

| View | fps | draw calls | triangles |
|---|---|---|---|
| Map full, phone 390x844 dpr 2 | 8.1 (8.0, 7.6, 8.8) | 5 | 12.4k |
| Map lite, phone 390x844 dpr 2 | 17.4 (17.1, 16.6, 18.4) | 4 | 11.9k |
| Map full, desktop 1440x900 | 5.7 (5.7, 5.8, 5.7) | 5 | 12.4k |
| Map lite, desktop 1440x900 | 10.2 (9.2, 10.5, 10.9) | 4 | 11.9k |
| Film scene 5, desktop 1440x900 (full tier) | 17.8 (15.6, 19.2, 18.7) | | |
| Film scene 5, phone 390x844 dpr 2 (full tier) | 27.4 (28.3, 25.2, 28.6) | | |

`/jelajah` JS (gzip of the build's own static files the page loads): full/lite 541.7 KB phone, 548.7 KB desktop; 2d
288.2 KB phone, 295.2 KB desktop.

"Before" screenshots (24: full/lite/2d × 390x844, 844x390, 740x360, 1440x900 × light/dark):
`D:/dev-cache/screens/phase-30/before/`; film scene 5 stills (4 moments × 1440x900, 390x844, 844x390):
`D:/dev-cache/screens/phase-30/film-scene5/before/`. At 844x390 and 740x360 the title card and the reward HUD cover
northern Sumatra and the section (min-height 440 px) is taller than the viewport, as the Phase 28 cleanup list says.

## Steps 1 to 5 (frontend commits)

| Step | Commit | What |
|---|---|---|
| 1 | `0b0dcc8` | Paper map 1.5x slabs (thinner on small islands), 1.3x mountains and cones, fainter seams; Map2D, bumper, film MapArt follow |
| 2 | `3515d01` | Krakatau as its own decorative islet (GVP position), smoking cone, full and lite, not pickable |
| 3 | `b43367a` | Film scene 5 in the paper look (plus a UTF-8 fix of a comment from step 2 and the islet enlarged to 0.16°) |
| 4 | `021e7cd` | Landscape phones: one compact top row, maps framed below it, section fits the viewport, collapsible legend |
| 5 | `cda9e42` | Login hint wording |

## Step 6: verification

| Check | Result |
|---|---|
| `pnpm test` | exit 0, 101 files, 1317 tests passed, 0 failed, 0 skipped |
| `tsc --noEmit` | exit 0 |
| `pnpm lint` | exit 1 as before: 43 errors, 64 warnings (baseline unchanged); all 24 new and touched files have 0 problems, before and after (`git show main:<file>` + `eslint --stdin`) |
| `pnpm check:jelajah` | exit 0, `check:jelajah OK` (no new assets) |
| `pnpm build`, supabase mode (local env: fake Supabase, rewrite to the local backend) | exit 0, `✓ Compiled successfully in 17.1s` |
| `pnpm build`, local mode (`tests/e2e-local/start-frontend.ps1`) | exit 0, `✓ Compiled successfully in 17.1s` |
| axe-core 4.11.1, /jelajah (full + 2d, legend opened on short viewports), /login, /login?reason=jelajah, /signup; 390x844, 1440x900, 844x390, 740x360; light + dark (40 runs) | 0 violations; overflow 0 px everywhere; 14 to 19 "incomplete" contrast nodes on /jelajah (text over the canvas) |
| axe-core, local mode: /login, /signup, /forgot-password (+ `?legacy=1`), /reset-password, /verify-email, /cek-email; 4 viewports × 2 themes (56 runs) | 0 violations, overflow 0 px |
| axe-core, local mode, login after a wrong password (the hint shown), 390x844 + 1440x900, light + dark | 0 violations |
| `node tests/e2e-local/auth-local.e2e.mjs --only=4` (legacy account → hint → reset → sign in) | 6 passed, 0 failed, incl. `login shows "Lupa kata sandi atau punya akun lama? Atur kata sandi baru lewat email."` |
| `--screens-only` | 80 screenshots, `D:/dev-cache/screens/phase-30/auth/` |

**A/B performance** (production builds of `main` (worktree, :3102) and this branch (:3101), interleaved in ONE session,
headless Chrome + SwiftShader, CPU 4x, `?debug=1`, 8 s per sample, 4 samples per build):

| View | `main` fps | branch fps | frame time | budget | draw calls | triangles |
|---|---|---|---|---|---|---|
| Map full, phone 390x844 dpr 2 | 8.7 (8.1, 8.8, 9.0, 8.9) | 8.9 (8.7, 9.1, 9.0, 8.7) | −2.0 % | ≤ +10 % ✔ | 5 / 5 | 12.4k / 12.4k |
| Map full, desktop 1440x900 | 6.4 (6.4, 6.3, 6.5, 6.5) | 6.4 (6.4, 6.3, 6.7, 6.4) | −0.4 % | ≤ +10 % ✔ | 5 / 5 | 12.4k / 12.4k |
| Map lite, phone 390x844 dpr 2 | 15.8 | 15.8 | 0.0 % (fps 100 % of main) | ≥ main − 5 % ✔ | 4 / 4 | 11.9k / 11.9k |
| Map lite, desktop 1440x900 | 9.7 | 9.7 | −0.3 % (fps 100.3 %) | ≥ main − 5 % ✔ | 4 / 4 | 11.9k / 11.9k |
| Film scene 5, desktop 1440x900 | 16.0 (12.9, 17.3, 17.1, 16.7) | 16.5 (16.0, 15.5, 17.3, 17.4) | equal within noise | unchanged | | |
| Film scene 5, phone 390x844 dpr 2 | 29.6 (24.2, 30.7, 31.6, 31.9) | 30.2 (28.8, 31.2, 31.4, 29.2) | equal within noise | unchanged | | |

`main`'s first film sample is a cold start both times (the round order alternates). `/jelajah` JS (gzip of the build's
own static files the page loads): full/lite 541.7 → 543.4 KB phone, 548.7 → 550.4 KB desktop (+1.7 KB, budget 3 KB ✔);
2d 288.2 → 289.5 / 295.2 → 296.5 KB (+1.3 KB). Triangles are equal because the islet's few triangles roughly replace
those of the 8 range mountains that fewer, larger mountains leave out.

**Screenshots** (`D:/dev-cache/screens/phase-30/`):

- `before/` and `after/`: full / lite / 2d × 390x844, 844x390, 740x360, 1440x900 × light / dark (24 each; overflow 0),
  plus `states-*-1440x900-*.png` (Jawa Barat hovered, Sumatera Selatan selected; 3D and 2D).
- `s4final/`: 844x390 and 740x360, full / lite / 2d, and the legend opened.
- `side-by-side-reference.png`: reference | Phase 30 | Phase 28 | Phase 30 dark.
- `film-scene5/before/` and `film-scene5/after/`: scene 5 at 150, 1500, 2700 and 5000 ms, 1440x900, 390x844, 844x390.
- `krakatau-clip2-*.png`, `krakatau-tiny-*.png`: the Sunda Strait magnified (full / lite, light / dark).
- `auth/` (80, new wording) and `auth-before/` (the four Phase 29 `login-invalid-legacy-hint-*` shots).

Disk: C: 8.1 GB free before, 7.7 GB after; D: 342 → 341 GB. Every server started for this phase was stopped; the dev
database containers were already running before the phase and were left running.
