import { expect, test } from 'vitest'
import { passChance } from '../src/engine/traffic'

test.each([
  [-1, 0],
  [0.3, 0],
  [1, 0.35],
  [2.1, 0.9],
  [10, 0.9],
])('a car %f s per lap faster passes with chance %f', (advantage, chance) => {
  expect(passChance(advantage)).toBeCloseTo(chance, 10)
})
