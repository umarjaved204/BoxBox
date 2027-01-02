# Decisions

Newest last. When a choice changes, add an entry that names the one it replaces.

## 1. The name is BoxBox
"Box, box" is the radio call to pit. The tagline is "unofficial race strategy sandbox". Teams, drivers and the track are fictional, and there are no official logos.

## 2. Everything runs in the browser
The budget is $0 and nothing needs a server. The cost is no accounts and no shared races.

## 3. The race advances one lap at a time
Strategy calls are made per lap, so finer steps would add work without adding choices. The cost is that on-track battles are approximate.

## 4. Random numbers are keyed, not drawn in sequence
With a sequential generator, one extra draw changes every later one, so a new pit call would reshuffle the whole race. Keying by seed, lap, car and purpose keeps unrelated luck unchanged and makes comparisons fair.

## 5. Rewind replays from the grid
At most 50 steps for 20 cars should be fast enough, and replay has to exist anyway. Add snapshots only if measurements show a problem.

## 6. Rivals follow rules and react after a rewind
Undercuts mean little if rivals ignore them. Fixed rules are easy to test and need no log entries, because the engine can recalculate them. After a rewind, rivals respond to the new situation instead of repeating their old stops.

## 7. Predictions use different seeds from the live race
Reusing the race seed would reveal the exact safety cars to come. Each run gets its own seed, and state never stores a future outcome.

## 8. Two compounds are required, with a 30 s penalty
The rule forces at least one stop. A time penalty keeps the car in the results, which is easier to understand and compare than a disqualification.

## 9. A safety car starts on the lap after its trigger
The player sees it before making the first call it affects. The cost is that a stop on the trigger lap always pays the full pit loss.

## 10. The player controls one of 20 cars on one track
One car keeps the decisions focused. The track is stored as JSON, so more can be added without engine changes.

## 11. Predictions get their own worker
Long runs cannot block the live race, and cancelling is simply terminating the worker.

## 12. A backend for accounts, saves and leaderboards (replaces 2)
Saves should work across devices and scores should be verified, which needs a server. It arrives in Stage 6, and guests can still play without it. The cost is handling sign-in, personal data and free plan limits.

## 13. Cloudflare hosts the site and the backend
The site, API and database share one free platform, and the Worker can run the TypeScript engine directly. This replaces the earlier GitHub Pages plan before anything was deployed there.

## 14. Several tracks, each with its own lap count (replaces the single track in 10)
Different distances, wear and pit loss make different strategies work. Development starts with one 50-lap track, and more arrive in Stage 5.

## 15. The server verifies scores by replay
A score sent by the browser can be faked. Replaying the decision log with the same engine cannot be fooled by a false time. The cost is that a replay must fit in the Worker's CPU limit.

## 16. Open: players can practise a leaderboard seed
Settle this before leaderboards in 6.5. Fixed seeds make results comparable, but the seed is public and the engine runs in the browser. Players can rewind, or run a search, until they find the best plan. Replay proves a result is possible, not that it was a first attempt.

Proposal: accept this and label the boards "best strategy found". Ban manual safety cars in ranked races, because the player could call one whenever it helped. The alternative is to keep the seed on the server and reveal the race lap by lap, which costs many more requests and stops ranked races from running in the browser alone.

## 17. Open: which maths functions the engine may use
Settle this before the lap time model in 2.2. JavaScript lets engines approximate many `Math` functions, including `Math.exp`, `Math.log` and `Math.pow`, and `**` has the same problem. A tiny difference could flip an overtake, so the server's replay could give a different result from the one the player saw.

Proposal: use only `+ - * /`, comparisons, `Math.min`, `Math.max` and the integer operations in the random hash, write squares as `x * x`, and enforce it with lint. The current formulas need nothing else.

## 18. Open: a replay does not reliably fit the free CPU limit
Measured on a temporary Cloudflare Worker in 2.8. Measure again with the real API in 6.4, and settle it before leaderboards in 6.5. A free Worker request gets 10 ms of CPU time.

