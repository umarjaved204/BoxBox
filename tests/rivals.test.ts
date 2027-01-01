import { expect, test } from 'vitest'
import { bestCompound, rivalStop } from '../src/engine/rivals'
import type { CarState, Driver, RaceConfig, RaceState } from '../src/engine/types'

const driver: Driver = {
  id: 2,
  name: 'Test Rival',
  team: 'Test Team',
  pace: 0,
  wearLimit: 1.2,
  startCompound: 'soft',
}

const config: RaceConfig = {
  seed: 1,
  playerCar: 1,
  track: { id: 'test', name: 'Test', laps: 50, basePace: 90, wearFactor: 1, pitLoss: 22 },
  tyres: {
    soft: { offset: 0, linear: 0.09, cliff: 14 },
    medium: { offset: 0.5, linear: 0.055, cliff: 23 },
    hard: { offset: 0.8, linear: 0.035, cliff: 34 },
  },
  drivers: [driver],
}

const rival: CarState = {
  id: 2,
  totalTime: 1000,
  lastLapTime: 90,
  compound: 'soft',
  tyreAge: 5,
  usedCompounds: ['soft'],
  pitLaps: [],
}

/** What the rival does on `lap`. */
function decide(lap: number, car: Partial<CarState>, { laps = 50, others = [] as CarState[] } = {}) {
  const state: RaceState = {
    config: { ...config, track: { ...config.track, laps } },
    lap: lap - 1,
    cars: [{ ...rival, ...car }, ...others],
  }
  return rivalStop(state, { ...rival, ...car }, driver)
}

/** The laps on which the rival would stop, asked separately for each lap. */
function stopLaps(car: Partial<CarState>, laps: number): number[] {
  return Array.from({ length: laps }, (_, index) => index + 1).filter((lap) => decide(lap, car, { laps }))
}

test('a rival picks the fastest compound for the laps left', () => {
  expect(bestCompound(config, ['medium', 'hard'], 1)).toBe('soft')
  expect(bestCompound(config, ['soft', 'hard'], 32)).toBe('hard')
})

test('a rival that has used one compound must change to another', () => {
  expect(bestCompound(config, ['soft'], 1)).toBe('medium')
  expect(bestCompound(config, ['hard'], 32)).toBe('medium')
})

test('a tie goes to the softer compound', () => {
  const { hard } = config.tyres
  const level = { ...config, tyres: { soft: hard, medium: hard, hard } }
  expect(bestCompound(level, ['soft', 'hard'], 10)).toBe('soft')
  expect(bestCompound(level, ['soft'], 10)).toBe('medium')
})

test('a rival stops when wear on the lap reaches its limit', () => {
  // A soft costs 1.17 s at age 13 and 1.26 s at age 14. The limit is 1.2 s.
  expect(decide(20, { tyreAge: 13 })).toBeUndefined()
  expect(decide(20, { tyreAge: 14 })).toBe('hard')
})

test('the last lap for a worn tyre stop is 45 of 50, and a forced stop is on lap 49', () => {
  expect(stopLaps({ tyreAge: 20 }, 50).slice(-2)).toEqual([45, 49])
})

test('a rival with good tyres and one compound stops only on lap 49 of 50', () => {
  expect(stopLaps({ tyreAge: 5 }, 50)).toEqual([49])
})

test('in a 5-lap race a rival stops only on lap 4', () => {
  expect(stopLaps({ tyreAge: 20 }, 5)).toEqual([4])
  expect(stopLaps({ tyreAge: 0 }, 5)).toEqual([4])
})

test('a rival that has used two compounds makes no stop in the last 5 laps', () => {
  const car = { tyreAge: 30, usedCompounds: ['medium', 'soft'] as CarState['usedCompounds'] }
  for (const lap of [46, 47, 48, 49, 50]) expect(decide(lap, car)).toBeUndefined()
})

test('a stop after two compounds has to pay back', () => {
  // On lap 44, staying out on old mediums costs 14.9 s over 6 laps, less than the 22 s stop.
  const worn = { compound: 'medium', tyreAge: 24, usedCompounds: ['soft', 'medium'] } as const
  const car = { ...worn, usedCompounds: [...worn.usedCompounds] }
  expect(decide(44, car)).toBeUndefined()
  // With 30 laps left it pays back easily.
  expect(decide(20, car)).toBe('hard')
})

test('the first stop does not have to pay back', () => {
  expect(decide(44, { compound: 'medium', tyreAge: 24, usedCompounds: ['medium'] })).toBe('soft')
})
