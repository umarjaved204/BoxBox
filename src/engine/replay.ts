import { checkDecisions, createRace, step } from './step'
import type { Decision, RaceConfig, RaceState } from './types'

/**
 * Runs the race from the grid and returns the state after lap `toLap`.
 * Checks the whole log first, in any order. Calls after `toLap` must be valid but are not used.
 * A pit call after the player's car has retired is found only when its lap runs.
 */
export function replay(config: RaceConfig, log: Decision[], toLap: number): RaceState {
  const { laps } = config.track
  if (!Number.isInteger(toLap) || toLap < 0 || toLap > laps) {
    throw new Error(`Cannot replay to lap ${toLap} of ${laps}`)
  }
  checkDecisions(config, log)

  let state = createRace(config)
  for (let lap = 1; lap <= toLap; lap++) {
    state = step(state, log.filter((decision) => decision.lap === lap))
  }
  return state
}
