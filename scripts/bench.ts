import { drivers } from '../src/data/drivers'
import singapore from '../src/data/tracks/singapore.json'
import spa from '../src/data/tracks/spa.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision, RaceConfig } from '../src/engine/types'
import { predict } from '../src/worker/prediction'

// `npm run bench` bundles this with Vite first. Vitest's own benchmarks load modules in a way that made the engine about half as fast.
const RUNS = 300
const SAMPLES = 5

/** The median time in milliseconds. The first sample is a warm-up and does not count. */
function median(samples: number, work: () => void): number {
  const times: number[] = []
  for (let sample = 0; sample <= samples; sample++) {
    const start = performance.now()
    work()
    if (sample > 0) times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)[Math.floor(samples / 2)] ?? NaN
}

const stops: Decision[] = [
  { lap: 15, type: 'pit', compound: 'hard' },
  { lap: 30, type: 'pit', compound: 'medium' },
]

// The shortest and longest races. A rain chance of 1 puts a front in the sky on every dry lap, which is the most work.
const rows = [spa, singapore].flatMap((track) =>
  [0, track.rainChance, 1].map((rainChance) => {
    const config: RaceConfig = { seed: 1, playerCar: 11, track: { ...track, rainChance }, tyres, drivers }
    const speed = (lap: number) => {
      const message = { state: replay(config, [], lap), decisions: [], runs: RUNS }
      return Math.round((RUNS * 1000) / median(SAMPLES, () => predict(message, (reply) => {
        if (reply.type === 'error') throw new Error(reply.message)
      })))
    }
    return {
      track: `${track.name}, ${track.laps} laps`,
      'rain chance per lap': rainChance,
      'runs/s from the grid': speed(0),
      'runs/s from half distance': speed(track.laps / 2),
      'full replay, ms': Number(median(301, () => replay(config, stops, track.laps)).toFixed(2)),
    }
  }),
)
console.table(rows)
