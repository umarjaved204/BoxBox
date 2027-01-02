import { lapTime } from './laptime'
import { rivalStop } from './rivals'
import { random, WHOLE_LAP, type Purpose } from './rng'
import { followSafetyCar, nextSafetyCar, pitLoss, SAFETY_CAR_WEAR } from './safetycar'
import { applyTraffic, MIN_GAP } from './traffic'
import { needsSecondCompound } from './tyres'
import type { CarId, CarState, Compound, Decision, RaceConfig, RaceState } from './types'
import { nextWeather } from './weather'

/** Seconds added at the finish to a car that used only one compound. */
export const COMPOUND_PENALTY = 30
/** Chance that a car retires, per lap. */
const RETIRE_CHANCE = 0.0008
/** Chance that a retirement brings out the safety car. */
const RETIRE_SAFETY_CAR_CHANCE = 0.5
/** Chance of any other incident that brings out the safety car, per lap. */
const INCIDENT_CHANCE = 0.005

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
    safetyCar: null,
    weather: { track: 'dry', raining: false, front: null },
  }
}

/** Decisions as words, for error messages. */
const LABELS = { pit: 'pit call', safetyCar: 'safety car call' }

/** Throws if a log holds a decision that could never be allowed in this race, or two of a type on one lap. */
export function checkDecisions(config: RaceConfig, log: Decision[]): void {
  const { track, tyres, drivers, playerCar } = config
  const seen = new Set<string>()
  for (const decision of log) {
    const { type, lap } = decision
    // An exact match, because a log from the browser can hold any string, such as 'toString'.
    if (!Object.keys(LABELS).includes(type)) throw new Error(`Unknown decision type: ${type}`)
    const label = LABELS[type]
    if (!Number.isInteger(lap) || lap < 1 || lap > track.laps) {
      throw new Error(`A ${label} is for lap ${lap}, which is not in this race`)
    }
    if (lap === track.laps) throw new Error(`A ${label} is not allowed on the final lap`)
    if (seen.has(`${type} ${lap}`)) throw new Error(`Only one ${label} is allowed on lap ${lap}`)
    seen.add(`${type} ${lap}`)

    if (decision.type !== 'pit') continue
    // A list such as ['soft'] would pass a property lookup.
    if (!Object.keys(tyres).includes(decision.compound)) throw new Error(`Unknown compound: ${decision.compound}`)
    if (!drivers.some((driver) => driver.id === playerCar)) {
      throw new Error(`Car ${playerCar} is not in the race`)
    }
  }
}

/** The compound the player pits for this lap, if any. Throws if a decision is not allowed. */
function pitCall({ config, cars }: RaceState, decisions: Decision[], lap: number): Compound | undefined {
  checkDecisions(config, decisions)
  const late = decisions.find((decision) => decision.lap !== lap)
  if (late) throw new Error(`A ${LABELS[late.type]} is for lap ${late.lap}, but this is lap ${lap}`)
  const call = decisions.find((decision) => decision.type === 'pit')
  if (call && cars.some((car) => car.id === config.playerCar && car.retiredOnLap)) {
    throw new Error(`Car ${config.playerCar} has retired`)
  }
  return call?.compound
}

/** Runs one lap and returns the new state. `decisions` are the player's calls for that lap. */
export function step(state: RaceState, decisions: Decision[]): RaceState {
  const { config, safetyCar } = state
  const lap = state.lap + 1
  if (lap > config.track.laps) throw new Error('The race has finished')
  const playerStop = pitCall(state, decisions, lap)
  const stops = new Map<CarId, Compound | undefined>()

  const draw = (car: CarId, purpose: Purpose) => random(config.seed, lap, car, purpose)
  const retires = (car: CarState) => draw(car.id, 'retire') < RETIRE_CHANCE
  const started = state.cars.filter((car) => !car.retiredOnLap)
  const retiring = started.filter(retires)
  const retired = [
    ...retiring.map((car) => ({ ...car, retiredOnLap: lap })),
    ...state.cars.filter((car) => car.retiredOnLap),
  ]

  const clean = started.filter((car) => !retires(car)).map((car) => {
    const driver = config.drivers.find((driver) => driver.id === car.id)
    if (!driver) throw new Error(`Car ${car.id} has no driver`)
    stops.set(car.id, car.id === config.playerCar ? playerStop : rivalStop(state, car, driver))
    return { car, cleanTime: lapTime(config, driver, car, lap, state.weather.track) }
  })
  const runners = safetyCar
    ? followSafetyCar(clean, config.track, safetyCar)
    : applyTraffic(clean, (car) => draw(car, 'overtake'))

  const cars = runners.map(({ car, lapTime: time }) => {
    const newCompound = stops.get(car.id)
    if (newCompound) {
      const lastLapTime = time + pitLoss(state)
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
    const tyreAge = car.tyreAge + (safetyCar ? SAFETY_CAR_WEAR : 1)
    return { ...car, totalTime: car.totalTime + time, lastLapTime: time, tyreAge }
  })

  if (lap === config.track.laps) {
    for (const car of cars) {
      if (needsSecondCompound(car.usedCompounds)) car.totalTime += COMPOUND_PENALTY
    }
  }

  // The sort is stable, so a tie goes to the car that was ahead after traffic.
  cars.sort((a, b) => a.totalTime - b.totalTime)

  const triggered =
    decisions.some(({ type }) => type === 'safetyCar') ||
    draw(WHOLE_LAP, 'incident') < INCIDENT_CHANCE ||
    retiring.some((car) => draw(car.id, 'retireSafetyCar') < RETIRE_SAFETY_CAR_CHANCE)
  return {
    config,
    lap,
    cars: [...cars, ...retired],
    safetyCar: nextSafetyCar(safetyCar, triggered, draw(WHOLE_LAP, 'safetyCarEnd')),
    weather: nextWeather(state.weather, config.track.rainChance, (purpose) => draw(WHOLE_LAP, purpose)),
  }
}
