import type { Compound, TrackCondition, TyreParams } from './types'

export function isRainTyre(compound: Compound): boolean {
  return compound === 'intermediate' || compound === 'wet'
}

/** Whether a car still has to fit a second compound. Using a rain tyre lifts the rule. */
export function needsSecondCompound(usedCompounds: Compound[]): boolean {
  return usedCompounds.length < 2 && !usedCompounds.some(isRainTyre)
}

/** Seconds lost to wear on a lap. `age` is the wear already on the tyre at the start of that lap. */
export function tyreWear(tyre: TyreParams, age: number, wearFactor: number): number {
  const pastCliff = Math.max(0, age - tyre.cliff)
  return wearFactor * (tyre.linear * age + 0.02 * pastCliff * pastCliff)
}

/** Predicted compound and wear time over `laps` laps, for a tyre that starts them at `age`. */
export function stintTime(
  tyre: TyreParams,
  age: number,
  laps: number,
  wearFactor: number,
  condition: TrackCondition = 'dry',
): number {
  let time = 0
  for (let lap = 0; lap < laps; lap++) time += tyre.offset[condition] + tyreWear(tyre, age + lap, wearFactor)
  return time
}