Measured in 2.6: a 70-lap replay with 20 cars and two player stops, in 40 new Node 24 processes on a laptop (Intel i5-1235U).

| Run in the process | Median | 95th percentile |
|---|---|---|
| First | 16.6 ms | 29.1 ms |
| Second | 5.4 ms | 9.6 ms |
| After 300 runs | 1.2 ms | 1.6 ms |

A second set of 20 first runs had a median of 12.1 ms, so first runs vary a lot. The cost is mostly code running for the first time: no single part stands out, and removing the rivals or traffic only brought the median to just under 10 ms. CI does not enforce a time.

Measured in 2.8: the same kind of replay on a temporary Worker on the free plan, one replay per request. CPU times come from `wrangler tail`, in whole milliseconds. Cold means the first request a copy of the Worker handles.

| Replay | Samples | Median | 95th percentile | Maximum | Over 10 ms |
|---|---|---|---|---|---|
| Cold, one after each redeploy | 20 | 7 ms | 13 ms | 15 ms | 5 |
| Cold, during the warm test | 19 | 7 ms | 15 ms | 15 ms | 6 |
| Warm | 281 | 2 ms | 7 ms | 17 ms | 4 |

Requests that did no engine work took 0 to 1 ms. Every result matched Node exactly. Cloudflare stopped none of the requests over 10 ms, but that is not a pass, because the documented limit is still 10 ms. Keeping the Worker warm is not enough either: 300 requests in a row were spread over 19 copies, and some warm replays went over. All requests went through one Cloudflare location on one day.

Leading option, not a final design: split a replay over several requests. The paid plan has a higher limit but breaks the $0 budget.

For 6.4:
- Keep any race state carried between requests on the server, or sign it and have the server check the signature. Never trust state sent back by the browser.
- Measure the split replay on Cloudflare too, and judge it by the cold 95th percentile.

Measured again in 5.5, now with safety cars and rain in the engine: a 62-lap replay at Singapore with two player stops, in 40 new Node 24 processes on the same laptop, on battery.

| Run in the process | Median | 95th percentile |
|---|---|---|
| First | 25.0 ms | 31.3 ms |
| Second | 10.1 ms | 13.4 ms |
| After 300 runs | 3.0 ms | 5.6 ms |

Battery power roughly halves this laptop's speed (decision 62), and the power state in 2.6 was not written down, so the two tables cannot be compared directly. Expect 6.4 to be no better than 2.8.

## 19. TypeScript 6.0, not 7
The current `typescript-eslint` (8.79.0) accepts only TypeScript versions below 6.1, and lint enforces the engine rules. Upgrade when it supports 7.

## 20. Lapped cars do not cause traffic
Traffic compares total race times, so a car only meets the cars next to it in the running order. A lapped car never holds up the leader, and there are no blue flags. Modelling it would need positions around the lap, which a lap-by-lap engine does not have.

This is a known limitation. In a prototype with a 90 s base lap, the gap from first to last reached 73 s over 50 laps and 108 s over 78 laps, so lapping would matter mainly in long races. Decision 58 has the figures for the tracks added in 5.4.

## 21. The engine may use only three Math functions (settles 17)
`Math.min`, `Math.max` and `Math.imul` give the same result in every JavaScript engine. Lint bans the rest, and `**`, in `src/engine`.

## 22. Rival strategy comes before replay and timing
This swaps 2.5 and 2.6. Otherwise the timing would leave out rival decisions, and the saved full-race result would change one milestone later.

## 23. A passed car gives way, and the grid starts 0.4 s apart (built in 2.3 and 2.4)
Under the first rules, a car could pass, be held 0.4 s behind the next car and land level with the car it had just passed. The tie rule then undid the pass. Now the attacker moves ahead and the cars behind it are pushed back to keep 0.4 s gaps. The grid gap rises from 0.2 s to match.

