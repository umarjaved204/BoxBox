import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { random, type Purpose } from '../src/engine/rng'

// Expected hashes come from a separate MurmurHash3 implementation. A change here breaks saved races.
// Each of rows 2 to 5 changes one input from row 1.
const examples: [seed: number, lap: number, car: number, purpose: Purpose, hash: number][] = [
  [1, 1, 0, 'noiseA', 1831583464],
  [2, 1, 0, 'noiseA', 1830215814],
  [1, 2, 0, 'noiseA', 1543557323],
  [1, 1, 1, 'noiseA', 1866009506],
  [1, 1, 0, 'noiseB', 1974362926],
  [1, 1, 0, 'overtake', 3293055861],
  [-5, 78, -1, 'overtake', 2759778918],
  [1, 1, 0, 'retire', 4242080171],
  [1, 1, 0, 'retireSafetyCar', 1562976046],
  [1, 1, -1, 'incident', 4200296597],
  [1, 1, -1, 'safetyCarEnd', 2058539785],
]

test.each(examples)('random(%i, %i, %i, %s) never changes', (seed, lap, car, purpose, hash) => {
  expect(random(seed, lap, car, purpose)).toBe(hash / 2 ** 32)
})

test('results are from 0 up to 1', async () => {
  await fc.assert(
    fc.property(
      fc.integer(),
      fc.integer(),
      fc.integer(),
      fc.constantFrom<Purpose>('noiseA', 'noiseB', 'overtake'),
      (seed, lap, car, purpose) => {
        const value = random(seed, lap, car, purpose)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThan(1)
      },
    ),
  )
})

test('results are evenly spread', () => {
  const buckets = new Array<number>(10).fill(0)
  for (let seed = 0; seed < 100; seed++) {
    for (let lap = 1; lap <= 50; lap++) {
      for (let car = 0; car < 20; car++) {
        const bucket = Math.floor(random(seed, lap, car, 'noiseA') * 10)
        buckets[bucket] = (buckets[bucket] ?? 0) + 1
      }
    }
  }
  // 100,000 draws, so about 10,000 in each bucket.
  for (const count of buckets) {
    expect(count).toBeGreaterThan(9_500)
    expect(count).toBeLessThan(10_500)
  }
})

test('a car keeps its draws when the cars are reordered', () => {
  const draws = (cars: number[]) => new Map(cars.map((car) => [car, random(7, 12, car, 'overtake')]))
  expect(draws([4, 0, 3, 1, 2])).toEqual(draws([0, 1, 2, 3, 4]))
})
