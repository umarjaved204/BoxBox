import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import type { Decision, RaceConfig } from '../src/engine/types'
import { finishSummary, tooClose } from '../src/ui/finishSummary'
import { percentText } from '../src/ui/format'
import { PredictionPanel } from '../src/ui/PredictionPanel'
import type { Prediction } from '../src/ui/raceRunner'

const config: RaceConfig = { seed: 1, playerCar: 11, track, tyres, drivers }

const show = (prediction?: Partial<Prediction>, open = true, lap = 15, hideChart = false) =>
  renderToStaticMarkup(
    <PredictionPanel
      prediction={prediction && { lap: 15, decisions: [], done: 0, ...prediction }}
      config={config}
      lap={lap}
      hideChart={hideChart}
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
  expect(finishSummary(counts({ 3: 1, 5: 4, 6: 4, 9: 1 }))).toMatchObject({
    likely: 5,
    best: 3,
    worst: 6,
    average: 5.6,
    topTen: 1,
    retireShare: 0,
  })
  // Retirements are not finishes, so they do not move the range.
  expect(finishSummary(counts({ 4: 10 }, 30))).toMatchObject({
    likely: 4,
    best: 4,
    worst: 4,
    average: 4,
    topTen: 0.25,
    retireShare: 0.75,
  })
  expect(finishSummary(counts({}, 10))).toEqual({ runs: 10, finishes: 0, topTen: 0, retireShare: 1 })
  // The better of two positions that are level, and P11 is not in the top 10.
  expect(finishSummary(counts({ 10: 5, 11: 5 }))).toMatchObject({ likely: 10, average: 10.5, variance: 0.25, topTen: 0.5 })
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

test('a result says how long the runs took', () => {
  const done = { done: 1000, positionCounts: { 11: counts({ 10: 1000 }) } }
  expect(show({ ...done, ms: 1290 })).toContain('your car pits like a rival. Simulated in 1.3 s.')
  expect(show(done)).not.toContain('Simulated in')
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

test('percentages only say 0 or 100 when they mean it', () => {
  expect([0, 0.004, 0.344, 0.996, 1].map(percentText)).toEqual(['0%', 'under 1%', '34%', 'over 99%', '100%'])
})

test('calls are too close only if the top 10 and the average are both within the error', () => {
  const even = counts({ 10: 500, 11: 500 })
  expect(tooClose(even, even)).toBe(true)
  // For 50% of 1,000 runs in each, the limit is 1.96 * sqrt(0.5 / 1000), which is 4.4 points.
  expect(tooClose(even, counts({ 10: 540, 11: 460 }))).toBe(true)
  expect(tooClose(even, counts({ 10: 546, 11: 454 }))).toBe(false)
  // The same top 10, but clearly another position.
  expect(tooClose(counts({ 2: 1000 }), counts({ 3: 1000 }))).toBe(false)
  // The same average, but another chance of the top 10.
  expect(tooClose(counts({ 8: 500, 12: 500 }), counts({ 9: 750, 13: 250 }))).toBe(false)
  expect(tooClose(counts({}, 1000), counts({}, 1000))).toBe(true)
})

const hard: Decision[] = [{ lap: 16, type: 'pit', compound: 'hard' }]
const before: Prediction = { lap: 15, decisions: [], done: 1000, positionCounts: { 11: counts({ 9: 300, 11: 670 }, 30) } }
const now = { decisions: hard, done: 1000, positionCounts: { 11: counts({ 9: 600, 10: 370 }, 30) }, before }
/** The cells of the row with this name, in the table with this label. */
const row = (html: string, table: string, name: string) => {
  const part = html.split(`aria-label="${table}"`)[1]?.split('</table>')[0] ?? ''
  const found = part.split('<tr').find((text) => text.replace(/<[^>]+>/g, '|').includes(`|${name}|`))
  return [...(found ?? '').matchAll(/<td[^>]*>([^<]*)/g)].map((match) => match[1])
}

test('two calls from the same lap are compared, as bars and as outlines', () => {
  const html = show(now)
  expect(row(html, 'Predicted finish', 'Box for hard')).toEqual(['P9', '97%', '3%'])
  expect(row(html, 'Predicted finish', 'Stay out this lap')).toEqual(['P11', '30%', '3%'])
  expect(html).not.toContain('too close')
  // The bars are as tall as the numbers in the table. Empty positions have none.
  const bars = (style: string) =>
    [...html.matchAll(new RegExp(`<rect[^>]*height="([^"]*)" class="${style}"`, 'g'))].map((match) => Math.round(Number(match[1])))
  expect(bars('fill-accent')).toEqual([60, 37, 3])
  expect(bars('fill-none stroke-ink')).toEqual([30, 67, 3])
  expect(row(html, 'Share of runs by position', 'P9')).toEqual(['60%', '30%'])
  expect(row(html, 'Share of runs by position', 'P10')).toEqual(['37%', '0%'])
  expect(row(html, 'Share of runs by position', 'Out')).toEqual(['3%', '3%'])
  expect(html).toContain('After lap 16, your car pits like a rival.')
})

test('calls that chance could explain are called too close', () => {
  expect(show({ ...now, positionCounts: before.positionCounts })).toContain('These two calls are too close to separate.')
})

test('running another lap removes the earlier call, and the result stays', () => {
  const html = show(now, true, 16)
  expect(row(html, 'Predicted finish', 'Box for hard')).toEqual(['P9', '97%', '3%'])
  expect(html).not.toContain('Stay out this lap')
  expect(html).not.toContain('stroke-ink')
})

test('while the second call runs, only the outline of the first shows', () => {
  const html = show({ decisions: hard, done: 50, before })
  expect(html).toContain('stroke-ink')
  expect(html).not.toContain('fill-accent')
  expect(html).not.toContain('Predicted order of the field')
  expect(show({ done: 50 })).not.toContain('<svg')
})

test('the field is in order of average finish, with cars that are always out last', () => {
  const positionCounts = Object.fromEntries(drivers.map(({ id }) => [id, counts({ [21 - id]: 1000 })]))
  positionCounts[20] = counts({}, 1000)
  const html = show({ positionCounts })
  const field = html.split('aria-label="Predicted order of the field"')[1] ?? ''
  const names = [...field.matchAll(/<th scope="row"[^>]*>([^<]*)/g)].map((match) => match[1])
  expect(names).toHaveLength(20)
  expect(names[0]).toBe('Hugo Castellan')
  expect(names.at(-1)).toBe('Maren Dufay')
  expect(row(html, 'Predicted order of the field', 'Anton Brisk (you)')).toEqual(['10.0', 'P10', '0%'])
  expect(row(html, 'Predicted order of the field', 'Maren Dufay')).toEqual(['Out', '-', '100%'])
})

test('on a phone the chart is only in its own tab', () => {
  expect(show(now, true, 15, true)).toContain('max-md:hidden')
  expect(show(now)).not.toContain('max-md:hidden')
})