## 24. Rivals stop only when it helps (built in 2.5)
Once a rival has used two compounds, it stops again only if the predicted time on new tyres plus pit loss beats staying out. In a prototype without this, 28% of cars made extra stops, mostly in the last 10 laps. Rivals also cover an undercut only from a car that was behind them, because one already ahead is not a threat.

## 25. Safety car and retirement fields wait for 4.1
Nothing in Stage 2 would use them, and unused fields would need tests and validation anyway.

## 26. Drivers are stored in TypeScript, tracks and tyres in JSON
TypeScript reads `"soft"` in a JSON file as any string, so a driver's start compound would fail type checks.

## 27. Weather is added as milestone 4.4
Rain changes which tyre is right in the middle of a race, which adds strategy choices that dry races cannot. It comes last in Stage 4 because it builds on the rival rules and on rewind, and before the predictions in Stage 5 so they include it from the start. The other tracks stay in Stage 5.

The forecast is imperfect on purpose. A perfect one would make the right call obvious and would reveal future random outcomes. The two-compound rule is dropped for a car that has used an intermediate or wet tyre, because the weather has already forced its strategy.

The cost is more rules to balance: two more tyres, and rivals that must handle a changing track.

## 28. Rivals cover an undercut from a tyre age of 14 laps
Measured over 500 seeds on the first track, with all 20 cars following the rival rules. The first stop is the typical (median) lap for each starting compound.

| Minimum tyre age | Soft | Medium | Hard | Passes per race | Cars stopping twice |
|---|---|---|---|---|---|
| 10 | 14 | 16 | 19 | 33 | 8% |
| 12 | 14 | 16 | 19 | 33 | 8% |
| **14** | 14 | 20 | 33 | 39 | 4% |
| 16 | 14 | 20 | 33 | 37 | 0% |
| Never cover | 14 | 21 | 36 | 44 | 0% |

At 10 or 12 laps, covering pulled medium and hard starters in soon after the soft starters, so the starting compound mattered much less. At 14 they run close to their natural length, and rivals still cover.

The trade-offs are about 39 passes per race, and an easier undercut against rivals on tyres 10 to 13 laps old. Most passes come from cars that have stopped catching cars that have not. The driver list stays as it is, although its four hard starters are the main reason for the high count: with them on mediums, and covering from 10 laps, it was 15.

**Kept after the 3.4 playtest.** Two more measurements were made with the player driving car 11.

Undercut attempts over 500 seeds, as defined in decision 29:

| Minimum tyre age | 10 | 12 | **14** | 16 |
|---|---|---|---|---|
| Attempts that work | 17% | 22% | 40% | 57% |
| Attempts on laps 8 to 13 that work | 12% | 23% | 90% | 98% |

Early attempts work so often at 14 because rivals on younger tyres may not answer. But most of those places are lost again. This is how often the player finishes ahead of Haddix, the car ahead on the grid, over 200 seeds with one stop for hards:

| Player boxes on lap | 8 | 10 | 12 | 13 | 14 | 16 | 20 |
|---|---|---|---|---|---|---|---|
| Cover from 12 laps | 6% | 21% | 6% | 7% | 8% | 13% | 4% |
| Cover from 14 laps | 6% | 20% | 43% | 48% | 8% | 13% | 4% |

At 14, the best moment is just before the rival may answer, and going too early costs places later. At 12 that choice disappears.

These figures are from before 4.1, without safety cars or retirements, which will move them.

## 29. The player drives car 11, Anton Brisk
Measured over 60 seeds for each car on the first track. An attempt is a first stop on laps 8 to 30, within 2.5 s of a car ahead that has not stopped and then stops within 5 laps. It works if the player is ahead one lap after the rival's stop.

For car 11, 44% of attempts worked, and 59 of 60 races had at least one. Across all cars it was 23%. Car 13 had a higher share, 59%, but a chance in only 20 races. One race can hold several attempts, so these are guides, not exact odds. They are also from before 4.1 added safety cars. A car picker can come later.

