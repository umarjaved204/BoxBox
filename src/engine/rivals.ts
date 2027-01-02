import { pitLoss } from './safetycar'
import { isRainTyre, needsSecondCompound, stintTime, tyreWear } from './tyres'
import type { CarState, Compound, Driver, RaceConfig, RaceState, TrackCondition } from './types'

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard', 'intermediate', 'wet']
/** In the last laps of a race, only a forced stop is allowed. */
const NO_STOP_LAPS = 5
/** A rival covers a stop by a car up to this many seconds behind it. */
const COVER_WINDOW = 2.5
/** Tyre age in laps from which a rival covers a stop. */
const COVER_MIN_AGE = 14
/** Tyre age in laps from which a rival takes a cheap stop under the safety car. */
const SAFETY_CAR_MIN_AGE = 10
/** On a damp or wet track, a rival looks this many laps ahead. */
const RAIN_HORIZON = 6
/** Laps a rival expects a damp track to stay damp once the rain has stopped. */
const DRYING_LAPS = 4
/** With rain this many laps away or less, a rival on slicks puts off any stop it is not forced to make. */
const WAIT_FOR_RAIN = 3
/** A rival with a wear limit up to this fits intermediates one lap before the rain is expected. */
const BOLD_WEAR_LIMIT = 1.1

/** The compound with the lowest cost. Ties go to the softer one. */
const cheapest = (compounds: Compound[], cost: (compound: Compound) => number) =>
  compounds.reduce((best, compound) => (cost(compound) < cost(best) ? compound : best))

/** The compound with the lowest predicted time over `laps`. Ties go to the softer one. */
export function bestCompound(
  { track, tyres }: RaceConfig,
  usedCompounds: Compound[],
  laps: number,
  condition: TrackCondition = 'dry',
): Compound {
  // A car that has used only one compound must change to another.
  const allowed = COMPOUNDS.filter((compound) => !needsSecondCompound(usedCompounds) || !usedCompounds.includes(compound))
  return cheapest(allowed, (compound) => stintTime(tyres[compound], 0, laps, track.wearFactor, condition))
}

/**
 * The compound for a stop on a damp or wet track, or for a rain tyre on a dry one, if a stop pays.
 * Expects the track to stay as it is, except that a damp track dries once the rain has stopped.
 */
function weatherStop(state: RaceState, car: CarState, driver: Driver, lapsLeft: number): Compound | undefined {
  const { config, weather } = state
  const { track, tyres } = config
  const laps = weather.track === 'dry' ? lapsLeft : Math.min(lapsLeft, RAIN_HORIZON)
  const drying = weather.track === 'damp' && !weather.raining
  const now = drying ? Math.min(laps, DRYING_LAPS) : laps
  const cost = (compound: Compound, age: number) =>
    stintTime(tyres[compound], age, now, track.wearFactor, weather.track) +
    stintTime(tyres[compound], age + now, laps - now, track.wearFactor)

  const best = cheapest(COMPOUNDS, (compound) => cost(compound, 0))
  const gain = cost(car.compound, car.tyreAge + 1) - cost(best, 0)
  // Wear limits run from 1 to 1.4, so this spreads the stops out.
  const margin = 0.9 + 2.5 * (driver.wearLimit - 1)
  return gain > pitLoss(state) * margin ? best : undefined
}

/**
 * Whether a car that was behind this one stopped on the previous lap and could now undercut it.
 * A gap of the pit loss or less means the car was already ahead.
 * Always uses the normal pit loss: after a cheap stop under the safety car, a rival on tyres this old
 * has already had the same chance.
 */
function underThreat({ config, lap, cars }: RaceState, car: CarState): boolean {
  if (car.tyreAge < COVER_MIN_AGE) return false
  return cars.some((other) => {
    const gapBeforeStop = other.totalTime - car.totalTime - config.track.pitLoss
    return other.pitLaps.at(-1) === lap && gapBeforeStop > 0 && gapBeforeStop <= COVER_WINDOW
  })
}

/**
 * The compound a rival stops for at the end of the next lap, if it stops.
 * Uses only the state at the start of that lap, so it cannot react to the player's call.
 */
export function rivalStop(state: RaceState, car: CarState, driver: Driver): Compound | undefined {
  const { config, weather } = state
  const { track, tyres } = config
  const lapsLeft = track.laps - state.lap - 1 // After the lap about to be driven.
  const mustStop = needsSecondCompound(car.usedCompounds)

  if (mustStop && lapsLeft === 1) return bestCompound(config, car.usedCompounds, lapsLeft, weather.track)
  // shortcut: a rival on rain tyres goes back to slicks even with rain close, revisit in 4.4b (decision 47)
  if (weather.track !== 'dry' || isRainTyre(car.compound)) return weatherStop(state, car, driver, lapsLeft)
  if (lapsLeft < NO_STOP_LAPS) return undefined
  if (weather.front !== null && weather.front <= WAIT_FOR_RAIN) {
    return weather.front === 1 && driver.wearLimit <= BOLD_WEAR_LIMIT ? 'intermediate' : undefined
  }

  const worn = tyreWear(tyres[car.compound], car.tyreAge, track.wearFactor) >= driver.wearLimit
  const cheapStop = state.safetyCar !== null && car.tyreAge >= SAFETY_CAR_MIN_AGE
  if (!worn && !cheapStop && !underThreat(state, car)) return undefined

  const compound = bestCompound(config, car.usedCompounds, lapsLeft)
  if (mustStop) return compound
  // Any further stop is optional, so it has to pay back.
  const stop = pitLoss(state) + stintTime(tyres[compound], 0, lapsLeft, track.wearFactor)
  const stay = stintTime(tyres[car.compound], car.tyreAge + 1, lapsLeft, track.wearFactor)
  return stop < stay ? compound : undefined
}
