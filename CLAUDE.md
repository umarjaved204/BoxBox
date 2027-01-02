# BoxBox

Unofficial race strategy sandbox. Pick a track, make pit calls, rewind, compare.
Portfolio project. Budget: $0. No multiplayer, live race data or 3D.
The race runs in the browser and guests can play. Accounts, cloud saves and leaderboards are Stage 6.

## Stack
TypeScript (strict), React, Vite, Tailwind, SVG charts, Web Worker, Vitest, fast-check, Playwright,
GitHub Actions, Cloudflare Workers + D1, OAuth sign-in. Python + OpenF1 data offline only, for tyre calibration.

## Engine rules
- `src/engine` is pure TypeScript: no DOM, `Math.random` or `Date`.
- `step(state, decisions)` returns a new state, one lap later. Never mutate the input.
- Config + seed + decision log must reproduce a race exactly.
- Every random number is keyed by seed, lap, car and purpose.
- The engine runs unchanged in the browser and in a Cloudflare Worker.
- Lap count comes from the track file. Never assume a fixed number.
- State never stores a future random outcome.
- Predictions never use the live race's seed.

## Server rules
- Never trust a score or race config from the browser. Replay the decision log and calculate the score.
- Never commit secrets or store passwords.

## Content
- Fictional teams and drivers. Tracks may be real circuits, by plain place name only.
- No official logos, liveries, track maps, series names or sponsor names. Label the app unofficial.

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
