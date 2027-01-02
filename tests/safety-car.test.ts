import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { lapTime } from '../src/engine/laptime'
import { followSafetyCar, nextSafetyCar } from '../src/engine/safetycar'
import { createRace, step } from '../src/engine/step'
import type { CarState, Compound, Decision, RaceConfig, RaceState } from '../src/engine/types'
import { possibleCalls } from './possible-calls'

const config: RaceConfig = { seed: 1, playerCar: 11, track, tyres, drivers }

function runRace(config: RaceConfig, log: Decision[] = []): RaceState[] {
  let state = createRace(config)
  const history = [state]
  while (state.lap < config.track.laps) {
    state = step(state, log.filter((call) => call.lap === state.lap + 1))
    history.push(state)
  }
  return history
}

/** Every lap run behind the safety car. */
const safetyCarLaps = (history: RaceState[]) =>
  history.filter(({ safetyCar }) => safetyCar).map(({ lap }) => lap + 1).filter((lap) => lap <= track.laps)

/** Finish times for cars that start the lap at `times`, with a normal lap of `cleanTime`. */
function follow(times: number[], lapsRun: number, cleanTime = 92) {
  const cars = times.map((totalTime, id) => ({ car: { id, totalTime } as CarState, cleanTime }))
  return followSafetyCar(cars, track, { lapsRun }).map(({ car, lapTime }) => car.totalTime + lapTime)
}

test('gaps hold on the first lap and close up after it', () => {
  // The leader takes 90 + 40 s.
  expect(follow([0, 10, 10.2, 30], 0)).toEqual([130, 140, 140.4, 160.20000000000002])
  const [first, second, third, last] = follow([0, 10, 11, 31], 1)
  expect([first, second]).toEqual([130, 133])
  expect(third).toBeCloseTo(133.4, 10)
  expect(last).toBeCloseTo(139.4, 10)
})

test('a car 70 s back catches up at its own pace, not faster', () => {
  // Keeping 30% of 70 s would need a lap of 81 s.
  expect(follow([0, 70], 1)).toEqual([130, 162])
  // The car behind it is measured from where it really finished.
  expect(follow([0, 70, 80], 1)[2]).toBe(172)
  expect(follow([0, 70, 90], 1)[2]).toBe(182)
})

test('a trigger brings it out for the next lap, and does nothing while it is out', () => {
  expect(nextSafetyCar(null, false, 0)).toBeNull()
  expect(nextSafetyCar(null, true, 0)).toEqual({ lapsRun: 0 })
  expect(nextSafetyCar({ lapsRun: 0 }, true, 0)).toEqual({ lapsRun: 1 })
  expect(nextSafetyCar({ lapsRun: 2 }, true, 0)).toBeNull()
})

test('it stays for at least 3 laps, then leaves on a 50% chance', () => {
  expect(nextSafetyCar({ lapsRun: 1 }, false, 0)).toEqual({ lapsRun: 2 })
  expect(nextSafetyCar({ lapsRun: 2 }, false, 0.49)).toBeNull()
  expect(nextSafetyCar({ lapsRun: 2 }, false, 0.5)).toEqual({ lapsRun: 3 })
  expect(nextSafetyCar({ lapsRun: 9 }, false, 0.49)).toBeNull()
})

test('seed 1 has a safety car on laps 14 to 19', () => {
  expect(safetyCarLaps(runRace(config))).toEqual([14, 15, 16, 17, 18, 19])
})

test('a stop costs 12 s and tyres age by half on a safety car lap', () => {
  const before = runRace(config)[14]
  if (!before?.safetyCar) throw new Error('The safety car should be out')
  const player = (state: RaceState) => {
    const car = state.cars.find(({ id }) => id === 11)
    if (!car) throw new Error('No player')
    return car
  }
  const out = player(step(before, []))
  const box = player(step(before, [{ lap: 15, type: 'pit', compound: 'hard' }]))
  expect(out.tyreAge).toBe(player(before).tyreAge + 0.5)
  expect(box.lastLapTime).toBeCloseTo(out.lastLapTime + 12, 10)
  expect(box.tyreAge).toBe(0)
})

const seed = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 })
const pitCalls = fc.uniqueArray(
  fc.record({
    lap: fc.integer({ min: 1, max: track.laps - 1 }),
    type: fc.constant('pit' as const),
    compound: fc.constantFrom<Compound>('soft', 'medium', 'hard'),
  }),
  { selector: (call) => call.lap, maxLength: 4 },
)

