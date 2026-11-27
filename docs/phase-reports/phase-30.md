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
