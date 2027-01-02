import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision, RaceConfig } from '../src/engine/types'
import { App } from '../src/ui/App'
import { gapText, lapTimeText } from '../src/ui/format'
import { PitWall } from '../src/ui/PitWall'
import type { RunnerView } from '../src/ui/raceRunner'
import type { RaceView } from '../src/ui/raceState'
import { chooseSeed } from '../src/ui/seed'

const config: RaceConfig = { seed: 1, playerCar: 11, track, tyres, drivers }
const base: RaceView = { raceId: 1, lastRequestId: 1, waiting: false, history: [], calls: [] }

const noop = () => {}
const showView = (view: Partial<RunnerView>) =>
  renderToStaticMarkup(
    <PitWall
      view={{ config, race: base, playing: false, speed: 1, ...view }}
      onNextLap={noop}
      onPlaying={noop}
      onSpeed={noop}
      onCall={noop}
      onSafetyCarCall={noop}
      onRewind={noop}
      onPredict={noop}
      onCancelPrediction={noop}
      onNewRace={noop}
    />,
  )
const show = (race: Partial<RaceView>) =>
  showView({ race: { ...base, ...race } })
const showLap = (lap: number, log: Decision[] = []) => show({ history: [replay(config, log, lap)] })
/** The rows of the tower, which is the first table on the page. */
const rows = (html: string) => (html.split('</table>')[0] ?? '').split('<tr').slice(2)
const disabled = (html: string) =>
  [...html.matchAll(/<button[^>]*disabled=""[^>]*>([^<]*)/g)].map((match) => match[1])
const text = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')

test('the app shows its name, says it is unofficial and shows the seed from the address', () => {
  const html = renderToStaticMarkup(<App search="?seed=4242" />)
  expect(html).toContain('BoxBox')
  expect(html).toContain('Unofficial')
  expect(html).toContain('>4242<')
  expect(html).not.toContain('role="alert"')
})

test('a bad seed in the address shows a message', () => {
  const html = renderToStaticMarkup(<App search="?seed=abc" />)
  expect(html).toMatch(/role="alert".*not valid.*random/)
})

test.each([
  ['0', 0],
  ['42', 42],
  ['-7', -7],
  ['2147483647', 2147483647],
  ['-2147483648', -2147483648],
])('seed %s is used as it is', (value, seed) => {
  expect(chooseSeed(`?seed=${value}`)).toEqual({ seed })
})

test.each(['', 'abc', '1.5', '1e3', '0x10', '%201', '2147483648', '-2147483649', '99999999999999999999'])(
  'seed "%s" is refused and a valid random one is used',
  (value) => {
    const { seed, problem } = chooseSeed(`?seed=${value}`)
    expect(problem).toBeDefined()
    expect(seed).toBe(seed | 0)
  },
)

test('without a seed in the address, each race gets a random one and no message', () => {
  const picks = Array.from({ length: 20 }, () => chooseSeed('?other=1'))
  expect(picks.every(({ seed, problem }) => seed === (seed | 0) && problem === undefined)).toBe(true)
  expect(new Set(picks.map(({ seed }) => seed)).size).toBeGreaterThan(1)
})

test('lap times and gaps round to thousandths', () => {
  expect(lapTimeText(98.42)).toBe('1:38.420')
  expect(lapTimeText(61.0004)).toBe('1:01.000')
  expect(lapTimeText(59.9996)).toBe('1:00.000')
  expect(gapText(1.8424)).toBe('+1.842')
})

test('the grid shows every car in order, without lap times', () => {
  const grid = rows(showLap(0))
  expect(grid).toHaveLength(20)
  grid.forEach((row, index) => expect(row).toContain(drivers[index]?.name))
  expect(text(grid[0] ?? '')).toContain('|Leader|-|-|0|')
  expect(text(grid[2] ?? '')).toContain('|+0.800|+0.400|-|0|')
})

