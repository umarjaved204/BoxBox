# BoxBox

An unofficial race strategy sandbox that runs in the browser. You run one car in a 20-car race and choose when to pit and which tyres to fit. You can rewind to any lap, try another call and compare the two runs.

**Work in progress.** You can play a full race today. A speed benchmark is next.

## What works now

- A landing page with an example race, the tracks and the rules
- Twelve tracks, from 44 to 62 laps: eleven real circuits, such as Silverstone, Monza and Spa, and the fictional Alder Park
- Races with tyre wear, fuel, traffic, overtaking and rivals that choose their own pit stops
- Rain, with a forecast that can be late or miss, and a track that turns damp or wet
- Pit calls for soft, medium, hard, intermediate or wet tyres, with a rough estimate of where you would rejoin
- A gap chart that compares you with one rival, lap by lap
- A live timing tower with gaps, tyres, stops and penalties
- Play, pause, step one lap at a time, or run at 1x, 2x or 4x speed
- Safety cars with cheaper stops, which you can also call yourself, and retirements
- Rewind to any lap, during the race or after it, and make a different call
- Finishing predictions: 1,000 simulated races from the current lap, run in the background, with a chart that compares two calls
- A side-by-side comparison of the run you rewound and the new one, on the chart and in a table
- Repeatable races: add `?seed=42` to the address to run the same race again, and `?track=spa` to pick the track
- Keyboard shortcuts: Space plays or pauses, S, M, H, I and W call a stop, and Esc cancels it
- A layout for phones and desktops

## Planned

1. Accounts, cloud saves and leaderboards

[docs/PROGRESS.md](docs/PROGRESS.md) has the full list.

## How it works

```
UI decision -> Web Worker -> engine -> new race state -> UI
```

The engine is pure TypeScript and simulates one lap at a time. Every random number depends only on the seed, lap, car and purpose. The same settings, seed and pit calls therefore always give the same race, and changing one pit call does not change the luck in the rest of it.

Rewind and comparison rely on this. So will the leaderboard, where the server will replay a race to check its score.

- [Architecture](docs/ARCHITECTURE.md): race rules, lap time model and worker messages
- [Decisions](docs/DECISIONS.md): why things are the way they are

## Run it locally

You need Node.js 24.

```
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run lint` | Checks the code, including the rules that keep the engine repeatable |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the unit and property tests |
| `npm run build` | Builds the site into `dist` |

Built with React, Vite, Tailwind CSS, Vitest and fast-check, and deployed to Cloudflare Workers.

## Credits

All teams and drivers are fictional. BoxBox is not connected to any racing series, team, circuit or governing body.

The fonts are Barlow Condensed, Inter and IBM Plex Mono, under the SIL Open Font License. Their licences are in [public/fonts](public/fonts).

The tyre calibration in [scripts/calibrate](scripts/calibrate), and the lap times, stop costs and tyre wear at the real circuits, use race data from [OpenF1](https://openf1.org/), licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). That licence applies to the data, not to the code in this repository.
