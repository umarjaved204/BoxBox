import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import alderPark from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import { rivalStop } from '../src/engine/rivals'
import { random, WHOLE_LAP, type Purpose } from '../src/engine/rng'
import { createRace, step } from '../src/engine/step'
import { isRainTyre, needsSecondCompound } from '../src/engine/tyres'
import type { Decision, RaceConfig, RaceState, Weather } from '../src/engine/types'
import { nextWeather, rainLikelihood } from '../src/engine/weather'
import { handleMessage } from '../src/worker/race'
import { deepFreeze } from './freeze'
import { possibleCalls } from './possible-calls'

/** Alder Park with more rain, so that few races are dry. */
const track = { ...alderPark, rainChance: 0.1 }
const config = (seed: number): RaceConfig => ({ seed, playerCar: 11, track, tyres, drivers })

function runRace(raceConfig: RaceConfig, log: Decision[] = []): RaceState[] {
  let state = createRace(raceConfig)
  const history = [state]
  while (state.lap < raceConfig.track.laps) {
    state = step(deepFreeze(state), log.filter((call) => call.lap === state.lap + 1))
    history.push(state)
  }
  return history
}
const races = Array.from({ length: 150 }, (_, seed) => runRace(config(seed)))

const dry: Weather = { track: 'dry', raining: false, front: null }
const front = (laps: number): Weather => ({ ...dry, front: laps })
const rain = (on: Weather['track']): Weather => ({ track: on, raining: true, front: null })
const drying = (on: Weather['track']): Weather => ({ track: on, raining: false, front: null })

test.each<[name: string, now: Weather, draws: Partial<Record<Purpose, number>>, next: Weather]>([
  ['nothing happens', dry, { front: 0.1 }, dry],
  ['the closest new front', dry, { front: 0.09, frontDistance: 0 }, front(3)],
  ['the furthest new front', dry, { front: 0.09, frontDistance: 0.999 }, front(8)],
  ['a front vanishes', front(5), { frontMove: 0.039 }, dry],
  ['a front stands still', front(5), { frontMove: 0.041 }, front(5)],
  ['a front still stands still', front(1), { frontMove: 0.28 }, front(1)],
  ['a front moves closer', front(5), { frontMove: 0.3 }, front(4)],
  ['the rain starts', front(1), { frontMove: 0.3 }, rain('damp')],
  ['rain leaves the track damp', rain('damp'), { rainEnd: 0.12, trackChange: 0.25 }, rain('damp')],
  ['rain makes the track wet', rain('damp'), { rainEnd: 0.12, trackChange: 0.24 }, rain('wet')],
  ['a wet track stays wet in the rain', rain('wet'), { rainEnd: 0.12, trackChange: 0 }, rain('wet')],
  ['the rain stops', rain('wet'), { rainEnd: 0.11 }, drying('wet')],
  ['a wet track dries one step', drying('wet'), { trackChange: 0.29 }, drying('damp')],
  ['a damp track dries', drying('damp'), { trackChange: 0.29 }, dry],
  ['a damp track stays damp', drying('damp'), { trackChange: 0.3 }, drying('damp')],
])('%s', (_, now, draws, next) => {
  const draw = (purpose: Purpose) => {
    const luck = draws[purpose]
    if (luck === undefined) throw new Error(`Unexpected draw: ${purpose}`)
    return luck
  }
  expect(nextWeather(now, 0.1, draw)).toEqual(next)
})

test('a forecast is never early, and about 26% of fronts miss', () => {
  const late: number[] = []
  let missed = 0
  for (let seed = 0; seed < 4000; seed++) {
    let weather = nextWeather(dry, 1, (purpose) => random(seed, 0, WHOLE_LAP, purpose))
    const expected = weather.front ?? NaN
    let lap = 0
    while (weather.front !== null) {
      lap++
      weather = nextWeather(weather, 1, (purpose) => random(seed, lap, WHOLE_LAP, purpose))
    }
    if (weather.raining) late.push(lap - expected)
    else missed++
  }
  expect(Math.min(...late)).toBe(0)
  expect(missed / 4000).toBeGreaterThan(0.24)
  expect(missed / 4000).toBeLessThan(0.28)
  const average = late.reduce((sum, laps) => sum + laps, 0) / late.length
  expect(average).toBeGreaterThan(1.6)
  expect(average).toBeLessThan(2)
})

