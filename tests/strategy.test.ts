import { expect, test } from 'vitest'
import { defaultTrack, tracks } from '../src/data/tracks'
import tyres from '../src/data/tyres.json'
import { stintTime } from '../src/engine/tyres'
import type { Compound, Track } from '../src/engine/types'
import { slick } from './slick'

const compounds: Compound[] = ['soft', 'medium', 'hard']

/** Tyre time for a stint of each length, so that trying every pair of stops stays quick. */
function stints(compound: Compound, track: Track): number[] {
  return Array.from({ length: track.laps + 1 }, (_, laps) => stintTime(tyres[compound], 0, laps, track.wearFactor))
}

/** Best tyre time plus pit cost over every stop lap. No traffic or noise. */
function oneStop(a: Compound, b: Compound, track = defaultTrack): number {
  const [first, second] = [stints(a, track), stints(b, track)]
  let best = Infinity
  for (let stop = 1; stop < track.laps; stop++) {
    best = Math.min(best, first[stop]! + second[track.laps - stop]! + track.pitLoss)
  }
  return best
}

function twoStop(a: Compound, b: Compound, c: Compound, track = defaultTrack): number {
  const [one, two, three] = [stints(a, track), stints(b, track), stints(c, track)]
  let best = Infinity
  for (let first = 1; first < track.laps - 1; first++) {
    for (let second = first + 1; second < track.laps; second++) {
      const time = one[first]! + two[second - first]! + three[track.laps - second]!
      best = Math.min(best, time + 2 * track.pitLoss)
    }
  }
  return best
}

const oneStops = [oneStop('soft', 'hard'), oneStop('soft', 'medium'), oneStop('medium', 'hard')]

/** The quickest mix of tyres for each number of stops. The order of the stints does not change the time. */
function bestPlans(track: Track) {
  const mixes = (stops: 1 | 2) =>
    compounds.flatMap((a, i) =>
      compounds.slice(i).flatMap((b, j) => {
        if (stops === 1) return a === b ? [] : [{ mix: `${a} ${b}`, time: oneStop(a, b, track) }]
        return compounds
          .slice(i + j)
          .filter((c) => new Set([a, b, c]).size > 1)
          .map((c) => ({ mix: `${a} ${b} ${c}`, time: twoStop(a, b, c, track) }))
      }),
    )
  const quickest = (plans: { mix: string; time: number }[]) => plans.reduce((x, y) => (y.time < x.time ? y : x))
  return { one: quickest(mixes(1)), two: quickest(mixes(2)) }
}

// The table of tracks in docs/ARCHITECTURE.md. Update both together.
test.each([
  ['alder-park', 'soft hard', 'soft soft medium', 4.0],
  ['singapore', 'medium hard', 'soft soft medium', 1.3],
  ['bahrain', 'medium hard', 'soft hard hard', 0.9],
  ['spa', 'medium hard', 'soft soft hard', 3.0],
  ['silverstone', 'soft medium', 'soft soft medium', 2.1],
  ['monza', 'medium hard', 'soft soft hard', 6.8],
  ['miami', 'soft hard', 'soft soft medium', 0.3],
  ['suzuka', 'medium hard', 'soft hard hard', 1.5],
  ['melbourne', 'soft hard', 'soft soft medium', -0.2],
  ['austin', 'soft hard', 'soft soft medium', 0.9],
  ['jeddah', 'soft medium', 'soft soft medium', 6.8],
  ['abu-dhabi', 'medium hard', 'soft soft hard', 1.9],
])('at %s the best one-stop is %s, and the best two-stop (%s) is %f s slower', (id, oneMix, twoMix, slower) => {
  const { track } = tracks.find(({ track }) => track.id === id)!
  const { one, two } = bestPlans(track)
  expect(one.mix).toBe(oneMix)
  expect(two.mix).toBe(twoMix)
  expect(Math.abs(two.time - one.time - slower)).toBeLessThanOrEqual(0.05)
})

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
  soft: slick(0, 0.09, 14),
  medium: slick(0.5, 0.055, 23),
  hard: slick(0.8, 0.035, 34),
}

test.each<[seconds: number, stints: [keyof typeof reference, laps: number][]]>([
  [79.01, [['soft', 18], ['hard', 32]]],
  [80.65, [['soft', 21], ['medium', 29]]],
  [81.3, [['medium', 23], ['hard', 27]]],
  [83.06, [['soft', 16], ['soft', 16], ['medium', 18]]],
])('tyre and pit time is %f s for %j', (seconds, stints) => {
  let time = 22 * (stints.length - 1)
  for (const [compound, laps] of stints) time += stintTime(reference[compound], 0, laps, 1)
  expect(Math.abs(time - seconds)).toBeLessThanOrEqual(0.01)
})
