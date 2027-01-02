import { random } from './rng'
import { step } from './step'
import type { CarState, Decision, RaceState } from './types'

/** No driver has this id, so with it as the player's car, every car follows the rival rules. */
const NO_PLAYER = -1

/** The seed for one run. It depends on the lap and run, never on the calls, and is never the race's own seed. */
export function predictionSeed(raceSeed: number, lap: number, run: number): number {
  const seed = (random(raceSeed, lap, run, 'prediction') * 4294967296) | 0
  return seed === raceSeed ? seed ^ 1 : seed
}

/**
 * Plays the race to the finish once, with its own luck, and returns the cars in finishing order.
 * `decisions` are the player's calls for the next lap. After it, the player's car pits like a rival.
 */
export function predictRun(state: RaceState, decisions: Decision[], run: number): CarState[] {
  const seed = predictionSeed(state.config.seed, state.lap, run)
  const next = step({ ...state, config: { ...state.config, seed } }, decisions)
  let future = { ...next, config: { ...next.config, playerCar: NO_PLAYER } }
  while (future.lap < future.config.track.laps) future = step(future, [])
  return future.cars
}
