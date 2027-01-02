import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import type { Decision } from '../src/engine/types'
import { finishSummary } from '../src/ui/finishSummary'
import { PredictionPanel } from '../src/ui/PredictionPanel'
import type { Prediction } from '../src/ui/raceRunner'

const show = (prediction?: Partial<Prediction>, open = true) =>
  renderToStaticMarkup(
    <PredictionPanel
      prediction={prediction && { lap: 15, decisions: [], done: 0, ...prediction }}
      playerCar={11}
      open={open}
      onPredict={() => {}}
      onCancel={() => {}}
    />,
  ).replace(/<!-- -->/g, '')

/** Counts for 20 positions and retirements, from the few that are not 0. */
const counts = (some: Record<number, number>, out = 0) => [
  ...Array.from({ length: 20 }, (_, index) => some[index + 1] ?? 0),
  out,
]

test('the summary finds the most likely position and the middle 80% of finishes', () => {
  expect(finishSummary(counts({ 3: 1, 5: 4, 6: 4, 9: 1 }))).toEqual({ likely: 5, best: 3, worst: 6, retireShare: 0 })
  // Retirements are not finishes, so they do not move the range.
  expect(finishSummary(counts({ 4: 10 }, 30))).toEqual({ likely: 4, best: 4, worst: 4, retireShare: 0.75 })
  expect(finishSummary(counts({}, 10))).toEqual({ retireShare: 1 })
})

test.each<[string, Decision[]]>([
  ['Lap 16: Stay out this lap', []],
  ['Lap 16: Box for hard', [{ lap: 16, type: 'pit', compound: 'hard' }]],
  ['Lap 16: Stay out this lap and call the safety car', [{ lap: 16, type: 'safetyCar' }]],
])('a result names its call and what happens after it: %s', (text, decisions) => {
  const html = show({ decisions, done: 1000, positionCounts: { 11: counts({ 10: 600, 11: 370 }, 30) } })
  expect(html).toContain(`${text}<`)
  expect(html).toContain('Most likely P10. At least 80% of finishes are P10 to P11. You retire in 3% of runs.')
  expect(html).toContain('After lap 16, your car pits like a rival.')
  expect(html).toContain('Predict finish')
})

test('a small chance of retiring is not shown as 0', () => {
  expect(show({ positionCounts: { 11: counts({ 10: 998 }, 2) } })).toContain('under 1% of runs')
  expect(show({ positionCounts: { 11: counts({ 10: 1000 }) } })).toContain('You retire in 0% of runs')
  expect(show({ positionCounts: { 11: counts({}, 1000) } })).toContain('You retire in every run.')
})

test('a running prediction shows its progress and can be cancelled, even after the finish', () => {
  const html = show({ done: 450 }, false)
  expect(html).toMatch(/<progress[^>]*max="1000"[^>]*value="450"/)
  expect(html).toContain('>Cancel prediction<')
  expect(html).not.toContain('disabled=""')
})

test('an error is an alert, and another prediction can start', () => {
  const html = show({ error: 'It broke' })
  expect(html).toMatch(/role="alert"[^>]*>It broke/)
  expect(html).toContain('Predict finish')
})

test('no new prediction can start once the race is over', () => {
  expect(show(undefined, false)).toContain('disabled=""')
})