test('the likelihood shown matches how often rain comes before the finish', () => {
  const groups = new Map<number, { shown: number; rained: number; count: number }>()
  for (let seed = 0; seed < 40_000; seed++) {
    const draw = (lap: number) => (purpose: Purpose) => random(seed, lap, WHOLE_LAP, purpose)
    let open: number[] = []
    let weather = dry
    const settle = (rained: number) => {
      for (const shown of open) {
        const group = groups.get(Math.floor(shown * 10)) ?? { shown: 0, rained: 0, count: 0 }
        groups.set(Math.floor(shown * 10), {
          shown: group.shown + shown,
          rained: group.rained + rained,
          count: group.count + 1,
        })
      }
      open = []
    }
    for (let lap = 1; lap < alderPark.laps; lap++) {
      weather = nextWeather(weather, alderPark.rainChance, draw(lap))
      if (weather.front !== null) open.push(rainLikelihood(weather.front, alderPark.laps - lap - 1))
      else settle(weather.raining ? 1 : 0)
    }
    settle(0)
  }
  expect(groups.size).toBeGreaterThan(5)
  for (const { shown, rained, count } of groups.values()) {
    if (count > 500) expect(Math.abs(shown - rained) / count).toBeLessThan(0.05)
  }
})

test('the likelihood is the one in decision 43, and 0 when the front cannot arrive in time', () => {
  const shown = [1, 2, 3, 4, 5, 6, 7, 8].map((laps) => Math.round(rainLikelihood(laps, 50) * 100))
  expect(shown).toEqual([95, 90, 85, 80, 76, 72, 68, 65])
  expect(rainLikelihood(3, 3)).toBeCloseTo(0.71 * 0.71 * 0.71, 10) // Only if it is on time.
  expect(rainLikelihood(3, 2)).toBe(0)
})

test('without a chance of rain, the weather never changes', () => {
  for (const { weather } of runRace({ ...config(1), track: { ...track, rainChance: 0 } })) expect(weather).toEqual(dry)
})

const logs = fc
  .uniqueArray(
    fc.record({
      lap: fc.integer({ min: 1, max: 49 }),
      call: fc.constantFrom('soft', 'hard', 'intermediate', 'wet', 'safetyCar' as const),
    }),
    { selector: ({ lap }) => lap, maxLength: 6 },
  )
  .map((calls) =>
    calls.map(({ lap, call }): Decision => (call === 'safetyCar' ? { lap, type: call } : { lap, type: 'pit', compound: call })),
  )

test('pit calls and manual safety cars never change the weather', () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 149 }), logs, (seed, log) => {
      const changed = runRace(config(seed), possibleCalls(config(seed), log))
      expect(changed.map(({ weather }) => weather)).toEqual(races[seed]?.map(({ weather }) => weather))
    }),
    { numRuns: 60 },
  )
})

test('a race in the rain can be replayed and rewound', () => {
  const rainy = races.findIndex((history) => history[25]?.weather.raining)
  const log: Decision[] = [{ lap: 20, type: 'pit', compound: 'intermediate' }]
  const history = runRace(config(rainy), log)
  expect(replay(config(rainy), log, 50)).toEqual(history[50])

  let live = handleMessage(undefined, { raceId: 1, requestId: 1, type: 'start', config: config(rainy) }).race
  for (let lap = 1; lap <= 40; lap++) {
    const decisions = log.filter((call) => call.lap === lap)
    live = handleMessage(live, { raceId: 1, requestId: lap + 1, type: 'advance', decisions }).race
  }
  const { reply } = handleMessage(live, { raceId: 1, requestId: 99, type: 'rewind', toLap: 25 })
  expect(reply).toMatchObject({ type: 'lap', lap: 25, weather: history[25]?.weather, cars: history[25]?.cars })
})

