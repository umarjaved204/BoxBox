# Architecture

BoxBox simulates a race one lap at a time in a pure engine. The UI sends a decision to a Web Worker, the worker runs the engine, and the UI draws the state that comes back.

```
UI decision -> Worker -> Pure engine -> New race state -> UI
```

Races run entirely in the browser. From Stage 6, a Cloudflare Worker adds accounts, saves and leaderboards, and runs the same engine to verify scores.

Numbers marked * are starting values chosen by hand. Milestone 5.3a checked the dry tyre values against real races, and none of the fitted values was clear enough to replace them (decision 57).

## Race rules

- Races on one fictional track and eleven real circuits, where it can rain (see Weather). Each track file sets its own lap count, pace, tyre wear, pit loss and chance of rain. The values below are for the first one, Alder Park, which has 50 laps. The others are in the table of tracks.
- 20 cars in 10 fictional teams. The player controls one car.
- The grid order is fixed in the config. Each car starts 0.4 s* behind the one ahead.
- Slicks are soft, medium and hard. Each car must use at least two compounds, or 30 s is added to its time at the finish. Using an intermediate or wet tyre lifts this rule.
- **Pit calls:** a call for lap L means the car stops at the end of lap L and starts lap L+1 on new tyres. Calls on the final lap are invalid.
- **Pit cost:** 22 s* normally, 12 s* when lap L is run under the safety car.
- **Retirements:** each car has a 0.08%* chance per lap, about 0.8 retirements over 50 laps. A car that retires on lap L does not complete it, and any pit call it had is void. It keeps its time from the last full lap, sits below every running car and gets no 30 s penalty.
- **Safety car triggers:** a retirement (50%* chance), a random incident (0.5%* per lap) or a manual call by the player. Any trigger on lap L brings the safety car out from lap L+1, so the player always sees it before the first call it affects. Triggers are ignored while it is already out. Calls on the final lap are invalid.
- **Safety car end:** it stays for at least 3 laps*, then has a 50%* chance of leaving at the end of each lap.

### Simplifications

- Every running car completes the full race distance. Known limitation: lapped cars do not cause traffic, and there are no blue flags (decision 20).
- Pit stops have no random delay, and teammates never queue in the pits.
- Rain does not change passing, retirements, safety cars or tyre wear.
- There are no tyre warm-up, DRS, damage or team orders.

## Lap time model

```
lap time = base pace + driver + compound + tyre wear + fuel + noise   (then traffic)
```

| Term | Value |
|---|---|
| Base pace | 90 s*, from the track |
| Driver | 0 to 1.2 s* per car, from config |
| Compound and wear | tables below. The compound part depends on the track condition |
| Fuel | 0.032 s* x laps remaining after this one |
| Noise | `(u1 + u2 - 1) x 0.4` s*, from two keyed draws |

Wear is `track wear factor x (linear x age + 0.02 x max(0, age - cliff)^2)`, where age is the wear already on the tyre at the start of the lap. The first track's wear factor is 1. `tyreWear` in `tyres.ts` calculates wear, and `lapTime` in `laptime.ts` adds up all the terms before traffic.

| Compound | Offset (s) | Linear (s per lap) | Cliff (laps) |
|---|---|---|---|
| Soft* | 0 | 0.090 | 14 |
| Medium* | 0.5 | 0.055 | 23 |
| Hard* | 0.8 | 0.035 | 34 |
| Intermediate* | 5 | 0.060 | 25 |
| Wet* | 8 | 0.060 | 30 |

The offsets above are for a dry track. Seconds per lap for a new tyre on each track condition:

| Compound | Dry | Damp | Wet |
|---|---|---|---|
| Soft* | 0 | 8 | 20 |
| Medium* | 0.5 | 8.3 | 20.5 |
| Hard* | 0.8 | 8.6 | 21 |
| Intermediate* | 5 | 4 | 8.5 |
| Wet* | 8 | 6.5 | 7 |

