import { stintTime } from './tyres'
import type { Compound, RaceConfig } from './types'

const COMPOUNDS: Compound[] = ['soft', 'medium', 'hard']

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
