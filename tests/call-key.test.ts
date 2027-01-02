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
  ['i', 'intermediate'],
  ['I', 'intermediate'],
  ['4', 'intermediate'],
  ['w', 'wet'],
  ['5', 'wet'],
  ['Escape', undefined],
])('%s calls %s', (key, compound) => {
  expect(callFromKey({ ...press, key })).toEqual({ compound })
})

test.each([{ key: 'x' }, { key: '6' }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { repeat: true }])(
  '%o makes no call',
  (change) => {
    expect(callFromKey({ ...press, ...change })).toBeNull()
  },
)

test.each(['i', 'w', '4', '5'])('%s does nothing while typing', (key) => {
  const field = { closest: () => ({}) } as unknown as Element
  expect(callFromKey({ ...press, key, target: field })).toBeNull()
})
