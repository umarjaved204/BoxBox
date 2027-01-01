import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import { step } from '../src/engine/step'
import type { CarId, Decision, RaceConfig } from '../src/engine/types'

// In this race, car 17 retires on lap 16 and the player on lap 30.
const config: RaceConfig = { seed: 349, playerCar: 11, track, tyres, drivers }
const pit = (lap: number): Decision => ({ lap, type: 'pit', compound: 'hard' })

function car(id: CarId, lap: number, log: Decision[] = []) {
  const found = replay(config, log, lap).cars.find((car) => car.id === id)
  if (!found) throw new Error(`No car ${id}`)
  return found
}

test('a retired car keeps its state from the last lap it completed', () => {
  expect(car(17, 15).retiredOnLap).toBeUndefined()
  const out = { ...car(17, 15), retiredOnLap: 16 }
  for (const lap of [16, 17, 50]) expect(car(17, lap)).toEqual(out)
})

test('retired cars are last, and the latest to retire is ahead', () => {
  const last = (lap: number) => replay(config, [], lap).cars.map(({ id }) => id).slice(-2)
  expect(last(16)[1]).toBe(17)
  expect(last(30)).toEqual([11, 17])
  expect(last(50)).toEqual([11, 17])
})

test('a retired car gets no penalty for using one compound', () => {
  expect(car(11, 50).usedCompounds).toHaveLength(1)
  expect(car(11, 50).totalTime).toBe(car(11, 29).totalTime)
})

test('a pit call on the lap the player retires is void, and later calls are rejected', () => {
  expect(car(11, 50, [pit(30)])).toEqual(car(11, 50))
  expect(() => replay(config, [pit(31)], 31)).toThrow('Car 11 has retired')
  expect(step(replay(config, [], 30), []).lap).toBe(31)
})
