import { expect, test } from 'vitest'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { tyreWear } from '../src/engine/tyres'
import type { Compound } from '../src/engine/types'

const compounds: Compound[] = ['soft', 'medium', 'hard']

function stint(compound: Compound, laps: number): number {
  let time = 0
  for (let age = 0; age < laps; age++) {
    time += tyres[compound].offset + tyreWear(tyres[compound], age, track.wearFactor)
  }
  return time
}

/** Best tyre time plus pit cost over every stop lap. No traffic or noise. */
function oneStop(a: Compound, b: Compound): number {
  let best = Infinity
  for (let stop = 1; stop < track.laps; stop++) {
    best = Math.min(best, stint(a, stop) + stint(b, track.laps - stop) + track.pitLoss)
  }
  return best
}

function twoStop(a: Compound, b: Compound, c: Compound): number {
  let best = Infinity
  for (let first = 1; first < track.laps - 1; first++) {
    for (let second = first + 1; second < track.laps; second++) {
      const time = stint(a, first) + stint(b, second - first) + stint(c, track.laps - second)
      best = Math.min(best, time + 2 * track.pitLoss)
    }
  }
  return best
}

const oneStops = [oneStop('soft', 'hard'), oneStop('soft', 'medium'), oneStop('medium', 'hard')]

// The ranges come from docs/ARCHITECTURE.md. Update both together.
test('the one-stop strategies are within 2.3 s of each other', () => {
  expect(Math.max(...oneStops) - Math.min(...oneStops)).toBeLessThanOrEqual(2.3)
})

test('the best two-stop is about 4 s slower than the best one-stop', () => {
  const twoStops = compounds.flatMap((a) =>
    compounds.flatMap((b) =>
      compounds.filter((c) => new Set([a, b, c]).size > 1).map((c) => twoStop(a, b, c)),
    ),
  )
  const difference = Math.min(...twoStops) - Math.min(...oneStops)
  expect(difference).toBeGreaterThan(3.5)
  expect(difference).toBeLessThan(4.5)
})

// Checks the wear formula, not the game data, so it keeps its own inputs:
// wear factor 1 and 22 s per stop. Never tune src/data to match it.
const reference = {
  soft: { offset: 0, linear: 0.09, cliff: 14 },
  medium: { offset: 0.5, linear: 0.055, cliff: 23 },
  hard: { offset: 0.8, linear: 0.035, cliff: 34 },
}

test.each<[seconds: number, stints: [Compound, laps: number][]]>([
  [79.01, [['soft', 18], ['hard', 32]]],
  [80.65, [['soft', 21], ['medium', 29]]],
  [81.3, [['medium', 23], ['hard', 27]]],
  [83.06, [['soft', 16], ['soft', 16], ['medium', 18]]],
])('tyre and pit time is %f s for %j', (seconds, stints) => {
  let time = 22 * (stints.length - 1)
  for (const [compound, laps] of stints) {
    const tyre = reference[compound]
    for (let age = 0; age < laps; age++) time += tyre.offset + tyreWear(tyre, age, 1)
  }
  expect(Math.abs(time - seconds)).toBeLessThanOrEqual(0.01)
})
