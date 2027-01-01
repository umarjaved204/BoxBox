import { expect, test } from 'vitest'
import { bestCompound } from '../src/engine/rivals'
import type { RaceConfig } from '../src/engine/types'

const config: RaceConfig = {
  seed: 1,
  playerCar: 1,
  track: { id: 'test', name: 'Test', laps: 50, basePace: 90, wearFactor: 1, pitLoss: 22 },
  tyres: {
    soft: { offset: 0, linear: 0.09, cliff: 14 },
    medium: { offset: 0.5, linear: 0.055, cliff: 23 },
    hard: { offset: 0.8, linear: 0.035, cliff: 34 },
  },
  drivers: [],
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
