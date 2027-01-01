import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { applyTraffic, passChance } from '../src/engine/traffic'
import type { CarState } from '../src/engine/types'

function entry(id: number, totalTime: number, cleanTime: number) {
  const car: CarState = {
    id,
    totalTime,
    lastLapTime: 0,
    compound: 'soft',
    tyreAge: 0,
    usedCompounds: ['soft'],
    pitLaps: [],
  }
  return { car, cleanTime }
}

/** Runs one lap of traffic and checks the order and finishing times. */
function expectFinish(
  entries: ReturnType<typeof entry>[],
  luck: number,
  expected: [id: number, finish: number][],
) {
  const result = applyTraffic(entries, () => luck)
  expect(result.map(({ car }) => car.id)).toEqual(expected.map(([id]) => id))
  result.forEach(({ car, lapTime }, index) => {
    expect(car.totalTime + lapTime).toBeCloseTo(expected[index]?.[1] ?? NaN, 9)
  })
}

test.each([
  [-1, 0],
  [0.3, 0],
  [1, 0.35],
  [2.1, 0.9],
  [10, 0.9],
])('a car %f s per lap faster passes with chance %f', (advantage, chance) => {
  expect(passChance(advantage)).toBeCloseTo(chance, 10)
})

test('a car in clear air keeps its lap time', () => {
  expectFinish([entry(1, 0, 90), entry(2, 1, 90)], 0, [
    [1, 90],
    [2, 91],
  ])
})

test('a car that would finish too close is held 0.4 s behind', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89.7)], 0, [
    [1, 90],
    [2, 90.4],
  ])
})

test('a car that would finish level is held 0.4 s behind', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89.5)], 0, [
    [1, 90],
    [2, 90.4],
  ])
})

test('a slow car holds up a queue', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.4, 89.8), entry(3, 0.8, 89.7)], 0, [
    [1, 90],
    [2, 90.4],
    [3, 90.8],
  ])
})

test('cars exactly 0.4 s apart are not held by floating-point error', () => {
  for (let start = 0; start < 5000; start += 90.123) {
    const entries = Array.from({ length: 20 }, (_, index) => entry(index, start + index * 0.4, 90.123))
    for (const { lapTime } of applyTraffic(entries, () => 0)) expect(lapTime).toBe(90.123)
  }
})

// Car 2 is 1 s faster, so its chance is 0.35.
test('a pass works when the draw is below the chance', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89)], 0.34, [
    [2, 89.5],
    [1, 90],
  ])
})

test('a failed pass leaves the car held 0.4 s behind', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89)], 0.36, [
    [1, 90],
    [2, 90.4],
  ])
})

test('one car can pass two cars in a lap', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.4, 90), entry(3, 0.8, 88)], 0.5, [
    [3, 88.8],
    [1, 90],
    [2, 90.4],
  ])
})

test('the same draw can pass one car and fail on the next', () => {
  // Car 3 has chance 0.85 against car 2, but 0.35 against car 1.
  expectFinish([entry(1, 0, 89), entry(2, 0.4, 90), entry(3, 0.8, 88)], 0.5, [
    [1, 89],
    [3, 89.4],
    [2, 90.4],
  ])
})

test('a pass is not undone when the attacker is held behind the next car', () => {
  // Car 3 passes car 2, then is held at 89.4, level with car 2. Car 2 must give way.
  expectFinish([entry(1, 0, 89), entry(2, 0.4, 89), entry(3, 0.8, 88.4)], 0.1, [
    [1, 89],
    [3, 89.4],
    [2, 89.8],
  ])
})

test('two cars can pass on the same lap', () => {
  // Car 2 passes car 1. Car 3 then passes car 1 too, is held behind car 2, and pushes car 1 back.
  expectFinish([entry(1, 0, 90), entry(2, 0.4, 89), entry(3, 0.8, 88.7)], 0.1, [
    [2, 89.4],
    [3, 89.8],
    [1, 90.2],
  ])
})

test('a car is compared with the time of the car ahead after its push back', () => {
  // Car 1 is pushed back from 90 to 90.2, so car 4 at 90.1 has to attempt a pass.
  const entries = [entry(1, 0, 90), entry(2, 0.4, 89), entry(3, 0.8, 88.7), entry(4, 1.2, 88.9)]
  expectFinish(entries, 0.1, [
    [2, 89.4],
    [3, 89.8],
    [4, 90.2],
    [1, 90.6],
  ])
})

// Cars in running order, each with a random gap, lap time and draw.
const field = fc.array(
  fc.record({
    gap: fc.double({ min: 0, max: 3, noNaN: true }),
    cleanTime: fc.double({ min: 88, max: 95, noNaN: true }),
    luck: fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }),
  }),
  { minLength: 1, maxLength: 20 },
)

test('traffic only slows cars, keeps them all and allows a pass only with enough pace', async () => {
  await fc.assert(
    fc.property(field, (cars) => {
      let start = 0
      const entries = cars.map(({ gap, cleanTime }, index) => {
        start += gap
        const item = entry(index, start, cleanTime)
        Object.freeze(item.car)
        return Object.freeze(item)
      })
      const result = applyTraffic(Object.freeze(entries) as typeof entries, (id) => cars[id]?.luck ?? NaN)

      expect(result.map(({ car }) => car.id).sort((a, b) => a - b)).toEqual(cars.map((_, id) => id))
      result.forEach((runner, place) => {
        expect(runner.lapTime).toBeGreaterThanOrEqual(runner.cleanTime)
        // A car now behind this one that started ahead of it was passed.
        for (const passed of result.slice(place + 1)) {
          if (passed.car.id < runner.car.id) {
            expect(passed.cleanTime - runner.cleanTime).toBeGreaterThan(0.3)
          }
        }
      })
    }),
  )
})
