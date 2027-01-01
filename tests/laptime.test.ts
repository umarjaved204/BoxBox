import { expect, test } from 'vitest'
import { lapTime } from '../src/engine/laptime'
import type { Driver, RaceConfig } from '../src/engine/types'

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
  track: { id: 'test', name: 'Test', laps: 60, basePace: 80, wearFactor: 2, pitLoss: 20 },
  tyres: {
    soft: { offset: 0, linear: 0.09, cliff: 14 },
    medium: { offset: 0.5, linear: 0.055, cliff: 23 },
    hard: { offset: 0.8, linear: 0.035, cliff: 34 },
  },
  drivers: [driver],
}

// base 80 + driver 0.3 + compound + wear + fuel, worked out by hand.
test.each([
  ['first lap, new soft', 'soft', 0, 1, 82.188],
  ['mid race, worn medium', 'medium', 25, 30, 84.67],
  ['last lap has no fuel left', 'hard', 10, 60, 81.8],
] as const)('lap time: %s', (_, compound, tyreAge, lap, seconds) => {
  const time = lapTime(config, driver, { compound, tyreAge }, lap)
  expect(time).toBeCloseTo(seconds, 10)
})