## 30. The gap chart uses SVG, not Canvas
It has only 20 lines of 51 points. SVG resizes by itself, stays sharp and can be tested without a browser. Canvas would need extra code for all three.

Built in 3.4. It compares the player with one rival at a time, because 20 coloured lines cannot be told apart. The SVG is stretched to fit its box, and the labels are HTML on top, so text keeps its size on every screen.

## 31. The config is sent to the worker once
The first design sent it back inside every race state. It never changes during a race, so the worker keeps it and replies carry only the lap and the cars. Race and request IDs let the page ignore replies that are out of date.

## 32. Stage 3 includes the design and a landing page
The pit wall gets its final colours, fonts and phone layout as it is built, instead of in 7.1, so the screens are not built twice. 3.2 is split in two to keep the pull requests small, and 3.5 adds a landing page once the pit wall works.

## 33. Font files are in the repo
Barlow Condensed is for headings, Inter for text and IBM Plex Mono for timing numbers. The files and their licences are in `public/fonts`, so the site needs no font package and sends no requests to a font service, and the licences are published with the fonts. Only the Latin characters are included. A name with other letters would fall back to a system font.

## 34. The seed is random unless the address sets one
A fixed seed would give every visitor the same race. `?seed=` makes any race repeatable and easy to share without accounts or storage.

## 35. Play runs at 4, 2 or 1 seconds per lap
These are 1x, 2x and 4x. A 50-lap race takes about 200, 100 or 50 seconds. The first speeds were twice as fast, and were slowed down after the 3.4 playtest.

## 36. Keys can make a pit call
S, M, H or 1, 2, 3 set the call for the next lap, and Esc returns to staying out. This replaces the earlier rule that keys never box. The risk was an accidental stop, so a key only arms the call: the bar turns red and names the lap and tyre, and the call can be cancelled until that lap starts.

The choices are radio buttons, not toggle buttons, so Space still plays or pauses after a click and cannot cancel a call.

## 37. The race opens at `#race`, without a router
There are only two screens. A hash works with Back and reload, and needs no router package or server rule. Links with `?seed=` skip the landing page, so shared races still open directly.

## 38. The landing page shows a car and a real race
The car in the hero is fictional, with no logos or lettering. The chart below it is a real simulated race, seed 297 since 4.4b (decision 49), where boxing on lap 16 undercuts Haddix and lap 17 is too late. `tests/undercut.test.ts` checks both, so a change to the engine cannot quietly make the text wrong.

The page does not mention leaderboards, rewind or other tracks until they exist.

## 39. The field closes up from the second safety car lap
The first design closed it up on the first lap too. The 12 s stop was then added to a pack that was already tight, so a safety car stop finished worse than an earlier one. Measured in a prototype over 325 races where the safety car first came out on laps 17 to 30, with one stop for hards:

| The player's only stop | Average finish, closing up at once | Average finish, gaps held for one lap |
|---|---|---|
| Lap 16, before the safety car | 8.2 | 10.0 |
| First safety car lap | 10.0 | **7.1** |
| Third safety car lap | 14.7 | 14.8 |
| Two laps after it ends | 16.5 | 17.4 |

The cost is that stopping on the first safety car lap is usually right. The choice is in the laps before it: stop now, or wait and hope.

## 40. No car laps faster than its own pace behind the safety car
Closing a gap of more than about 57 s by 70% in one lap needs a lap faster than the car can drive. The prototype produced one of 81 s on a 90 s track. A car far back now takes more laps to reach the pack.

## 41. The example race is seed 9 (updates 38)
With the 4.1 rules, seed 1 has a safety car on laps 14 to 19, so its undercut no longer works. In seed 9, boxing on lap 16 still beats Haddix, lap 17 is still too late, and the race has no safety car or retirement. Links with `?seed=` from before 4.1 now give different races.