const retirements = (history: RaceState[]) =>
  history.at(-1)?.cars.filter((car) => car.retiredOnLap).map(({ id, retiredOnLap }) => [id, retiredOnLap])

test('pit calls never change a retirement or a random safety car', async () => {
  await fc.assert(
    fc.property(seed, pitCalls, (seed, log) => {
      const race = { ...config, seed }
      const [plain, other] = [runRace(race), runRace(race, possibleCalls(race, log))]
      expect(new Map(retirements(other) as [number, number][])).toEqual(
        new Map(retirements(plain) as [number, number][]),
      )
      expect(other.map(({ safetyCar }) => safetyCar)).toEqual(plain.map(({ safetyCar }) => safetyCar))
    }),
    { numRuns: 40 },
  )
})

test('behind the safety car only a stop loses places, and no car beats its own pace', async () => {
  await fc.assert(
    fc.property(seed, (seed) => {
      const history = runRace({ ...config, seed })
      for (const lap of safetyCarLaps(history)) {
        const [before, after] = [history[lap - 1], history[lap]]
        if (!before || !after) throw new Error(`No lap ${lap}`)
        const stayedOut = after.cars.filter((car) => !car.retiredOnLap && !car.pitLaps.includes(lap))
        const ids = new Set(stayedOut.map(({ id }) => id))
        // On the final lap, a 30 s penalty can also change the order.
        if (lap < track.laps) expect(stayedOut.map(({ id }) => id)).toEqual(before.cars.map(({ id }) => id).filter((id) => ids.has(id)))
        for (const car of stayedOut) {
          const driver = drivers.find(({ id }) => id === car.id)
          const start = before.cars.find(({ id }) => id === car.id)
          if (!driver || !start) throw new Error(`No car ${car.id}`)
          const pace = lapTime({ ...config, seed }, driver, start, lap, before.weather.track)
          expect(car.lastLapTime).toBeGreaterThanOrEqual(pace)
        }
      }
    }),
    { numRuns: 60 },
  )
})

const call = (lap: number): Decision => ({ lap, type: 'safetyCar' })

test('a manual safety car comes out on the next lap', () => {
  const quiet = { ...config, seed: 9 }
  expect(safetyCarLaps(runRace(quiet))).toEqual([])
  expect(safetyCarLaps(runRace(quiet, [call(20)])).slice(0, 3)).toEqual([21, 22, 23])
})

test('a manual safety car never changes a retirement, on green laps or behind a safety car', async () => {
  await fc.assert(
    fc.property(seed, fc.integer({ min: 1, max: track.laps - 1 }), pitCalls, (seed, lap, log) => {
      const race = { ...config, seed }
      const other = runRace(race, [...possibleCalls(race, log), call(lap)])
      expect(new Map(retirements(other) as [number, number][])).toEqual(
        new Map(retirements(runRace(race)) as [number, number][]),
      )
    }),
    { numRuns: 60 },
  )
})

test('a manual safety car changes nothing before it comes out', () => {
  const [plain, other] = [runRace(config), runRace(config, [call(8)])]
  expect(other.slice(0, 8)).toEqual(plain.slice(0, 8))
  expect(other[8]?.cars).toEqual(plain[8]?.cars)
})

test('a random trigger while a manual safety car is out does nothing', () => {
  // The trigger on lap 13 normally brings it out on lap 14, and it stays until lap 19.
  const laps = safetyCarLaps(runRace(config, [call(11)]))
  expect(laps[0]).toBe(12)
  const restart = laps.findIndex((lap, index) => index > 0 && lap !== (laps[index - 1] ?? 0) + 1)
  expect(restart).toBe(-1)
  // A call while it is out does nothing either.
  expect(safetyCarLaps(runRace(config, [call(15)]))).toEqual([14, 15, 16, 17, 18, 19])
})

test('on seed 92, a stop on the first safety car lap beats one two laps earlier', () => {
  const finish = (lap: number) => {
    const history = runRace({ ...config, seed: 92 }, [{ lap, type: 'pit', compound: 'hard' }])
    expect(safetyCarLaps(history)).toEqual([18, 19, 20])
    return (history.at(-1)?.cars.findIndex(({ id }) => id === 11) ?? NaN) + 1
  }
  expect([finish(16), finish(18)]).toEqual([11, 7])
})