On the 50-lap first track, a check of tyre time plus green-flag pit cost, with no traffic or noise, puts the best soft/hard, soft/medium and medium/hard one-stops within 2.3 s of each other. The best two-stop is about 4 s slower than the best one-stop. No plan is obviously right, so traffic and safety cars can decide it. `tests/strategy.test.ts` checks these numbers.

### Tracks

| Track | Laps | Base pace | Wear factor | Stop | Behind the safety car | Rain front per lap |
|---|---|---|---|---|---|---|
| Alder Park | 50 | 90 s* | 1* | 22 s* | 12 s* | 0.012* |
| Singapore | 62 | 95 s | 1.1 | 23.5 s | 13 s* | 0.012* |
| Bahrain | 57 | 96 s | 2 | 25 s | 13 s* | 0.003* |
| Spa | 44 | 106 s | 1.8 | 19 s | 10 s* | 0.025* |
| Silverstone | 52 | 91 s | 0.7 | 19.5 s | 11 s* | 0.018* |
| Monza | 53 | 82 s | 1.5 | 26 s | 14 s* | 0.008* |
| Miami | 57 | 90 s | 0.8 | 21 s | 11 s* | 0.01* |
| Suzuka | 53 | 94 s | 2.1 | 23.5 s | 13 s* | 0.015* |
| Melbourne | 58 | 80 s | 0.8 | 21 s | 11 s* | 0.012* |
| Austin | 56 | 98 s | 1 | 21.5 s | 12 s* | 0.005* |
| Jeddah | 50 | 92 s | 0.6 | 21 s | 11 s* | 0.002* |
| Abu Dhabi | 58 | 87 s | 1.5 | 23 s | 12 s* | 0.002* |