## 42. Comparing runs needs no worker message
Built in 4.3. The page already holds every lap of the run that is rewound, so it can keep that run and show it next to the new one. This replaces the planned `compare` message, which would have replayed two logs.

Only one run is kept. A rewind replaces it if the run being left got at least as far, so a short second try does not push out a finished race. Choosing or naming runs was left out to keep the page simple.

## 43. The forecast is a rain front
Built in 4.4a. A forecast made from the real future would leak it. Instead, a front appears with an estimate of when it arrives, and later draws decide whether it is late or misses. The state holds only what everyone can see now.

The forecast is never early: rain comes on the expected lap, later, or not at all. By the rules, 26% of fronts miss. Inside 50-lap races 23% do, because the finish cuts some fronts short. Rain that comes in a race is on time 25% of the time and 1.6 laps late on average.

4.4b must show a likelihood that matches these rules, not the 70% in the draft. The chance that a front `n` laps away brings rain, leaving the finish aside, is `(0.71 / 0.75)^n`:

| Laps away | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Chance | 95% | 90% | 85% | 80% | 76% | 72% | 68% | 65% |

## 44. 4.4 is split in two
4.4a adds the weather rules with the chance of rain at 0, so the live site does not change. 4.4b adds the screen and turns rain on. Together they would be too large for one pull request.

## 45. For Stage 6: which runs may rank, and what a replay proves
Nothing is built for this yet. It adds to decision 16.

- A rewound run, or a run with a manual safety car, must not rank as a normal run.
- A manual safety car is in the decision log, so the server can see it. A rewind is not: the log of a rewound run looks like any other. Stage 6 has to decide how to tell them apart, without trusting the browser.
- Seeds can be studied in advance. Replaying a log proves that the run is valid, not that it was played blind.

## 46. Rain strategy is judged on races where the plans differ
Six plans for the player's car were compared over 4,000 seeds with `rainChance` at 0.012. 1,782 races had a front, including 562 where it only missed. Races where the player retired are left out.

| Measure | Races | Highest share of best or tied finishes |
|---|---|---|
| With ties | 1,782 | 65% |
| Only races where the plans differ | 1,277 | 51% |

The first measure was dropped. In 505 races, mostly missed fronts, all six plans finish in the same place, so each counts as best. That adds 28 points to every plan, and no change to the values would remove it. 51% was accepted, and the tyre values were kept. The plan with the best average finish was not the one that was most often best.

These figures come from the prototype. The finished engine gives 64% and 50% on the same seeds.

Checked again in 4.4b with rain on: still 64% and 50%. Check it in Stage 5 for each new track.

Run again in 5.4, the same script gives 53% for the best plan at Alder Park, which is intermediates one lap before the rain. Copying the rivals is at 50%. Decision 58 compares the tracks with these figures.

## 47. A rival can undo its stop for rain
Settled in 4.4b: the rule stays as it is. The boldest rivals fit intermediates one lap before the rain is expected. If the front then stands still, the track is still dry, so they go straight back to slicks on the next lap. This happens in 21% of races with a front, to about 6 cars each time.

Three changes were measured on the 4,000 seeds of decision 46. Each one stops it. The limit was that copying the rival rules may be best or tied in at most 52% of the races where the plans differ.

| Rule | Copying the rivals | Best plan |
|---|---|---|
| As it is | 50% | 50%, copying the rivals |
| Keep rain tyres while rain is 1 lap away | 58% | 58%, copying the rivals |
| Keep rain tyres while rain is 3 laps away or less | 58% | 58%, copying the rivals |
| Never stop before the rain | 37% | 46%, intermediates one lap before the rain |

The first two changes are over the limit. The last is within it, but no rival would then act on a forecast, and the player would have the early stop to themselves. It was not part of the approved plan, so it was left out.

## 48. The forecast shows the chance of rain before the finish
This updates decision 43, whose table leaves the finish aside. A front 3 laps away with 4 laps to go is much less likely to matter, so the page counts only rain that can still fall in the race. If a front cannot arrive in time, it says that rain is expected after the finish.

