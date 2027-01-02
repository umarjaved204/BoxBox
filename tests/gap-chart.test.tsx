import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { createRace, step } from '../src/engine/step'
import type { CarId, Decision, RaceConfig, RaceState } from '../src/engine/types'
import { GapChart } from '../src/ui/GapChart'
import { gapScale, gapsToLeader, lapSummary } from '../src/ui/gaps'

const config: RaceConfig = { seed: 297, playerCar: 11, track, tyres, drivers }
const pit = (lap: number): Decision => ({ lap, type: 'pit', compound: 'hard' })

function race(laps: number, log: Decision[] = [], raceConfig = config): RaceState[] {
  let state = createRace(raceConfig)
  const history = [state]
  for (let lap = 1; lap <= laps; lap++) {
    state = step(state, log.filter((call) => call.lap === lap))
    history.push(state)
  }
  return history
}

const show = (history: RaceState[], rival: CarId = 10, raceConfig = config) =>
  renderToStaticMarkup(<GapChart config={raceConfig} history={history} rival={rival} onRival={() => {}} />)

/** The points of the thick player line and the dashed rival line. */
function lines(html: string) {
  const found = [...html.matchAll(/<polyline points="([^"]*)"([^>]*)>/g)]
  const points = (text = '') => text.split(' ').map((point) => point.split(',').map(Number))
  const player = found.filter(([, , rest]) => rest?.includes('stroke-width="4"'))
  const rival = found.filter(([, , rest]) => rest?.includes('stroke-dasharray'))
  expect([found.length, player.length, rival.length]).toEqual([20, 1, 1])
  return { player: points(player[0]?.[1]), rival: points(rival[0]?.[1]) }
}

/** Whether the label at the end of a line sits above the line. */
function labelAbove(html: string, name: string) {
  const match = new RegExp(`<span class="([^"]*)"[^>]*>${name}</span>`).exec(html)
  if (!match) throw new Error(`There is no label for ${name}`)
  return match[1]?.includes('-translate-y-full')
}

const linePoints = (history: RaceState[], id: CarId) =>
  gapsToLeader(history)
    .get(id)
    ?.map((gap, lap) => [lap, gap])

test('gaps are measured from whoever leads that lap', () => {
  const history = race(50, [pit(16)])
  const gaps = gapsToLeader(history)
  const leaders = new Set<CarId>()
  history.forEach(({ cars }, lap) => {
    const leader = cars[0]
    if (!leader) throw new Error('There is no leader')
    leaders.add(leader.id)
    for (const car of cars) expect(gaps.get(car.id)?.[lap]).toBe(car.totalTime - leader.totalTime)
  })
  expect(leaders.size).toBeGreaterThan(1)
})

test.each([
  [0, 5, 6],
  [4.4, 5, 6],
  [22, 25, 6],
  [45, 50, 6],
  [196, 250, 6],
])('a largest gap of %f s gives a scale to %i s', (largest, max, count) => {
  const scale = gapScale(largest)
  expect(scale.max).toBe(max)
  expect(scale.ticks).toHaveLength(count)
  expect(scale.ticks.at(-1)).toBe(max)
})

test('the summary says who is ahead', () => {
  expect(lapSummary(18, 0, 0.4, 'Haddix')).toBe('Lap 18: you are 0.400 s ahead of Haddix. You: leading. Haddix: +0.400.')
  expect(lapSummary(19, 5.5, 5, 'Haddix')).toContain('you are 0.500 s behind Haddix')
  expect(lapSummary(20, 5, 5, 'Haddix')).toContain('you are level with Haddix')
})

test('the grid already has labels and a summary', () => {
  const html = show(race(0))
  expect(html).toContain('Lap 0: you are 0.400 s behind Haddix')
  expect(labelAbove(html, 'You')).toBe(false)
  expect(labelAbove(html, 'Haddix')).toBe(true)
})

test('both lines are drawn from the gaps, and each stop is marked PIT with its name', () => {
  const history = race(20, [pit(16)])
  const html = show(history)
  const { player, rival } = lines(html)
  expect(player).toEqual(linePoints(history, 11))
  expect(rival).toEqual(linePoints(history, 10))
  expect(html.match(/>You PIT</g)).toHaveLength(1)
  expect(html.match(/>Haddix PIT</g)).toHaveLength(1)
  expect(labelAbove(html, 'You')).toBe(true) // The lap 16 undercut worked.
})

