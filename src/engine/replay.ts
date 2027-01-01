import { createRace, step } from './step'
import type { Decision, RaceConfig, RaceState } from './types'

/** Runs the race from the grid and returns the state after lap `toLap`. Later calls are ignored. */
export function replay(config: RaceConfig, log: Decision[], toLap: number): RaceState {
  let state = createRace(config)
  for (let lap = 1; lap <= toLap; lap++) {
    state = step(
      state,
      log.filter((call) => call.lap === lap),
    )
  }
  return state
}