Checked on 100,000 seeds of Alder Park. In the first part of the table, the front has at least 8 laps to spare:

| Forecast | Shown | Rain came |
|---|---|---|
| 1 lap away | 95% | 94.6% |
| 2 laps | 90% | 89.8% |
| 3 laps | 85% | 85.0% |
| 4 laps | 80% | 80.8% |
| 5 laps | 76% | 76.5% |
| 6 laps | 72% | 72.3% |
| 7 laps | 68% | 68.7% |
| 8 laps | 65% | 65.6% |
| Near the finish, 0 to 19% | 13.9% | 13.1% |
| Near the finish, 20 to 39% | 30.7% | 29.8% |
| Near the finish, 40 to 59% | 49.9% | 50.3% |
| Near the finish, 60 to 79% | 71.0% | 71.6% |
| Near the finish, 80 to 99% | 88.3% | 88.3% |

Rain was never earlier than forecast. `tests/weather.test.ts` repeats the check on fewer seeds.

## 49. The example race is seed 297 (updates 41)
With rain on, seed 9 gets rain on lap 12. In seed 297, boxing on lap 16 beats Haddix, lap 17 is too late, and the race has no rain, forecast, safety car or retirement. `tests/undercut.test.ts` checks all of it. Links with `?seed=` from before 4.4b can now give different races.

## 50. Tyre data comes before the new tracks
This swaps 5.3 and 5.4. Each track is balanced around the tyre values, so changing those afterwards would mean balancing every track twice. The tyre work is also split: 5.3a fits the data and reports it, and 5.3b changes the game.

## 51. A prediction follows the next call, then the rival rules
Built in 5.1. This replaces the planned list of future stops, because no screen lets the player enter one. Staying out for the rest of the race would not be a fair guess either. The cost is that a prediction is not about the player's own plan, so the choice is labelled "Stay out this lap" and every result says what happens after it.

## 52. 1,000 runs, when the player asks
A percentage is then within about 3 points, 95% of the time. In Edge on the development laptop, predictions took from 0.8 to 3.1 s across four tests, and decision 62 gives the likely causes of that spread. Predicting on every lap would use battery on phones and often be out of date at 4x. Decision 62 measures the speed properly.

## 53. Fitted tyre values must earn their place
For 5.3a. A fitted value replaces a hand-picked one only if its uncertainty is small and soft, medium and hard keep their order. The exact limit is written down before any fit is run. If the fit does not beat today's values on the 2025 races, which it has not seen, no tyre value changes. Rain tyres stay hand-picked.

## 54. For Stage 6: whether runs that used predictions can rank
Nothing is built for this yet. It adds to decisions 16 and 45. A prediction gives the player information that a run without one does not have. It never shows the real future, because it does not use the race's seed. Stage 6 has to decide whether such runs can rank. The decision log does not show that a prediction was used, and the browser cannot be trusted to say so.

## 55. When two predicted calls are too close to separate
Built in 5.2. The page says so only if both the chance of the top 10 and the average finish differ by less than chance could explain, at 95%. One figure is not enough. Near the front, every call gives the top 10. In the middle, two calls can have almost the same average but a different chance of the top 10.

The check treats the two sets of runs as unrelated. They share their luck, so the real error is usually smaller, and a small real difference can still be called too close. That is the safer mistake.

## 56. Tyre data comes from OpenF1, not FastF1 (updates 53)
FastF1 was the plan from the start. Version 3.10 signs in to an F1 account before it downloads anything, including past races. Without one, F1's timing server answers 401, and the docs ask for an F1TV Access subscription. The budget is $0.

