import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import { createRace, step } from '../src/engine/step'
import type { Compound, Decision, RaceConfig } from '../src/engine/types'
import { deepFreeze } from './freeze'
import { possibleCalls } from './possible-calls'

// Frozen, so any write to the config or a log throws.
const config: RaceConfig = deepFreeze(
  structuredClone({ seed: 1, playerCar: 1, track, tyres, drivers }),
)
const log: Decision[] = deepFreeze([
  { lap: 12, type: 'pit', compound: 'medium' },
  { lap: 25, type: 'pit', compound: 'hard' },
  { lap: 40, type: 'pit', compound: 'soft' },
])

test('replaying to lap 0 gives the grid', () => {
  expect(replay(config, log, 0)).toEqual(createRace(config))
})

test('a replay to the finish uses every call', () => {
  const finish = replay(config, log, 50)
  expect(finish.lap).toBe(50)
  expect(finish.cars.find((car) => car.id === 1)?.pitLaps).toEqual([12, 25, 40])
})

test('a full log replayed to lap N equals a log cut at N', () => {
  for (const lap of [0, 11, 12, 24, 25, 39, 40, 50]) {
    const cut = deepFreeze(log.filter((call) => call.lap <= lap))
    expect(replay(config, log, lap)).toEqual(replay(config, cut, lap))
  }
})

test('the order of the log does not matter', () => {
  const [a, b, c] = log
  if (!a || !b || !c) throw new Error('The log needs three calls')
  const sorted = replay(config, log, 50)
  for (const shuffled of [[c, b, a], [b, a, c], [c, a, b]]) {
    expect(replay(config, deepFreeze(shuffled), 50)).toEqual(sorted)
  }
})

// Every bad log below is replayed to lap 10, before the bad call, to show the whole log is checked.
test.each([999, 51, 0, -1, 12.5, NaN])('a call for lap %f is rejected', (lap) => {
  const bad = deepFreeze([{ lap, type: 'pit', compound: 'hard' } as const])
  expect(() => replay(config, bad, 10)).toThrow('not in this race')
})

test('a call on the final lap is rejected, and the lap before is allowed', () => {
  const call = (lap: number): Decision[] => deepFreeze([{ lap, type: 'pit', compound: 'hard' }])
  expect(() => replay(config, call(50), 10)).toThrow('final lap')
  expect(replay(config, call(49), 10).lap).toBe(10)
})

test('two calls on one lap are rejected', () => {
  const bad: Decision[] = deepFreeze([...log, { lap: 25, type: 'pit', compound: 'soft' }])
  expect(() => replay(config, bad, 10)).toThrow('Only one pit call is allowed on lap 25')
})

test('an unknown compound is rejected', () => {
  const compound = 'ultra' as 'soft' // A log from the browser can hold any string.
  const bad = deepFreeze([{ lap: 25, type: 'pit', compound } as const])
  expect(() => replay(config, bad, 10)).toThrow('Unknown compound')
})

test('a call is rejected when the player is not in the race', () => {
  expect(() => replay(deepFreeze({ ...config, playerCar: 99 }), log, 10)).toThrow('Car 99')
})

test.each([-1, 1.5, NaN, 51])('replaying to lap %f is rejected', (toLap) => {
  expect(() => replay(config, log, toLap)).toThrow('Cannot replay')
})

const seeds = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 })
const calls = fc.uniqueArray(
  fc.record({
    lap: fc.integer({ min: 1, max: 49 }),
    type: fc.constant('pit' as const),
    compound: fc.constantFrom<Compound>('soft', 'medium', 'hard'),
  }),
  { selector: (call) => call.lap, maxLength: 5 },
)

test('the same input gives the same race, in any log order', async () => {
  const shuffledPair = calls.chain((log) =>
    fc.tuple(fc.constant(log), fc.shuffledSubarray(log, { minLength: log.length })),
  )
  await fc.assert(
    fc.property(seeds, shuffledPair, (seed, pair) => {
      const race = deepFreeze({ ...config, seed })
      const [log, shuffled] = [possibleCalls(race, pair[0]), possibleCalls(race, pair[1])]
      const finish = replay(race, deepFreeze(log), 50)
      expect(replay(structuredClone(race), structuredClone(log), 50)).toEqual(finish)
      expect(replay(race, deepFreeze(shuffled), 50)).toEqual(finish)
    }),
    { numRuns: 30 },
  )
})

test('replaying to lap N and stepping once equals replaying to N+1', async () => {
  await fc.assert(
    fc.property(seeds, calls, fc.integer({ min: 0, max: 49 }), (seed, anyLog, lap) => {
      const race = deepFreeze({ ...config, seed })
      const log = deepFreeze(possibleCalls(race, anyLog))
      const state = deepFreeze(replay(race, log, lap))
      const next = log.filter((call) => call.lap === lap + 1)
      expect(step(state, next)).toEqual(replay(race, log, lap + 1))
    }),
    { numRuns: 50 },
  )
})

test.each([
  [5, 3],
  [78, 40],
])('a full %i-lap race finishes with 20 cars on two compounds', (laps, stop) => {
  const race = deepFreeze({ ...config, track: { ...track, laps } })
  const { lap, cars } = replay(race, deepFreeze([{ lap: stop, type: 'pit', compound: 'hard' }]), laps)
  expect(lap).toBe(laps)
  expect(cars).toHaveLength(20)
  for (const car of cars) expect(car.usedCompounds.length).toBeGreaterThanOrEqual(2)
  if (laps === 5) {
    const rivals = cars.filter((car) => car.id !== 1)
    expect(rivals.map((car) => car.pitLaps)).toEqual(new Array(19).fill([4]))
  }
})

test('a compound sent as a list cannot pass as a second compound', () => {
  // This used to count as a new compound after a soft start, and avoided the 30 s penalty.
  const cheat = deepFreeze([{ lap: 25, type: 'pit', compound: ['soft'] as unknown as 'soft' } as const])
  expect(() => replay(config, cheat, 50)).toThrow('Unknown compound')
})

test.each(['redFlag', 'toString', ''])('a decision of the unknown type "%s" is rejected', (type) => {
  const bad = deepFreeze([{ lap: 25, type: type as 'pit', compound: 'hard' } as const])
  expect(() => replay(config, bad, 10)).toThrow(`Unknown decision type: ${type}`)
})

test('a safety car call can share a lap with a pit call, but not with another one', () => {
  const call = { lap: 25, type: 'safetyCar' } as const
  expect(replay(config, deepFreeze([...log, call]), 25).safetyCar).toEqual({ lapsRun: 0 })
  expect(() => replay(config, deepFreeze([call, call]), 10)).toThrow('Only one safety car call is allowed on lap 25')
  expect(() => replay(config, deepFreeze([{ ...call, lap: 50 }]), 10)).toThrow('final lap')
})
