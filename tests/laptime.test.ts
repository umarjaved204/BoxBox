import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { lapNoise, lapTime } from '../src/engine/laptime'
import type { Driver, RaceConfig } from '../src/engine/types'
import tyres from '../src/data/tyres.json'
import { slick } from './slick'

const driver: Driver = {
  id: 0,
  name: 'Test Driver',
  team: 'Test Team',
  pace: 0.3,
  wearLimit: 1.2,
  startCompound: 'soft',
}

const config: RaceConfig = {
  seed: 1,
  playerCar: 0,
  track: { id: 'test', name: 'Test', laps: 60, basePace: 80, wearFactor: 2, pitLoss: 20, safetyCarPitLoss: 10, rainChance: 0 },
  tyres: {
    soft: slick(0, 0.09, 14),
    medium: slick(0.5, 0.055, 23),
    hard: slick(0.8, 0.035, 34),
    intermediate: tyres.intermediate,
    wet: tyres.wet,
  },
  drivers: [driver],
}

// base 80 + driver 0.3 + compound + wear + fuel, worked out by hand. Noise is checked separately below.
test.each([
  ['first lap, new soft', 'soft', 0, 1, 82.188],
  ['mid race, worn medium', 'medium', 25, 30, 84.67],
  ['last lap has no fuel left', 'hard', 10, 60, 81.8],
] as const)('lap time: %s', (_, compound, tyreAge, lap, seconds) => {
  const time = lapTime(config, driver, { compound, tyreAge }, lap, 'dry')
  expect(time).toBeCloseTo(seconds + lapNoise(1, lap, 0), 10)
})

test('noise comes from the two keyed draws', () => {
  // The two hashes are the fixed examples in rng.test.ts.
  const expected = (1831583464 / 2 ** 32 + 1974362926 / 2 ** 32 - 1) * 0.4
  expect(lapNoise(1, 1, 0)).toBeCloseTo(expected, 10)
})

test('noise stays within 0.4 s and repeats for the same inputs', async () => {
  await fc.assert(
    fc.property(fc.integer(), fc.integer(), fc.integer(), (seed, lap, car) => {
      const noise = lapNoise(seed, lap, car)
      expect(Math.abs(noise)).toBeLessThanOrEqual(0.4)
      expect(lapNoise(seed, lap, car)).toBe(noise)
    }),
  )
})
