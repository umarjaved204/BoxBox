# Progress

**Now:** 5.5 done, and with it Stage 5.
**Next:** 6.1

## Stage 0: design
- [x] 0.1 Race rules and lap time model
- [x] 0.2 Architecture, engine types, decision log format

Done when: you can explain how rewind and fair comparison work.

## Stage 1: foundation
- [x] 1.1 Vite, React, TypeScript, Tailwind scaffold
- [x] 1.2 Lint, tests, CI
- [x] 1.3 Empty app deployed

Done when: a push runs all checks and the live URL loads.

## Stage 2: race engine, no UI
- [x] 2.1 Seeded random numbers and types
- [x] 2.2 Lap time, fuel, tyre wear, track config
- [x] 2.3 Pit stops, running order, gaps
- [x] 2.4 Traffic and overtaking
- [x] 2.5 Rival pit strategy (added to the original plan)
- [x] 2.6 Replay from the decision log, timed against the Worker's 10 ms CPU limit
- [x] 2.7 Input checks and lint rules from the Stage 2 review
- [x] 2.8 Spike: time a full replay on a temporary Cloudflare Worker, cold and warm (code stays out of `main`)

Done when: the same seed and decisions give an identical full-race result, and property tests pass.

## Stage 3: playable pit wall
- [x] 3.1 Worker message protocol
- [x] 3.2a Theme, header, timing tower, Next lap, `?seed=`, finish message and worker errors
- [x] 3.2b Play and Pause, speeds, New race, Space key and phone layout
- [x] 3.3 Pit call and tyre choice
- [x] 3.4 Gap chart, and review decision 28 after playtesting
- [x] 3.5 Landing page and How it works

Done when: you can finish a race in the browser, and an undercut can succeed or fail.

## Stage 4: safety cars, rewind and weather
- [x] 4.1 Random and manual safety car, retirements, rival reaction to the safety car
- [x] 4.2 Rewind to any lap
- [x] 4.3 Compare two strategies side by side
- [x] 4.4a Weather rules: dry, damp and wet, two wet-weather tyres, an imperfect forecast, rival reaction. Off on the live site
- [x] 4.4b Weather on screen, and rain turned on

Done when: changing one pit call leaves unrelated random events, including the weather, unchanged.

## Stage 5: predictions and calibration
- [x] 5.1 Monte Carlo in a worker, with progress and cancel
- [x] 5.2 Finishing order chart
- [x] 5.3a Fit tyre wear from OpenF1 data, limits documented. No change to the game
- [x] 5.3b Not needed: no fitted value was clear enough (decision 57)
- [x] 5.4 Add 3 contrasting tracks
- [x] 5.4b Replace them with Singapore, Bahrain and Spa, and set the team colours
- [x] 5.4c Add eight more real circuits, twelve tracks in all
- [x] 5.5 Benchmark runs per second

Done when: the screen stays responsive and the measured speed is in the README.

## Stage 6: accounts, saves, leaderboard
The sign-in and sign-up images in the local `design-ref/` folder are for this stage only. Build nothing from them before it.

- [ ] 6.1 Worker API and D1 schema
- [ ] 6.2 OAuth sign-in and sessions
- [ ] 6.3 Cloud saves with ownership checks
- [ ] 6.4 Server replay verification, CPU time measured
- [ ] 6.5 Leaderboards, rate limits, account deletion

Done when: a saved race loads on another device and a faked score is rejected.

## Stage 7: polish and release
- [ ] 7.1 Final visual polish and animation
- [ ] 7.2 Accessibility and end-to-end tests
- [ ] 7.3 Final README with screenshots, architecture notes, demo video

Done when: a stranger can play a race from the live link without instructions.