test('a rewind to before the rain starts brings the same rain, whatever the calls', () => {
  const seed = races.findIndex((history) => history.findIndex(({ weather }) => weather.raining) > 10)
  const start = races[seed]?.findIndex(({ weather }) => weather.raining) ?? NaN
  let live = handleMessage(undefined, { raceId: 1, requestId: 1, type: 'start', config: config(seed) }).race
  const runOn = (from: number, decisions: Decision[]) =>
    Array.from({ length: 50 - from }, (_, index) => {
      const lap = from + index + 1
      const calls = decisions.filter((call) => call.lap === lap)
      const { race, reply } = handleMessage(live, { raceId: 1, requestId: 1, type: 'advance', decisions: calls })
      live = race
      if (reply.type !== 'lap') throw new Error(reply.message)
      return reply.weather
    })
  const first = runOn(0, [])
  live = handleMessage(live, { raceId: 1, requestId: 1, type: 'rewind', toLap: start - 3 }).race
  const again = runOn(start - 3, [{ lap: start, type: 'pit', compound: 'wet' }, { lap: start + 1, type: 'safetyCar' }])
  expect(again.some(({ raining }) => raining)).toBe(true)
  expect(again).toEqual(first.slice(start - 3))
})

test('rivals choose the same when two races look the same but have different futures', () => {
  let different = 0
  races.slice(0, 40).forEach((history, seed) => {
    const now = history[20]
    if (!now) throw new Error('There is no lap 20')
    const other: RaceState = { ...now, config: config(seed + 1000) }
    for (const car of now.cars.filter(({ retiredOnLap }) => !retiredOnLap)) {
      const driver = drivers.find(({ id }) => id === car.id)
      if (!driver) throw new Error('There is no driver')
      expect(rivalStop(other, car, driver)).toBe(rivalStop(now, car, driver))
    }
    const later = (state: RaceState) => {
      for (let lap = 21; lap <= 50; lap++) state = step(state, [])
      return JSON.stringify(state.weather)
    }
    if (later(now) !== later(other)) different++
  })
  expect(different).toBeGreaterThan(10)
})

test('behind the safety car in the rain, nobody passes without a stop', () => {
  let checked = 0
  for (const history of races) {
    history.slice(1).forEach((after, index) => {
      const before = history[index]
      if (!before?.safetyCar || before.weather.track === 'dry') return
      checked++
      const order = (state: RaceState) =>
        state.cars
          .filter(({ id }) => after.cars.some((car) => car.id === id && !car.retiredOnLap && !car.pitLaps.includes(after.lap)))
          .map(({ id }) => id)
      // On the final lap, a 30 s penalty can also change the order.
      if (after.lap < 50) expect(order(after)).toEqual(order(before))
    })
  }
  expect(checked).toBeGreaterThan(20)
})

test('with rain on the final laps, every rival finishes without a penalty and nobody stops on lap 50', () => {
  const wetFinishes = races.filter((history) => history.slice(44, 50).every(({ weather }) => weather.track !== 'dry'))
  expect(wetFinishes.length).toBeGreaterThan(5)
  for (const history of wetFinishes) {
    for (const car of history[50]?.cars ?? []) {
      expect(car.pitLaps).not.toContain(50)
      if (car.id !== 11 && !car.retiredOnLap) expect(needsSecondCompound(car.usedCompounds)).toBe(false)
    }
  }
})

test('when the track dries out with laps to go, every rival is back on slicks', () => {
  const driedOut = races.filter(
    (history) =>
      history.slice(5, 30).some(({ weather }) => weather.track === 'wet') &&
      history.slice(30).every(({ weather }) => weather.track === 'dry' && (weather.front === null || weather.front > 3)),
  )
  expect(driedOut.length).toBeGreaterThan(0)
  for (const history of driedOut) {
    for (const car of history[40]?.cars ?? []) {
      if (car.id !== 11 && !car.retiredOnLap) expect(isRainTyre(car.compound)).toBe(false)
    }
  }
})

test('using a rain tyre lifts the 30 s penalty', () => {
  const before = replay(config(1), [], 49)
  const finish = (usedCompounds: RaceState['cars'][number]['usedCompounds']) => {
    const cars = before.cars.map((car) => (car.id === 11 ? { ...car, usedCompounds } : car))
    return step({ ...before, cars }, []).cars.find(({ id }) => id === 11)?.totalTime ?? NaN
  }
  expect(finish(['medium']) - finish(['medium', 'hard'])).toBeCloseTo(30, 6)
  expect(finish(['intermediate'])).toBe(finish(['medium', 'hard']))
  expect(finish(['wet'])).toBe(finish(['medium', 'hard']))
})
