import type { CarId } from './types'

// Add new purposes with new numbers. Changing a number changes every saved race.
const PURPOSES = {
  noiseA: 1,
  noiseB: 2,
  overtake: 3,
  retire: 4,
  retireSafetyCar: 5,
  incident: 6,
  safetyCarEnd: 7,
  front: 8,
  frontDistance: 9,
  frontMove: 10,
  rainEnd: 11,
  trackChange: 12,
  prediction: 13,
} as const

/** The car for draws that belong to the whole lap. */
export const WHOLE_LAP = -1

export type Purpose = keyof typeof PURPOSES

function mix(hash: number, value: number): number {
  let k = Math.imul(value, 0xcc9e2d51)
  k = (k << 15) | (k >>> 17)
  let h = hash ^ Math.imul(k, 0x1b873593)
  h = (h << 13) | (h >>> 19)
  return (Math.imul(h, 5) + 0xe6546b64) | 0
}

/**
 * A number from 0 up to 1 that depends only on its inputs (MurmurHash3, 32-bit).
 * `car` is the driver's id from the config, so running order never affects a draw.
 */
export function random(seed: number, lap: number, car: CarId, purpose: Purpose): number {
  let h = mix(mix(mix(mix(0, seed), lap), car), PURPOSES[purpose])
  h ^= 16 // MurmurHash3 mixes in the input length: four 4-byte integers.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
