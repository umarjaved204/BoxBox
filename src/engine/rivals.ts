import { stintTime, tyreWear } from './tyres'
import type { CarState, Compound, Driver, RaceConfig, RaceState } from './types'

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard']
/** In the last laps of a race, only a forced stop is allowed. */
const NO_STOP_LAPS = 5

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
  if (!worn) return undefined

  const compound = bestCompound(state.config, car.usedCompounds, lapsLeft)
  if (mustStop) return compound
  // Any further stop is optional, so it has to pay back.
  const stop = track.pitLoss + stintTime(tyres[compound], 0, lapsLeft, track.wearFactor)
  const stay = stintTime(tyres[car.compound], car.tyreAge + 1, lapsLeft, track.wearFactor)
  return stop < stay ? compound : undefined
}