[OpenF1](https://openf1.org/) is free, needs no account and covers the same seasons, 2023 to 2025. Its data is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), so it can only be used for non-commercial work and must be credited. The licence applies to the data, not to this code. Downloads stay out of Git.

OpenF1 lists stints one or two laps early in some races. Its pit-out laps were right in every race compared with another source, so the script uses those to decide when a stint starts. `scripts/calibrate/README.md` has the checks.

## 57. The tyre values stay hand-picked
The result of 5.3a. None of the five fitted values passed the rule written down before the fit (`scripts/calibrate/RULE.md`). The soft wear and both offsets are too uncertain. Medium and hard wear are precise enough, but the data cannot tell which of them is higher. On the 2025 races, today's values had a slightly smaller error than the fitted ones.

So 5.3b has nothing to put in and is skipped. Races, seeds and balance stay as they are. The cliffs were never going to be replaced, because long stints mostly come from tyres that were doing well. `scripts/calibrate/README.md` has the numbers and limits.

## 58. Three more tracks, each with its own best plan
Built in 5.4. Port Sella and Greywater changed from their drafts:

- **Port Sella** went from 70 laps of 72 s to 64 laps of 76 s, with more wear (0.8 instead of 0.6). In the draft, cars were lapped in 42% of dry races, and lapped cars do not cause traffic (decision 20).
- **Greywater** went from 40 laps to 44, with a slower stop (23 s instead of 20 s) and a little less rain. In the draft, fitting intermediates one lap before the rain was best in 58% of the races where plans differ.

Stops and lapping are from 500 races, and the rain rows from 4,000 seeds, with the plans of decision 46. In the dry races, every car follows the rival rules.

| | Alder Park | Port Sella | Cinder Flats | Greywater |
|---|---|---|---|---|
| Typical first stop, soft / medium / hard starters | 15 / 18 / 21 | 17 / 19 / 21 | 10 / 14 / 21 | 13 / 17 / 22 |
| Cars that stop twice or more in the dry | 19% | 56% | 100% | 10% |
| Dry races where a car is lapped | 0% | 5% | 0% | 0% |
| Races where a car is lapped, rain included | 6% | 17% | 4% | 4% |
| Races with a rain front | 46% | 40% | 25% | 68% |
| Races with rain | 32% | 28% | 17% | 48% |
| Best rain plan, where plans differ | 53% | 51% | 53% | 51% |

Rivals keep the same fixed ages everywhere: 14 laps to cover a stop and 10 for a cheap one (decision 28). Their stops still follow the wear on each track, so no track needs its own rule.

Lapping is most common at Port Sella in the rain. It is 3% of all cars there, rain included, or about three or four cars each time. That was accepted.

## 59. Three real circuits replace the made-up ones (replaces 58, updates 1)
Built in 5.4b. Singapore, Bahrain and Spa replace Port Sella, Cinder Flats and Greywater, because people recognise them. Alder Park stays, so the example race and older links still work. Links to the three removed tracks show a message and open Alder Park.

Only plain place names are used: no logos, track maps, series names or sponsor names. Teams and drivers stay fictional. That lowers the trademark risk, but this is not legal advice.

**Measured** from OpenF1, 2023 to 2025: lap time, stop cost and tyre wear. Each is the middle value of the dry races, with two exceptions. Singapore's stop cost is from 2025 only, because it fell from about 29 s to 23.5 s that year. Spa had one dry race, 2024, so its values are the least certain. `scripts/calibrate/README.md` has every race.

**Chosen by hand:** the chance of rain, because three seasons are too few to measure it, and the cost of a stop behind the safety car.

Balance, measured as in decision 58:

| | Singapore | Bahrain | Spa |
|---|---|---|---|
| Typical first stop, soft / medium / hard starters | 14 / 18 / 24 | 8 / 13 / 19 | 9 / 14 / 20 |
| Cars that stop twice or more in the dry | 80% | 100% | 48% |
| Dry races where a car is lapped | 0% | 0% | 0% |
| Races where a car is lapped, rain included | 9% | 2% | 1% |
| Races with a rain front | 53% | 16% | 68% |
| Races with rain | 39% | 11% | 48% |
| Best rain plan, where plans differ | 52% | 47% | 53% |

The cost is less contrast: medium and hard is the best one-stop at all three. At Bahrain every rival stops twice, although one stop is 0.9 s faster on paper. Passing is equally easy on every track, so Singapore does not feel as tight as the real one.

## 60. Team colours are set by hand
Built in 5.4b. They replace evenly spaced colours, and are in the style of a modern grid: one plain colour per team, with no liveries or logos. Each one has at least 3:1 contrast with the panel, and the team name is always shown, so colour is never the only sign.

## 61. Eight more real circuits, twelve tracks in all (adds to 59)
Built in 5.4c: Silverstone, Monza, Miami, Suzuka, Melbourne, Austin, Jeddah and Abu Dhabi. They are measured and named as in decision 59. Lap counts are the usual race distances from Jolpica.

All 24 circuits raced in 2023 to 2025 were measured. The other 13 that are not in the game were left out for these reasons:

- **Cars are lapped too often:** Monaco, Barcelona, Montreal, Spielberg, Hungaroring, Zandvoort, Mexico City and Interlagos. A car was lapped in 27% to 47% of 100 dry races, and lapped cars do not cause traffic (decision 20). They could be added if that changes.
- **Too much like one already there:** Baku, Las Vegas, Shanghai and Imola.
- **Wear too uncertain:** Qatar, from 0.21 to 1.47 times the game's.

Balance, measured as in decision 58:

| | Cars that stop twice or more in the dry | Dry races with a lapped car | With rain included | Races with rain | Best rain plan, where plans differ |
|---|---|---|---|---|---|
| Silverstone | 18% | 0% | 10% | 45% | 55% |
| Monza | 59% | 0% | 6% | 24% | 51% |
| Miami | 32% | 0% | 9% | 31% | 54% |
| Suzuka | 100% | 0% | 9% | 41% | 47% |
| Melbourne | 36% | 0% | 15% | 37% | 55% |
| Austin | 40% | 0% | 3% | 17% | 55% |
| Jeddah | 12% | 0% | 1% | 7% | 54% |
| Abu Dhabi | 98% | 0% | 2% | 8% | 52% |

Silverstone had one dry race, and Melbourne and Miami had two. Wear moved a lot between seasons at Monza (0.41 to 2.13), Suzuka (0.89 to 2.69) and Melbourne (0.35 to 1.32), so those are rough.

New race uses a dropdown, because a card for each track does not fit on a phone.

## 62. Predictions are fast enough, so the engine stays as it is
Measured in 5.5. The goal was 1,000 runs from the grid in under 3 s on a laptop and 6 s on a phone.

The README has the browser figures. They come from the worker's own clock, in the production build in Chrome 159 without a visible window, on an Intel i5-1235U. Plugged in, every case passes. On battery, Singapore from the grid takes 3.3 s, just over. Edge 159 on battery took 3.2 s at Spa from the grid and 1.7 s from half distance. No phone has been measured.

**Why the speed varies:** the laptop, not the code. The same program ran about 1,440 to 1,790 races per second on the processor's fast cores and 1,030 to 1,140 on its slow ones. Battery power roughly halves the speed again. This probably explains the spread in decision 52.

**Does the page stay smooth?** At 4x in Chrome on battery, no pause over 50 ms fell on a prediction starting or finishing in 14 logged predictions. Page load and the first laps caused pauses of 50 to 90 ms. In an earlier test of 7 predictions there was one pause of 320 ms. Its cause is not known, and it did not come back.

**Why nothing was sped up:** a profile showed the time spread over many small parts. The largest single one, finding each car's driver, was replaced with a lookup, which made no gain, so it was taken out.

**Why not Vitest's benchmark tool:** it was the plan, but it loads modules in a way that made the engine about half as fast, and it warns about this itself. `npm run bench` bundles the engine with Vite instead, as the site does. CI does not check times, because its machines vary too much. `npm test` gives each test 30 s, because the default 5 s was not enough on battery.
