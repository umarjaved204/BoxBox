import { pitLoss } from './safetycar'
import { stintTime, tyreWear } from './tyres'
import type { CarState, Compound, Driver, RaceConfig, RaceState } from './types'

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard']
/** In the last laps of a race, only a forced stop is allowed. */
const NO_STOP_LAPS = 5
/** A rival covers a stop by a car up to this many seconds behind it. */
const COVER_WINDOW = 2.5
/** Tyre age in laps from which a rival covers a stop. */
const COVER_MIN_AGE = 14
/** Tyre age in laps from which a rival takes a cheap stop under the safety car. */
const SAFETY_CAR_MIN_AGE = 10

/** The compound with the lowest predicted time over `laps`. Ties go to the softer one. */
export function bestCompound(
  { track, tyres }: RaceConfig,
  usedCompounds: Compound[],
  laps: number,
): Compound {
  const time = (compound: Compound) => stintTime(tyres[compound], 0, laps, track.wearFactor)
  // A car that has used only one compound must change to another.
  return COMPOUNDS.filter((compound) => usedCompounds.length > 1 || !usedCompounds.includes(compound)).reduce(
    (best, compound) => (time(compound) < time(best) ? compound : best),
  )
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
  const { track, tyres } = state.config
  const lapsLeft = track.laps - state.lap - 1 // After the lap about to be driven.
  const mustStop = car.usedCompounds.length < 2

  if (mustStop && lapsLeft === 1) return bestCompound(state.config, car.usedCompounds, lapsLeft)
  if (lapsLeft < NO_STOP_LAPS) return undefined

  const worn = tyreWear(tyres[car.compound], car.tyreAge, track.wearFactor) >= driver.wearLimit
  const cheapStop = state.safetyCar !== null && car.tyreAge >= SAFETY_CAR_MIN_AGE
  if (!worn && !cheapStop && !underThreat(state, car)) return undefined

  const compound = bestCompound(state.config, car.usedCompounds, lapsLeft)
  if (mustStop) return compound
  // Any further stop is optional, so it has to pay back.
  const stop = pitLoss(state) + stintTime(tyres[compound], 0, lapsLeft, track.wearFactor)
  const stay = stintTime(tyres[car.compound], car.tyreAge + 1, lapsLeft, track.wearFactor)
  return stop < stay ? compound : undefined
}
