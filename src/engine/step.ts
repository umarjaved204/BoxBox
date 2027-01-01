import { lapTime } from './laptime'
import { rivalStop } from './rivals'
import { random } from './rng'
import { applyTraffic, MIN_GAP } from './traffic'
import type { CarId, CarState, Compound, Decision, RaceConfig, RaceState } from './types'

/** Seconds added at the finish to a car that used only one compound. */
export const COMPOUND_PENALTY = 30
/** Chance that a car retires, per lap. */
const RETIRE_CHANCE = 0.0008

/** Builds the grid. Throws if the race settings are invalid. */
export function createRace(config: RaceConfig): RaceState {
  const { seed, track, drivers } = config
  // In a 1-lap race nobody could stop, so every car would take the compound penalty.
  if (!Number.isInteger(track.laps) || track.laps < 2) {
    throw new Error(`A race needs a whole number of laps, at least 2, not ${track.laps}`)
  }
  // The hash uses 32 bits, so any other seed would repeat the race of a valid one.
  if (seed !== (seed | 0)) throw new Error(`Seed ${seed} is not a 32-bit integer`)
  if (new Set(drivers.map((driver) => driver.id)).size < drivers.length) {
    throw new Error('Two drivers have the same id')
  }

  return {
    config,
    lap: 0,
    cars: drivers.map((driver, index) => ({
      id: driver.id,
      totalTime: index * MIN_GAP,
      lastLapTime: 0,
      compound: driver.startCompound,
      tyreAge: 0,
      usedCompounds: [driver.startCompound],
      pitLaps: [],
    })),
  }
}

/** Throws if a pit call could never be allowed in this race. */
export function checkPitCall(config: RaceConfig, call: Decision): void {
  const { track, tyres, drivers, playerCar } = config
  const type: string = call.type // A log from the browser can hold any string.
  if (type !== 'pit') throw new Error(`Unknown decision type: ${type}`)
  if (!Number.isInteger(call.lap) || call.lap < 1 || call.lap > track.laps) {
    throw new Error(`Pit call is for lap ${call.lap}, which is not in this race`)
  }
  if (call.lap === track.laps) throw new Error('Cannot pit on the final lap')
  // An exact match, because a list such as ['soft'] would pass a property lookup.
  if (!Object.keys(tyres).includes(call.compound)) throw new Error(`Unknown compound: ${call.compound}`)
  if (!drivers.some((driver) => driver.id === playerCar)) {
    throw new Error(`Car ${playerCar} is not in the race`)
  }
}

/** The compound the player pits for this lap, if any. Throws if the call is not allowed. */
function pitCall({ config, cars }: RaceState, decisions: Decision[], lap: number): Compound | undefined {
  const [call, extra] = decisions
  if (!call) return undefined
  if (extra) throw new Error(`Only one pit call is allowed on lap ${lap}`)
  if (call.lap !== lap) throw new Error(`Pit call is for lap ${call.lap}, but this is lap ${lap}`)
  checkPitCall(config, call)
  if (cars.some((car) => car.id === config.playerCar && car.retiredOnLap)) {
    throw new Error(`Car ${config.playerCar} has retired`)
  }
  return call.compound
}

/** Runs one lap and returns the new state. `decisions` are the player's calls for that lap. */
export function step(state: RaceState, decisions: Decision[]): RaceState {
  const { config } = state
  const lap = state.lap + 1
  if (lap > config.track.laps) throw new Error('The race has finished')
  const playerStop = pitCall(state, decisions, lap)
  const stops = new Map<CarId, Compound | undefined>()

  const retires = (car: CarState) => random(config.seed, lap, car.id, 'retire') < RETIRE_CHANCE
  const started = state.cars.filter((car) => !car.retiredOnLap)
  const retired = [
    ...started.filter(retires).map((car) => ({ ...car, retiredOnLap: lap })),
    ...state.cars.filter((car) => car.retiredOnLap),
  ]

  const clean = started.filter((car) => !retires(car)).map((car) => {
    const driver = config.drivers.find((driver) => driver.id === car.id)
    if (!driver) throw new Error(`Car ${car.id} has no driver`)
    stops.set(car.id, car.id === config.playerCar ? playerStop : rivalStop(state, car, driver))
    return { car, cleanTime: lapTime(config, driver, car, lap) }
  })
  const runners = applyTraffic(clean, (car) => random(config.seed, lap, car, 'overtake'))

  const cars = runners.map(({ car, lapTime: time }) => {
    const newCompound = stops.get(car.id)
    if (newCompound) {
      const lastLapTime = time + config.track.pitLoss
      return {
        ...car,
        totalTime: car.totalTime + lastLapTime,
        lastLapTime,
        compound: newCompound,
        tyreAge: 0,
        usedCompounds: [...new Set([...car.usedCompounds, newCompound])],
        pitLaps: [...car.pitLaps, lap],
      }
    }
    return { ...car, totalTime: car.totalTime + time, lastLapTime: time, tyreAge: car.tyreAge + 1 }
  })

  if (lap === config.track.laps) {
    for (const car of cars) {
      if (car.usedCompounds.length < 2) car.totalTime += COMPOUND_PENALTY
    }
  }

  // The sort is stable, so a tie goes to the car that was ahead after traffic.
  cars.sort((a, b) => a.totalTime - b.totalTime)
  return { config, lap, cars: [...cars, ...retired] }
}
