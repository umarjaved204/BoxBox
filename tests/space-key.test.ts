import { expect, test } from 'vitest'
import { isPlayKey } from '../src/ui/spaceKey'

const press = { key: ' ', ctrlKey: false, altKey: false, metaKey: false, target: null }

test('a plain Space press plays or pauses', () => {
  expect(isPlayKey(press)).toBe(true)
})

test.each([{ key: 'Enter' }, { ctrlKey: true }, { altKey: true }, { metaKey: true }])('%o does not', (change) => {
  expect(isPlayKey({ ...press, ...change })).toBe(false)
})
