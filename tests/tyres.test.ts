import { expect, test } from 'vitest'
import { tyreWear } from '../src/engine/tyres'

const medium = { offset: 0.5, linear: 0.055, cliff: 23 }

test.each([
  ['new', 0, 1, 0],
  ['before the cliff', 10, 1, 0.55],
  ['at the cliff', 23, 1, 1.265],
  ['after the cliff', 25, 1, 1.455],
  ['a safety car half lap past the cliff', 23.5, 1, 1.2975],
  ['on a track with double wear', 25, 2, 2.91],
])('wear: %s', (_, age, wearFactor, seconds) => {
  expect(tyreWear(medium, age, wearFactor)).toBeCloseTo(seconds, 10)
})