test('the tower follows the running order and shows team, tyre, gaps and stops as text', () => {
  const { cars } = replay(config, [], 20)
  const shown = rows(showLap(20))
  cars.forEach((car, index) => {
    const driver = drivers.find(({ id }) => id === car.id)
    const row = text(shown[index] ?? '')
    expect(row).toContain(`|${driver?.name}|`)
    expect(row).toContain(`|${driver?.team}|`)
    expect(row).toContain(`|${car.compound} |${car.tyreAge}|`)
    expect(row).toContain(`|${lapTimeText(car.lastLapTime)}|${car.pitLaps.length}|`)
  })
  const [first, second, third] = cars
  if (!first || !second || !third) throw new Error('Cars are missing')
  const gaps = `|${gapText(third.totalTime - first.totalTime)}|${gapText(third.totalTime - second.totalTime)}|`
  expect(text(shown[2] ?? '')).toContain(gaps)
})

test('only the player is marked You', () => {
  const marked = rows(showLap(0)).filter((row) => row.includes('>You<'))
  expect(marked).toHaveLength(1)
  expect(marked[0]).toContain('Anton Brisk')
})

test('a stop is marked Pit on that lap only', () => {
  const log: Decision[] = [{ lap: 10, type: 'pit', compound: 'hard' }]
  const player = (lap: number) => rows(showLap(lap, log)).find((row) => row.includes('>You<'))
  expect(player(10)).toContain(', Pit<')
  expect(player(11)).not.toContain(', Pit<')
})

test('the finish shows my position and marks the 30 s penalty', () => {
  const position = replay(config, [], 50).cars.findIndex((car) => car.id === 11) + 1
  const html = showLap(50)
  expect(html).toContain(`Finished: you are P${position} of 20, with a 30 s penalty`)
  expect(disabled(html)).toEqual(['Play', 'Next lap'])
  const penalised = rows(html).filter((row) => row.includes('+30 s penalty'))
  expect(penalised).toHaveLength(1)
  expect(penalised[0]).toContain('>You<')
  expect(showLap(49)).not.toContain('penalty')
})

test('with two compounds there is no penalty at the finish', () => {
  const html = showLap(50, [{ lap: 20, type: 'pit', compound: 'hard' }])
  expect(html).toContain('Finished: you are P')
  expect(html).not.toContain('penalty')
})

test('a worker error is shown, before the start and during the race', () => {
  const early = show({ error: 'Broken' })
  expect(early).toMatch(/role="alert"[^>]*>Broken</)
  expect(early).not.toContain('Starting the race')

  // After a crash the last lap stays, but no more laps can be asked for.
  const crashed = show({ error: 'Broken', waiting: true, history: [replay(config, [], 3)] })
  expect(crashed).toMatch(/role="alert"[^>]*>Broken</)
  expect(rows(crashed)).toHaveLength(20)
  expect(disabled(crashed)).toEqual(['Play', 'Next lap'])
})

test('the controls show the lap, my position and the speed in use', () => {
  const html = showView({ race: { ...base, history: [replay(config, [], 0)] }, speed: 2 })
  expect(html).toContain('Lap 0 / 50')
  expect(html).toContain('P11 of 20')
  expect(html).toMatch(/checked=""[^>]*>2x/)
  expect(disabled(html)).toEqual([])
})

test('while playing, the button says Pause and laps are not announced', () => {
  const html = showView({ race: { ...base, history: [replay(config, [], 3)] }, playing: true })
  expect(html).toContain('>Pause<')
  expect(html).toMatch(/role="status"[^>]*>Playing</)
  expect(disabled(html)).toEqual(['Next lap'])
})

test('an armed call names its lap and tyre, and no call means staying out', () => {
  const race = { ...base, history: [replay(config, [], 22)] }
  expect(showView({ race })).toMatch(/role="status"[^>]*>Staying out</)
  const armed = showView({ race, call: 'hard' })
  expect(armed).toMatch(/role="status"[^>]*>Box on lap 23 for hard</)
  expect(text(armed)).toMatch(/you rejoin about P\d+, behind \w+/)
})

test('the reminder about a second compound goes away after a stop', () => {
  const log: Decision[] = [{ lap: 10, type: 'pit', compound: 'hard' }]
  expect(showLap(9)).toContain('You still need a second compound')
  expect(showLap(10, log)).not.toContain('You still need a second compound')
})

