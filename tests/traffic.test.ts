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
  expected: [id: number, finish: number][],
) {
  const result = applyTraffic(entries)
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
  expectFinish([entry(1, 0, 90), entry(2, 1, 90)], [
    [1, 90],
    [2, 91],
  ])
})

test('a car that would finish too close is held 0.4 s behind', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89.7)], [
    [1, 90],
    [2, 90.4],
  ])
})

test('a car that would finish level is held 0.4 s behind', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.5, 89.5)], [
    [1, 90],
    [2, 90.4],
  ])
})

test('a slow car holds up a queue', () => {
  expectFinish([entry(1, 0, 90), entry(2, 0.4, 89.8), entry(3, 0.8, 89.7)], [
    [1, 90],
    [2, 90.4],
    [3, 90.8],
  ])
})

test('cars exactly 0.4 s apart are not held by floating-point error', () => {
  for (let start = 0; start < 5000; start += 90.123) {
    const entries = Array.from({ length: 20 }, (_, index) => entry(index, start + index * 0.4, 90.123))
    for (const { lapTime } of applyTraffic(entries)) expect(lapTime).toBe(90.123)
  }
})
