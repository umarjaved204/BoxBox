import { expect, test } from 'vitest'
import { callFromKey } from '../src/ui/callKey'

const press = { key: 's', ctrlKey: false, altKey: false, metaKey: false, repeat: false, target: null }

test.each([
  ['s', 'soft'],
  ['S', 'soft'],
  ['1', 'soft'],
  ['m', 'medium'],
  ['2', 'medium'],
  ['h', 'hard'],
  ['3', 'hard'],
  ['Escape', undefined],
])('%s calls %s', (key, compound) => {
  expect(callFromKey({ ...press, key })).toEqual({ compound })
})

test.each([{ key: 'x' }, { key: '4' }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { repeat: true }])(
  '%o makes no call',
  (change) => {
    expect(callFromKey({ ...press, ...change })).toBeNull()
  },
)