Alder Park is fictional. The values without a * were measured from [OpenF1](https://openf1.org/) data and rounded, by `scripts/calibrate/circuits.py`. That data is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which applies to the data, not to the code. The wear factor compares the real wear with the game's tyre values.

The best plans on tyre time and green-flag stops, as above:

| Track | Best one-stop | Best two-stop | Two stops compared with one |
|---|---|---|---|
| Alder Park | Soft and hard | Two softs and a medium | 4.0 s slower |
| Singapore | Medium and hard | Two softs and a medium | 1.3 s slower |
| Bahrain | Medium and hard | A soft and two hards | 0.9 s slower |
| Spa | Medium and hard | Two softs and a hard | 3.0 s slower |
| Silverstone | Soft and medium | Two softs and a medium | 2.1 s slower |
| Monza | Medium and hard | Two softs and a hard | 6.8 s slower |
| Miami | Soft and hard | Two softs and a medium | 0.3 s slower |
| Suzuka | Medium and hard | A soft and two hards | 1.5 s slower |
| Melbourne | Soft and hard | Two softs and a medium | 0.2 s faster |
| Austin | Soft and hard | Two softs and a medium | 0.9 s slower |
| Jeddah | Soft and medium | Two softs and a medium | 6.8 s slower |
| Abu Dhabi | Medium and hard | Two softs and a hard | 1.9 s slower |

`tests/strategy.test.ts` checks this table too. Decisions 59 and 61 have the measurements with rivals and rain.

**Undercut:** new tyres are faster than worn ones, so stopping a lap earlier gains time.
**Overcut:** staying out wins when the rival rejoins in traffic, when its new hards are slower than your healthy tyres, or when a safety car makes your later stop cheaper.

### Traffic and overtaking

Passes are resolved in this order by `applyTraffic` in `traffic.ts`:

1. Cars run front to back, in the order they started the lap. Each car is finished completely before the next one starts.
2. A car is compared with the one directly ahead, using that car's current time, including any push back. Pace advantage is the difference between the two lap times before traffic.
   - Finishing at least 0.4 s* behind: the car is unaffected.
   - Finishing closer than that, or level: it is held 0.4 s behind.
   - Finishing ahead: it attempts a pass, with chance `clamp(0.5 x (pace advantage - 0.3), 0, 0.9)`*. If the pass fails, it is held 0.4 s behind.
3. After a pass, the car is compared with the next car ahead using the same random draw. It stops at the first failed pass, hold or clear gap.
4. Once the car stops, the cars it passed are pushed back, front to back, to keep 0.4 s gaps. They get no second try that lap.

The gap check allows 0.000000001 s for rounding, so a car exactly 0.4 s behind is not held. The grid uses the same 0.4 s constant.

Pit loss is added after traffic, then cars are sorted by total time. Ties go to the car that was ahead after traffic. A car can rejoin less than 0.4 s from another, and the next lap's traffic separates them.

### Safety car laps

`followSafetyCar` in `safetycar.ts` replaces traffic on these laps. The leader laps 40 s* slower than base pace, and nobody passes on track.

- **First lap:** every car keeps its gap to the car ahead, but at least 0.4 s (decision 39).
- **Later laps:** each gap shrinks to `max(0.4, gap x 0.3)`*.
- **Catching up:** no car laps faster than its own lap time before traffic, so a car far back takes longer to reach the pack (decision 40).

Pit loss is then added as usual, so cars can still change places through stops. A safety car lap adds 0.5* to tyre age instead of 1.

## Rival strategy

Rivals follow fixed rules in `rivals.ts`. They see only the state at the start of the lap, so they cannot react to a player call made on the same lap. A rival stops at the end of the lap when the first matching rule applies:

1. **Forced stop:** it is the second-to-last lap and the car has used only one compound.
2. **Too late:** in a race of N laps, no other stop from lap N-4 on. That is laps 46 to 50 of 50, and every lap of a 5-lap race, where rivals stop only on lap 4.
3. **Worn tyres:** wear on the lap being driven costs at least the driver's wear limit (about 1.2 s*, varied per driver so stops spread out).
4. **Covering an undercut:** a car stopped on the previous lap, it is now behind this car by more than the pit loss and at most 2.5 s* more, and this car's tyre age is at least 14*. A gap of the pit loss or less means the other car was already ahead, so it is not a threat.

Between 3 and 4 there is one more rule, a **cheap stop:** the safety car is out on the lap being driven and tyre age is at least 10*.

Rule 4 always uses the normal pit loss. That is safe after a safety car, because a rival with tyres old enough to cover was already old enough for the cheap stop rule.

Once a rival has used two compounds, a stop under rule 3, the cheap stop rule or rule 4 is optional. It happens only if the predicted time on new tyres plus the pit loss on that lap beats staying out. A first stop does not have to pay back.

It takes the compound with the lowest predicted tyre time over the remaining laps, and the softer one if two are level. If it still needs a second compound, it must pick a different one.

### In the rain

Rivals see only the current track and the forecast. The forced stop on the second-to-last lap always comes first, and takes the best tyre for the track.

- **Damp or wet track, or rain tyres on a dry track:** only the weather rule applies. It compares the best tyre for the track with staying out over the next 6 laps*, or fewer if the race ends sooner. On a dry track it uses all the remaining laps. Once the rain has stopped, it expects a damp track to dry after 4 laps*.
- **Margin:** it stops if the gain beats the pit loss on that lap times `0.9 + 2.5 x (wear limit - 1)`*. That is 0.9 to 1.9 times the pit loss, so rivals do not all stop together.
- **Late in the race:** the too late rule does not block a weather stop. On slicks on a wet track, the quickest rivals still stop with 2 laps left.
- **Rain 3 laps* away or less:** a rival on slicks puts off every stop but the forced one. When rain is 1 lap away, a driver with a wear limit of 1.1* or less fits intermediates.

## Engine types

These match `src/engine/types.ts`.

```ts
type CarId = number                     // stable id from the config, never a position
type Compound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet'
type TrackCondition = 'dry' | 'damp' | 'wet'

interface Track {
  id: string
  name: string
  laps: number
  basePace: number
  wearFactor: number
  pitLoss: number
  safetyCarPitLoss: number
  rainChance: number                    // chance per lap that a front appears on a dry track
}

interface RaceConfig {
  seed: number                          // a 32-bit integer
  playerCar: CarId
  track: Track
  tyres: Record<Compound, TyreParams>   // offset per track condition, linear, cliff
  drivers: Driver[]                     // in grid order: id, name, team, pace, wearLimit, startCompound
}

interface CarState {
  id: CarId
  totalTime: number                     // seconds since the start; lower is ahead
  lastLapTime: number                   // includes pit loss, but not the compound penalty
  compound: Compound
  tyreAge: number
  usedCompounds: Compound[]
  pitLaps: number[]
  retiredOnLap?: number                 // missing while the car is running
}

interface Weather {
  track: TrackCondition                 // on the next lap
  raining: boolean
  front: number | null                  // laps until rain is expected
}

interface RaceState {
  config: RaceConfig
  lap: number                           // laps completed; 0 is the grid
  cars: CarState[]                      // running order, then retired cars, latest first
  safetyCar: { lapsRun: number } | null // whether it is out on the next lap
  weather: Weather
}

type Decision =
  | { lap: number; type: 'pit'; compound: Compound }
  | { lap: number; type: 'safetyCar' }  // out from the lap after
```

Positions and gaps are calculated from `totalTime`, not stored.

### Order of work in `step`

`createRace(config)` builds the grid at lap 0. Then, for lap L = `state.lap + 1`:

1. Validate the player's decisions and work out rival stops from the current state.
2. Roll retirements.
3. Calculate lap times, then apply traffic or safety car bunching.
4. Apply pit stops and tyre ageing, then sort the cars.
5. Set the safety car status and the weather for lap L+1.
6. On the final lap, apply compound penalties and sort again.

`step` throws on an invalid decision: an unknown type, the wrong lap, two of the same type on one lap, an unknown compound, a pit call on the final lap, for a retired car or when `playerCar` is not in the race. It also throws if the race has finished.

`createRace` throws unless the race has a whole number of laps, at least 2, the seed is a signed 32-bit integer, and every driver id is different. `replay` uses the same checks.

## Random numbers

`random(seed, lap, car, purpose)` hashes its inputs to a number from 0 up to 1. There is no running generator, so no draw depends on how many came before it. `car` is the driver's id from the config, never a running position or array index, so reordering cars does not change their draws.

| Purpose | Per |
|---|---|
| `noiseA`, `noiseB` | car |
| `overtake` | attacking car |
| `retire` | car |
| `retireSafetyCar` | retired car |
| `incident` | lap |
| `safetyCarEnd` | lap |
| `front`, `frontDistance`, `frontMove` | lap |
| `rainEnd`, `trackChange` | lap |
| `prediction` | run number, in place of the car |

Draws that belong to the lap use car `-1`. The hash is 32-bit MurmurHash3 over the four inputs as integers. Each purpose has a fixed number in `rng.ts`. A new purpose gets a new number, so existing draws never move.

The engine uses only `Math.min`, `Math.max` and `Math.imul`, because the last digits of functions such as `Math.log` can differ between browsers.

## Decision log, replay and rewind

The log is a list of player decisions, at most one pit call and one safety car call per lap. Its order does not matter. Rival stops are not logged, because the engine recalculates them.

- **Replay:** `replay(config, log, toLap)` starts from the grid and calls `step` once per lap. It checks the whole log first, including calls after `toLap`, and throws if any call is invalid. Valid calls after `toLap` are not used. A pit call after the player's car has retired is the exception: it throws only when its lap runs. `toLap` must be a whole number from 0 to the race length.
- **Rewind to lap N:** drop log entries after lap N, then replay to N. N is a lap that has been run, or 0 for the grid.
- **Compare:** two runs of the same config with different logs. The page keeps the run that was rewound, unless it already keeps a longer one (decision 42).

A rewind recalculates from the grid instead of loading snapshots.

`tests/saved-race.test.ts` compares one full race with a saved result. If it fails, find the rule or value that changed. Update the saved result only when that change was intended.

### What makes a comparison fair

Both races get the same draws: the same noise for every car on every lap, the same retirements and the same random incidents. The consequences can differ. A rival may cover a new pit call, or a pass may be attempted at a different moment. Changing a pit call therefore never moves a retirement or a random safety car.

A manual safety car:

- **Can change** gaps, passes, tyre age, pit cost, when rivals stop, and so the result. It can also change later random safety cars, because a trigger that falls while it is out does nothing.
- **Cannot change** which cars retire and on which lap, the laps where a random incident is drawn, or the weather.

`tests/safety-car.test.ts` checks the retirements and `tests/weather.test.ts` the weather.

## Predictions

Monte Carlo estimates finishing positions by running 1,000 copies of the race from the last completed lap. `predictRun` in `predict.ts` plays one of them.

- Each run copies the state and replaces `config.seed` with a hash of the race seed, lap and run number. If that is ever the race's own seed, it is changed. The past stays as it happened and the future differs in every run.
- Every call tested from the same lap meets the same 1,000 futures, so two calls can be compared fairly.
- State holds nothing about the future. For example, `safetyCar` stores laps already run, not when it will end.
- The player's calls apply on the next lap, including staying out and a manual safety car. After that lap, the player's car follows the rival rules (decision 51).
- Retirements are counted apart from finishing positions.
- The worker times the runs, and the result shows it. Measured speeds are in decision 62.

## Weather

Alder Park has a `rainChance` of 0.012, so about 46% of races have a front and 33% have rain. `nextWeather` in `weather.ts` works out the next lap's weather from the current weather and draws for the whole lap. Nothing the player does can change it.

- **Front:** while the track is dry, a front appears with the track's `rainChance` per lap, 3 to 8 laps away*. Each lap it vanishes (4%*), stands still (25%*) or comes one lap closer. So rain is never early, but it can be late or miss (decision 43).
- **Rain:** starts on a damp track. Each lap it stops (12%*). If it goes on, a damp track turns wet (25%*).
- **Drying:** once the rain has stopped, the track dries one step at a time (30%* per lap). A new front can appear only when it is dry.

`rainLikelihood` gives the chance that a front brings rain before the finish, from the same values. It is the percentage on the screen (decision 48).

The state holds only the track on the next lap, whether it is raining and the front everyone can see. Predictions get their own weather from their own seeds.

Measured on a laptop in Node, warm: a median of 0.9 ms for a full dry race, and 1.8 ms with constant rain fronts. That does not change decision 18, but 6.4 should measure rainy races too.

## Worker messages

Every race state points to the config it was created with, so never change a config once a race uses it. Messages to a worker are copied, which keeps the live race separate from the UI.

The race worker owns the config, state and log of the live race. Its messages are in `src/worker/messages.ts`:

```ts
type Ids = { raceId: number; requestId: number }

type ToRaceWorker = Ids &
  (
    | { type: 'start'; config: RaceConfig }
    | { type: 'advance'; decisions: Decision[] }
    | { type: 'rewind'; toLap: number }
  )

type FromRaceWorker = Ids &
  (({ type: 'lap' } & Omit<RaceState, 'config'>) | { type: 'error'; message: string })
```

- The config is sent once, in `start`. No other message or reply contains it.
- `lap` answers every request. After a start, it is the grid at lap 0. The page keeps every lap it receives as the race history. A reply for lap N replaces everything from lap N on, which covers a start, the next lap and a rewind.
- A failed request leaves the race and log unchanged.
- `handleMessage` in `race.ts` does the work and `race.worker.ts` connects it to the browser, so tests need no real worker.

The page side is in `src/ui/raceState.ts`, as pure functions, `raceRunner.ts` owns the worker and the play timer, and `useRace.ts` connects it to React:

- Only one request is in flight at a time. Asking for another lap while waiting sends nothing.
- A new race can start at any time. It stops the play timer, ends the old worker and starts a new one, so it also recovers from a crash.
- Each reply repeats the IDs of its request. It counts only if both match the request in flight, so a late reply from an old race is ignored.

### Page

`Site` shows the landing page or the race, depending on the address. `App` picks the track and seed and runs the race, and `PitWall` draws it from the config and the race history.

- **Addresses:** `/` is the landing page and `/#race` is the race. An address with `?seed=` or `?track=`, valid or not, goes straight to the race. The worker starts only when the race opens. Leaving the race loses it, so the How it works link in the pit wall opens a new tab.
- **Landing page:** the hero, the seed 297 example race at Alder Park in the gap chart, every track with a link to race at each, and How it works. The example is simulated on the page, and the rules take their numbers from the track and tyre files.
- **Hero:** the picture grows slowly from 3% to 7% larger than its box and moves at most 1% with the mouse, so its edges never show. It stays still on touch and with reduced motion. Below 768 px a tighter crop sits between the text and the buttons.
- **Seed:** `?seed=42` in the address repeats a race. Without one, each page load picks a random seed. A bad value shows a message and also gets a random seed. The header always shows the seed in use.
- **Track:** `?track=singapore` picks a track by its id. Without one, the race is at Alder Park, so older links keep their track. An unknown one shows a message and uses Alder Park. `src/data/tracks.ts` lists the tracks, and `track.ts` reads the address and describes a track in one line.
- **Timing tower:** gaps are calculated from `totalTime`. Team colours are in `src/data/drivers.ts` and are decoration only, because the team name is in the row too.
- **Finish:** the page shows the player's position, and the tower marks every car that took the 30 s penalty.
- **Errors:** worker errors appear above the tower. After a crash the last lap stays on screen, and only New race works.
- **Play:** the timer for the next lap starts when the last reply arrives, so laps never pile up. Playing stops at the finish, on an error and when the New race dialog opens.
- **Space key:** plays or pauses, except with Ctrl, Alt or Cmd, in a dialog, or when the focused element uses Space itself.
- **Pit call:** `raceRunner.ts` holds one call for the next lap and sends it when that lap starts. It is cleared as it is sent, so a rejected call is not sent again. While a lap is in flight, a new call is for the lap after it. No call is possible for the final lap.
- **Call keys:** S, M, H, I, W or 1 to 5 choose a tyre and Esc stays out. Keys with Ctrl, Alt or Cmd, held keys, typing in a field and an open dialog are ignored.
- **Weather:** a bar above the tower shows the track on the next lap, whether it is raining and, with a front, the lap rain is expected on and how likely it is. Only the track is announced to screen readers, because the forecast changes on most laps.
- **Safety car:** a bar above the tower says when it is out and what a stop costs. Its button calls one on the next lap, and can be cancelled until that lap starts. It is not offered while one is out, and is disabled before the final lap.
- **Rewind:** picking an earlier lap on the chart, by click, touch or the slider, shows a button that rewinds to the end of that lap and says how many later calls it removes. It works after the finish, but not after a crash. A rewind pauses Play and clears waiting calls, and does nothing while a lap is in flight.
- **Compare:** after a rewind, the kept run is a dotted line on the gap chart, labelled Before. `Compare.tsx` shows both runs in a table on the picked lap, or on the last lap both reached. It says that retirements, random safety cars and the weather were the same, unless the manual safety car calls differ up to that last lap. Then it says the comparison is not like for like. A failed rewind keeps nothing new, and a new race clears the kept run.
- **Retirements:** a retired car shows Out in the tower, and its line on the chart ends. If the player's car retires, the pit call goes away and the race can still be watched to the finish.
- **Rejoin estimate:** adds the pit loss to the current gaps and assumes nobody else stops. Behind the safety car it uses the lower pit loss and closes up the gaps first. It never uses the seed.
- **Prediction:** Predict finish uses the last completed lap and the calls waiting for the next one. Laps can keep playing, and its progress never delays them. The result names its lap and call, and says that the car pits like a rival after that lap. Predicting again replaces it, and a rewind or new race clears it. No prediction can start after the finish or once the player's car is out.
- **Finish chart:** `FinishChart.tsx` shows the share of runs that end in each position, with retirements apart. Predicting another call from the same lap keeps the last result as an outline over the bars, and running another lap removes it. Cancelling the second prediction goes back to the first. `finishSummary.ts` works out the figures and when two calls are too close to separate (decision 55). Two closed sections hold the same numbers as a table and the whole field in order of average finish. Below 768 px the chart is in the Chart tab, and the result in words is in both tabs.
- **Gap chart:** `gaps.ts` works out each car's gap to the leader from the race history. The scale fits the player and the chosen rival, so other cars can run off the bottom. Laps behind the safety car are shaded. A blue strip along the bottom marks damp laps, and a brighter one wet laps. The table names the track for each lap. Neither car is told apart by colour alone: the player's line is thick and solid, the rival's is dashed, and both lines and their pit stops are labelled with a name. The Before label moves up or down to keep clear of the other two.
- **New race:** picks a track from a list, starting on the current one, and a seed. A typed seed goes into the address, and an empty one removes `?seed=` from it. The track goes in too, except Alder Park.
- **Narrow screens:** the race controls stick to the top, because the pit call sticks to the bottom. Below 768 px, Tower and Chart are tabs. From 768 px the chart is under the tower, and from 1280 px it is beside it, with the pit call below the chart. Below 640 px the tower hides last lap and stops.

### Prediction messages

Predictions run in a second worker. Each one gets a new worker, and cancelling ends it, so messages need no IDs and the race worker is never affected.

```ts
interface ToPredictionWorker {
  state: RaceState
  decisions: Decision[]   // for the next lap
  runs: number
}

type PositionCounts = Record<CarId, number[]>   // runs per position, then retirements

type FromPredictionWorker =
  | { type: 'progress'; done: number }          // every 50 runs
  | { type: 'result'; positionCounts: PositionCounts; ms: number }   // ms: time for the runs alone
  | { type: 'error'; message: string }
```

## Server (Stage 6)

One Cloudflare Worker serves the site and the API, with a D1 database. Guests can play without an account. Sign-in uses Google or GitHub OAuth, so no passwords are stored.

- **Saves:** track id, seed, engine version and decision log. Every read and write checks that the save belongs to the signed-in user.
- **Leaderboards:** one per track, engine version and fixed challenge seed.
- **Verification:** the browser submits only a track id, engine version and decision log. The server builds the config itself, including the challenge seed and player car, replays the log and calculates the finishing time. It rejects an old engine version, an invalid log, a manual safety car or a player car that did not finish.
- **Account deletion:** removes the user's saves and leaderboard entries.

`engineVersion` is a constant in `src/engine`. It changes whenever the same config and log would give a different result.

### Limits

- A free Worker request gets 10 ms of CPU time, and one replay has to fit. It does not fit reliably: on Cloudflare, a 70-lap replay had a 95th percentile of 13 ms cold and 7 ms warm. The leading option is to split a replay over several requests (decision 18). 6.4 measures the real API.
- Free daily limits are 100,000 Worker requests, 5 million D1 rows read and 100,000 rows written. Static files do not count.
- The challenge seed is public and the engine runs in the browser, so players can rewind or search for the best plan. The leaderboard proves a result is possible, not that it was a first attempt.

### Open until Stage 6

- What happens to a save after the engine version changes.
- The API routes, database schema and session design (6.1 and 6.2).

## Folders

```
src/engine/          types, rng, tyres, laptime, traffic, rivals, safetycar, weather, step, replay, predict
src/worker/          messages, race worker, prediction worker
src/ui/              components, charts, state
src/data/            one JSON per track and a list of them, tyres as JSON, drivers as TypeScript
server/              auth, saves, leaderboard, D1 migrations (Stage 6)
scripts/bench.ts     prediction and replay speed in Node
scripts/calibrate/   offline tyre fitting from OpenF1 data
tests/               unit, property, e2e
.github/workflows/   lint, typecheck, test, build, deploy
```

Lint rules in `src/engine` ban browser and Node APIs, `Date`, `Intl`, locale methods, `**` and every `Math` function except `min`, `max` and `imul`. `Math` cannot be copied to another name. `tests/lint.test.ts` checks the rules.
