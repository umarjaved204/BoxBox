import type { TyreParams } from '../src/engine/types'

/** A slick for tests on a dry track, with its own numbers. */
export function slick(dry: number, linear: number, cliff: number): TyreParams {
  return { offset: { dry, damp: dry + 8, wet: dry + 20 }, linear, cliff }
}
