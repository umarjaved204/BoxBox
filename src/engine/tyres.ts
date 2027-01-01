import type { TyreParams } from './types'

/** Seconds lost to wear on a lap. `age` is the wear already on the tyre at the start of that lap. */
export function tyreWear(tyre: TyreParams, age: number, wearFactor: number): number {
  const pastCliff = Math.max(0, age - tyre.cliff)
  return wearFactor * (tyre.linear * age + 0.02 * pastCliff * pastCliff)
}

/** Predicted compound and wear time over `laps` laps, for a tyre that starts them at `age`. */
export function stintTime(tyre: TyreParams, age: number, laps: number, wearFactor: number): number {
  let time = 0
  for (let lap = 0; lap < laps; lap++) time += tyre.offset + tyreWear(tyre, age + lap, wearFactor)
  return time
}