test('when I lead every lap, my line stays at 0 and my label is on top', () => {
  const fast = { ...config, playerCar: 1, drivers: drivers.map((driver) => ({ ...driver, pace: driver.id === 1 ? -3 : 1 })) }
  const html = show(race(10, [], fast), 2, fast)
  expect(lines(html).player).toEqual(Array.from({ length: 11 }, (_, lap) => [lap, 0]))
  expect(labelAbove(html, 'You')).toBe(true)
  expect(html).toContain('ahead of Stroud. You: leading.')
})

test('when I am last, my whole line fits on the chart', () => {
  // Without a stop the player finishes last here, with the 30 s penalty on lap 50.
  const history = race(50)
  expect(history.at(-1)?.cars.at(-1)?.id).toBe(11)
  const html = show(history, 1)
  const [, top = 0, , height = 0] = (/viewBox="([^"]*)"/.exec(html)?.[1] ?? '').split(' ').map(Number)
  const largest = Math.max(...lines(html).player.map(([, gap]) => gap ?? 0))
  expect(largest).toBeGreaterThan(30)
  expect(largest).toBeLessThan(top + height)
  expect(labelAbove(html, 'You')).toBe(false)
})

test('a rival changed during the race gets its whole line, label, stops and summary', () => {
  const history = race(30, [pit(16)])
  const before = show(history, 10)
  const after = show(history, 1)
  expect(lines(after).player).toEqual(lines(before).player)
  expect(lines(after).rival).toEqual(linePoints(history, 1))
  expect(after).toContain('>Varga PIT<')
  expect(after).toMatch(/Lap 30: you are [\d.]+ s (ahead of|behind) Varga/)
  expect(() => labelAbove(after, 'Varga')).not.toThrow()
  expect(after).not.toMatch(/Haddix(?!<\/option>)/)
})

test('the line of a retired rival ends on its last lap, and it never looks like the leader', () => {
  // In this race, car 17 retires on lap 16.
  const history = race(20, [], { ...config, seed: 349 })
  const html = show(history, 17, { ...config, seed: 349 })
  expect(lines(html).rival.at(-1)?.[0]).toBe(15)
  expect(html).toMatch(/>Nyberg out</)
  expect(html).toMatch(/Lap 20: You: \+[\d.]+\. Nyberg: out\./)
  expect(html).toMatch(/<th scope="row">16<\/th><td>.*?<\/td><td>Out<\/td>/)
})

test('laps behind the safety car are shaded', () => {
  // In this race it is out on laps 14 to 19.
  const shaded = (laps: number) =>
    [...show(race(laps, [], { ...config, seed: 1 })).matchAll(/<rect x="(\d+)"[^>]*fill-medium/g)].map((match) => Number(match[1]) + 1)
  expect(shaded(13)).toEqual([])
  expect(shaded(25)).toEqual([14, 15, 16, 17, 18, 19])
})

test('damp and wet laps are marked on the chart and named in the table', () => {
  // In this race the track is damp from lap 12, wet from lap 14, damp from lap 23 and dry from lap 31.
  const html = show(race(35, [], { ...config, seed: 9, track: { ...track, rainChance: 0.012 } }))
  const marked = [...html.matchAll(/<rect x="(\d+)"[^>]*class="(fill-wet[^"]*)"/g)]
  const laps = (fill: string) => marked.filter((match) => match[2] === fill).map((match) => Number(match[1]) + 1)
  expect(laps('fill-wet')).toEqual([14, 15, 16, 17, 18, 19, 20, 21, 22])
  expect(laps('fill-wet/40')).toEqual([12, 13, 23, 24, 25, 26, 27, 28, 29, 30])
  expect(html).toContain('Blue strip')
  const trackOn = (lap: number) => new RegExp(`<th scope="row">${lap}</th>.*?<td>(\\w+|-)</td></tr>`).exec(html)?.[1]
  expect([0, 11, 12, 14, 31].map(trackOn)).toEqual(['-', 'dry', 'damp', 'wet', 'dry'])
  expect(show(race(35))).not.toMatch(/fill-wet|Blue strip/)
})
