import { checkPitCall, createRace, step } from './step'
import type { Decision, RaceConfig, RaceState } from './types'

/**
 * Runs the race from the grid and returns the state after lap `toLap`.
 * Checks the whole log first, in any order. Calls after `toLap` must be valid but are not used.
 */
export function replay(config: RaceConfig, log: Decision[], toLap: number): RaceState {
  const { laps } = config.track
  if (!Number.isInteger(toLap) || toLap < 0 || toLap > laps) {
    throw new Error(`Cannot replay to lap ${toLap} of ${laps}`)
  }
  const calls = new Map<number, Decision>()
  for (const call of log) {
    checkPitCall(config, call)
    if (calls.has(call.lap)) throw new Error(`Only one pit call is allowed on lap ${call.lap}`)
    calls.set(call.lap, call)
  }

  let state = createRace(config)
  for (let lap = 1; lap <= toLap; lap++) {
    const call = calls.get(lap)
    state = step(state, call ? [call] : [])
  }
  return state
}
