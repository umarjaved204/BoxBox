import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import { createRace } from '../src/engine/step'
import type { Decision, RaceConfig } from '../src/engine/types'
import { deepFreeze } from './freeze'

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
