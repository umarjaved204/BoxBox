import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { createRace, step } from '../src/engine/step'
import { stintTime } from '../src/engine/tyres'
import type { Compound, Decision, RaceConfig, RaceState } from '../src/engine/types'
import { deepFreeze } from './freeze'

const config: RaceConfig = { seed: 1, playerCar: 1, track, tyres, drivers }

/** Every state from the grid to the finish, with all inputs frozen. */
function runRace(config: RaceConfig, log: Decision[]): RaceState[] {
  let state = deepFreeze(createRace(deepFreeze(config)))
  const history = [state]
  while (state.lap < config.track.laps) {
    const out = state.cars.some((car) => car.id === config.playerCar && car.retiredOnLap)
    const calls = deepFreeze(out ? [] : log.filter((call) => call.lap === state.lap + 1))
    state = deepFreeze(step(state, calls))
    history.push(state)
  }
  return history
}

test('a full 50-lap race finishes with the player pitting', () => {
  const history = runRace(structuredClone(config), [{ lap: 25, type: 'pit', compound: 'hard' }])
  const finish = history.at(-1)
  expect(history).toHaveLength(51)
  expect(finish?.lap).toBe(50)
  expect(finish?.cars).toHaveLength(20)

  const player = finish?.cars.find((car) => car.id === config.playerCar)
  expect(player).toMatchObject({
    compound: 'hard',
    tyreAge: 25,
    usedCompounds: ['soft', 'hard'],
    pitLaps: [25],
  })
  // The total is every lap the player drove, with no penalty. The player starts at 0 s.
  const driven = history.map((state) => state.cars.find((car) => car.id === 1)?.lastLapTime ?? NaN)
  expect(player?.totalTime).toBeCloseTo(driven.reduce((sum, time) => sum + time, 0), 8)
})

const compound = fc.constantFrom<Compound>('soft', 'medium', 'hard')
const log = fc.uniqueArray(
  fc.record({ lap: fc.integer({ min: 1, max: track.laps - 1 }), type: fc.constant('pit' as const), compound }),
  { selector: (call) => call.lap, maxLength: 4 },
)
const seed = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 })

test('the same inputs give the same race and never change', async () => {
  await fc.assert(
    fc.property(seed, log, (seed, log) => {
      const inputs = structuredClone({ config: { ...config, seed }, log })
      const first = runRace(inputs.config, inputs.log)
      expect(inputs).toEqual({ config: { ...config, seed }, log })
      expect(runRace(structuredClone({ ...config, seed }), log)).toEqual(first)
    }),
    { numRuns: 30 },
  )
})

test('every lap keeps all the cars, sorted by total time with retired cars last', async () => {
  const ids = drivers.map((driver) => driver.id).sort((a, b) => a - b)
  await fc.assert(
    fc.property(seed, log, (seed, log) => {
      for (const { cars } of runRace(structuredClone({ ...config, seed }), log)) {
        const running = cars.filter((car) => !car.retiredOnLap)
        const times = running.map((car) => car.totalTime)
        expect(times).toEqual(times.toSorted((a, b) => a - b))
        expect(cars.slice(0, running.length)).toEqual(running)
        const retiredOn = cars.slice(running.length).map((car) => car.retiredOnLap ?? NaN)
        expect(retiredOn).toEqual(retiredOn.toSorted((a, b) => b - a))
        expect(cars.map((car) => car.id).sort((a, b) => a - b)).toEqual(ids)
      }
    }),
    { numRuns: 30 },
  )
})

test('cars are at least 0.4 s apart on the grid and before pit loss on every lap', async () => {
  await fc.assert(
    fc.property(seed, log, (seed, log) => {
      const history = runRace(structuredClone({ ...config, seed }), log)
      history.forEach(({ lap, cars }, index) => {
        const stopCost = history[index - 1]?.safetyCar ? track.safetyCarPitLoss : track.pitLoss
        const times = cars
          .filter((car) => !car.retiredOnLap)
          .map((car) => {
            const pitLoss = car.pitLaps.includes(lap) ? stopCost : 0
            const penalty = lap === track.laps && car.usedCompounds.length < 2 ? 30 : 0
            return car.totalTime - pitLoss - penalty
          })
          .sort((a, b) => a - b)
        const gaps = times.slice(1).map((time, index) => time - (times[index] ?? NaN))
        expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.4 - 1e-8)
      })
    }),
    { numRuns: 30 },
  )
})

test('in a 5-lap race every rival stops on lap 4 and on no other lap', () => {
  const short = { ...config, track: { ...track, laps: 5 } }
  const rivals = runRace(structuredClone(short), []).at(-1)?.cars.filter((car) => car.id !== 1) ?? []
  expect(rivals.map((car) => car.pitLaps)).toEqual(new Array(19).fill([4]))
})

// Other lengths, wear and pit loss too, because rivals rarely make a second stop on the first track.
const anyTrack = fc.record({
  laps: fc.integer({ min: 2, max: 78 }),
  wearFactor: fc.double({ min: 0.5, max: 3, noNaN: true }),
  pitLoss: fc.double({ min: 5, max: 30, noNaN: true }),
})

test('in the dry, every rival uses two compounds, and a stop after that pays back', async () => {
  await fc.assert(
    fc.property(seed, anyTrack, (seed, values) => {
      const history = runRace(structuredClone({ ...config, seed, track: { ...track, ...values, rainChance: 0 } }), [])
      const { laps, wearFactor, pitLoss } = values
      const time = (compound: Compound, age: number, laps: number) =>
        stintTime(tyres[compound], age, laps, wearFactor)

      history.forEach(({ lap, cars }, index) => {
        for (const car of cars) {
          if (car.id === config.playerCar || car.retiredOnLap) continue
          if (lap === laps) expect(car.usedCompounds.length).toBeGreaterThanOrEqual(2)
          const before = history[index - 1]?.cars.find(({ id }) => id === car.id)
          if (!before || !car.pitLaps.includes(lap) || before.usedCompounds.length < 2) continue
          const left = laps - lap
          const cost = history[index - 1]?.safetyCar ? track.safetyCarPitLoss : pitLoss
          expect(cost + time(car.compound, 0, left)).toBeLessThan(
            time(before.compound, before.tyreAge + 1, left),
          )
        }
      })
    }),
    { numRuns: 50 },
  )
})

test('a player call never changes what rivals do on the same lap', async () => {
  const rivalStops = (state: RaceState) =>
    new Map(state.cars.filter((car) => car.id !== 1).map((car) => [car.id, [car.compound, ...car.pitLaps]]))
  await fc.assert(
    fc.property(seed, compound, (seed, compound) => {
      for (const state of runRace(structuredClone({ ...config, seed }), []).slice(0, track.laps - 1)) {
        if (state.cars.some((car) => car.id === 1 && car.retiredOnLap)) break
        const call: Decision = { lap: state.lap + 1, type: 'pit', compound }
        expect(rivalStops(step(state, [call]))).toEqual(rivalStops(step(state, [])))
      }
    }),
    { numRuns: 20 },
  )
})
