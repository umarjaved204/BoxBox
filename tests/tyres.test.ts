import { expect, test } from 'vitest'
import { stintTime, tyreWear } from '../src/engine/tyres'
import { slick } from './slick'

const medium = slick(0.5, 0.055, 23)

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

test('stint time adds the compound and wear time of each lap', () => {
  // Ages 22, 23 and 24: three offsets, then 1.21 + 1.265 + 1.34 of wear.
  expect(stintTime(medium, 22, 3, 1)).toBeCloseTo(5.315, 10)
  expect(stintTime(medium, 22, 0, 1)).toBe(0)
})
