import type { TyreParams } from './types'

/** Seconds lost to wear on a lap. `age` is the wear already on the tyre at the start of that lap. */
export function tyreWear(tyre: TyreParams, age: number, wearFactor: number): number {
  const pastCliff = Math.max(0, age - tyre.cliff)
  return wearFactor * (tyre.linear * age + 0.02 * pastCliff * pastCliff)
}
