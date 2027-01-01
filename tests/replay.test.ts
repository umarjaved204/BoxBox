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