test('pit calls close before the final lap and are gone at the finish', () => {
  expect(showLap(48)).not.toContain('Too late to stop')
  expect(showLap(49)).toMatch(/Too late to stop.*<fieldset disabled=""/)
  expect(showLap(50)).not.toContain('aria-label="Pit call"')
})

test('the chart starts with the car ahead on the grid as the rival', () => {
  expect(showLap(0)).toMatch(/<option value="10" selected="">Noor Haddix/)
  const pole = { ...config, playerCar: 1 }
  const html = showView({ config: pole, race: { ...base, history: [replay(pole, [], 0)] } })
  expect(html).toMatch(/<option value="2" selected="">Elin Stroud/)
})

// In this race, car 17 retires on lap 16 and the player on lap 30.
const unlucky = { ...config, seed: 349 }
const showUnlucky = (lap: number) =>
  showView({ config: unlucky, race: { ...base, history: [replay(unlucky, [], lap)] } })

test('a retired car is shown as out, at the bottom of the tower', () => {
  const last = text(rows(showUnlucky(16)).at(-1) ?? '')
  expect(last).toContain('|-|Oskar Nyberg|Copperline|, retired on lap 16|')
  expect(last).toContain('|Out|-|-|')
})

test('when my car retires I can watch to the finish but not pit', () => {
  const html = showUnlucky(30)
  expect(html).toMatch(/role="alert"[^>]*>Your car retired on lap 30/)
  expect(html).not.toContain('aria-label="Pit call"')
  expect(disabled(html)).toEqual([])
  const finish = showUnlucky(50)
  expect(finish).toContain('Finished: you retired on lap 30')
  expect(finish).not.toContain('penalty')
})

// Seed 1 has a safety car on laps 14 to 19.
test('the safety car is announced with the cheaper stop, and cannot be called again', () => {
  const out = showLap(13)
  expect(out).toMatch(/role="status"[^>]*>Safety car: a stop on the next lap costs 12 s instead of 22 s</)
  expect(text(out)).toContain('A stop costs 12 s.')
  expect(out).not.toContain('Call safety car')
  for (const lap of [12, 19]) {
    expect(showLap(lap)).toMatch(/role="status"[^>]*>No safety car</)
    expect(text(showLap(lap))).toContain('A stop costs 22 s.')
  }
})

test('a called safety car says when it comes out, and it is too late before the final lap', () => {
  const html = showView({ race: { ...base, history: [replay(config, [], 5)] }, safetyCarCall: true })
  expect(html).toMatch(/role="status"[^>]*>Safety car called on lap 6, out from lap 7</)
  expect(html).toContain('Cancel safety car')
  expect(disabled(showLap(49))).toEqual(['Call safety car'])
  expect(showLap(50)).not.toContain('Call safety car')
})

test('a race can be rewound during it and after the finish, but not after a crash', () => {
  expect(showLap(10)).toContain('Pick an earlier lap')
  expect(showLap(50)).toContain('Pick an earlier lap')
  const crashed = show({ error: 'Broken', waiting: true, history: [replay(config, [], 3)] })
  expect(crashed).not.toContain('Pick an earlier lap')
})

test('the weather bar shows the track and the forecast', () => {
  const state = replay(config, [], 20)
  const bar = (weather: Partial<typeof state.weather>, lap = 20) =>
    text(show({ history: [{ ...state, lap, weather: { track: 'dry', raining: false, front: null, ...weather } }] }))
  expect(bar({})).toContain('|Dry track|No rain in the forecast|')
  expect(bar({ front: 3 })).toContain('|Dry track|Rain expected in 3 laps (lap 24), 85% likely|')
  expect(bar({ front: 1 })).toContain('Rain expected in 1 lap (lap 22), 95% likely')
  expect(bar({ front: 3 }, 47)).toContain('|Rain expected after the finish|')
  expect(bar({ track: 'damp', raining: true })).toContain('|Damp track, raining|')
  expect(bar({ track: 'wet' })).toContain('|Wet track, the rain has stopped|')
})

test('all five tyres can be called', () => {
  const html = text(showLap(20))
  for (const name of ['Stay out this lap', 'Soft', 'Medium', 'Hard', 'Inter', 'Wet']) expect(html).toContain(`|${name}|`)
})
