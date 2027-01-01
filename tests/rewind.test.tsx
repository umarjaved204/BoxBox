import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { Decision } from '../src/engine/types'
import { Rewind } from '../src/ui/Rewind'

const calls: Decision[] = [
  { lap: 16, type: 'pit', compound: 'hard' },
  { lap: 20, type: 'safetyCar' },
]
const show = (lap?: number) =>
  renderToStaticMarkup(<Rewind lap={lap} calls={calls} onRewind={() => {}} />).replace(/<[^>]+>/g, '|')

test.each([
  [0, 'Rewind to the start', 'Removes 2 later calls'],
  [15, 'Rewind to lap 15', 'Removes 2 later calls'],
  [16, 'Rewind to lap 16', 'Removes 1 later call|'],
])('the button for lap %i says how many calls it removes', (lap, button, removes) => {
  expect(show(lap)).toContain(button)
  expect(show(lap)).toContain(removes)
})

test('nothing is said about calls when none are removed', () => {
  expect(show(20)).toContain('Rewind to lap 20')
  expect(show(20)).not.toContain('Removes')
})

test('without a picked lap there is a hint and no button', () => {
  expect(show()).toContain('Pick an earlier lap')
  expect(show()).not.toContain('Rewind to')
})
