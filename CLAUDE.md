# BoxBox

Unofficial, browser-only race strategy sandbox. Run a 50-lap race, make pit calls, rewind, compare.
Portfolio project. Budget: $0. No backend, accounts, multiplayer, live race data or 3D.

## Stack
TypeScript (strict), React, Vite, Tailwind, Canvas, Web Worker, Vitest, fast-check, Playwright,
GitHub Actions, GitHub Pages. Python + FastF1 offline only, for tyre calibration.

## Engine rules
- `src/engine` is pure TypeScript: no DOM, `Math.random` or `Date`.
- `step(state, decisions)` returns a new state, one lap later. Never mutate the input.
- Config + seed + decision log must reproduce a race exactly.
- Every random number is keyed by seed, lap, car and purpose.
- State never stores a future random outcome.
- Predictions never use the live race's seed.

## Content
- Fictional teams, drivers and track. No official logos. Label the app unofficial.

## Workflow
- One milestone at a time, one branch and pull request each. Plan first and wait for approval.
- The user runs all Git and GitHub operations. Never commit, push, open or merge PRs, or delete
  branches. Give commands in copy-ready blocks and wait for the results.
- No AI attribution anywhere.
- Before calling a milestone done, run lint, typecheck, tests and build, and show the real results.
- Keep replies short. Read only the files you need.

## Docs
- `docs/ARCHITECTURE.md`: race rules, lap time model, types, worker messages. Update it with the code.
- `docs/DECISIONS.md`: why things are the way they are. Add an entry when a choice changes.
- `docs/PROGRESS.md`: milestone status. Update it at the end of each milestone.
