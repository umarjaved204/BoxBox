import * as fc from 'fast-check'
import { expect, test, vi } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { predictionSeed, predictRun } from '../src/engine/predict'
import { replay } from '../src/engine/replay'
import * as rng from '../src/engine/rng'
import { rivalStop } from '../src/engine/rivals'
import { step } from '../src/engine/step'
import type { Compound, Decision, RaceConfig, RaceState } from '../src/engine/types'
import type { FromPredictionWorker } from '../src/worker/messages'
import { predict } from '../src/worker/prediction'
import { deepFreeze } from './freeze'

const config: RaceConfig = deepFreeze(structuredClone({ seed: 297, playerCar: 11, track, tyres, drivers }))
const pit = (lap: number, compound: Compound = 'hard'): Decision => ({ lap, type: 'pit', compound })

function run(state: RaceState, decisions: Decision[], runs: number) {
  const messages: FromPredictionWorker[] = []
  predict({ state, decisions, runs }, (message) => messages.push(message))
  return messages
}

function counts(state: RaceState, decisions: Decision[], runs: number) {
  const last = run(state, decisions, runs).at(-1)
  if (last?.type !== 'result') throw new Error('There is no result')
  return last.positionCounts
}

test('a run repeats exactly, never changes the state and keeps the past', () => {
  fc.assert(
    fc.property(fc.integer(), fc.nat({ max: 49 }), fc.nat({ max: 5000 }), (seed, lap, number) => {
      const state = deepFreeze(replay({ ...config, seed }, [], lap))
      const cars = predictRun(state, [], number)
      expect(predictRun(state, [], number)).toEqual(cars)
      expect(cars).toHaveLength(20)
      for (const before of state.cars) {
        const after = cars.find(({ id }) => id === before.id)
        if (before.retiredOnLap) expect(after).toEqual(before)
        else expect(after?.pitLaps.slice(0, before.pitLaps.length)).toEqual(before.pitLaps)
      }
    }),
    { numRuns: 60 },
  )
})

test('runs get different seeds, which are never the seed of the race', () => {
  const seeds = Array.from({ length: 1000 }, (_, number) => predictionSeed(297, 15, number + 1))
  expect(new Set(seeds).size).toBe(1000)
  expect(seeds.every((seed) => seed === (seed | 0) && seed !== 297)).toBe(true)
  expect(predictionSeed(297, 16, 1)).not.toBe(seeds[0])

  // Forces the hash to give the seed of the race.
  const draw = vi.spyOn(rng, 'random').mockReturnValue(297 / 4294967296)
  expect(predictionSeed(297, 15, 1)).toBe(296)
  draw.mockRestore()
})

test('the call applies on the next lap, and then the player pits like a rival', () => {
  const start = replay(config, [], 15)
  for (let number = 1; number <= 20; number++) {
    for (const call of [[], [pit(16)]]) {
      let state = { ...start, config: { ...config, seed: predictionSeed(297, 15, number) } }
      state = step(state, call)
      while (state.lap < track.laps) {
        // The same race, with the rival's choice made for the player as a normal call.
        const car = state.cars.find(({ id }) => id === 11)
        const driver = drivers.find(({ id }) => id === 11)
        const compound = car && driver && !car.retiredOnLap && rivalStop(state, car, driver)
        state = step(state, compound ? [pit(state.lap + 1, compound)] : [])
      }
      expect(predictRun(start, call, number)).toEqual(state.cars)
    }
  }
})

test.each([
  ['the grid', 297, 0, [pit(1)]],
  ['the last lap', 297, 49, []],
  ['a race behind the safety car', 253, 18, [pit(19)]],
  ['a manual safety car call', 297, 15, [pit(16), { lap: 16, type: 'safetyCar' }]],
] as [string, number, number, Decision[]][])('every run is counted once for each car from %s', (_, seed, lap, calls) => {
  const result = counts(replay({ ...config, seed }, [], lap), calls, 30)
  expect(Object.keys(result)).toHaveLength(20)
  for (const car of Object.values(result)) {
    expect(car).toHaveLength(21)
    expect(car.reduce((sum, count) => sum + count, 0)).toBe(30)
  }
  // Each position is taken once per run, unless cars retired.
  const first = Object.values(result).reduce((sum, car) => sum + (car[0] ?? 0), 0)
  expect(first).toBe(30)
})

test('it works in the rain', () => {
  let state = replay(config, [], 15)
  state = { ...state, weather: { track: 'damp', raining: true, front: null } }
  const inters = counts(state, [pit(16, 'intermediate')], 30)
  expect(inters[11]?.reduce((sum, count) => sum + count, 0)).toBe(30)
})

test('a car that is already out retires in every run', () => {
  // Car 17 retires on lap 16 of this race.
  const result = counts(replay({ ...config, seed: 349 }, [], 16), [], 20)
  expect(result[17]?.at(-1)).toBe(20)
})

test('progress comes every 50 runs, and then the result', () => {
  const messages = run(replay(config, [], 45), [], 120)
  expect(messages.map((message) => (message.type === 'progress' ? message.done : message.type))).toEqual([50, 100, 'result'])
})

test('a call that is not allowed gives an error and no result', () => {
  expect(run(replay(config, [], 15), [pit(20)], 10)).toEqual([
    { type: 'error', message: 'A pit call is for lap 20, but this is lap 16' },
  ])
})
