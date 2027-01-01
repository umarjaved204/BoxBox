import { replay } from '../src/engine/replay'
import type { Decision, RaceConfig } from '../src/engine/types'

/** The log without calls the player could not make, because its car retired on an earlier lap. */
export function possibleCalls(config: RaceConfig, log: Decision[]): Decision[] {
  // Retirements do not depend on the log, so an empty one gives the lap.
  const { cars } = replay(config, [], config.track.laps)
  const end = cars.find((car) => car.id === config.playerCar)?.retiredOnLap ?? config.track.laps
  return log.filter((call) => call.lap <= end)
}
