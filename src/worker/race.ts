import { replay } from '../engine/replay'
import { createRace, step } from '../engine/step'
import type { Decision, RaceState } from '../engine/types'
import type { FromRaceWorker, ToRaceWorker } from './messages'

/** The live race, as the worker keeps it. */
export interface LiveRace {
  raceId: number
  state: RaceState
  log: Decision[]
}

function run(race: LiveRace | undefined, message: ToRaceWorker): LiveRace {
  const { raceId } = message
  if (message.type === 'start') return { raceId, state: createRace(message.config), log: [] }
  if (race?.raceId !== raceId) throw new Error('This race has not started')
  if (message.type === 'rewind') {
    const { toLap } = message
    if (toLap > race.state.lap) throw new Error(`Cannot rewind to lap ${toLap}, which has not been run`)
    const log = race.log.filter((decision) => decision.lap <= toLap)
    return { raceId, state: replay(race.state.config, log, toLap), log }
  }
  const { decisions } = message
  return { raceId, state: step(race.state, decisions), log: [...race.log, ...decisions] }
}

/** Answers one message. If it fails, the race stays as it was. */
export function handleMessage(
  race: LiveRace | undefined,
  message: ToRaceWorker,
): { race: LiveRace | undefined; reply: FromRaceWorker } {
  const { raceId, requestId } = message
  try {
    const next = run(race, message)
    const { lap, cars, safetyCar, weather } = next.state
    return { race: next, reply: { raceId, requestId, type: 'lap', lap, cars, safetyCar, weather } }
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error)
    return { race, reply: { raceId, requestId, type: 'error', message: text } }
  }
}
