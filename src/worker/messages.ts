import type { CarState, Decision, RaceConfig } from '../engine/types'

/** Every reply repeats the IDs of its request, so the UI can ignore one that is out of date. */
interface Ids {
  raceId: number
  requestId: number
}

/** Only `start` carries the config. The worker keeps it for the rest of the race. */
export type ToRaceWorker = Ids &
  ({ type: 'start'; config: RaceConfig } | { type: 'advance'; decisions: Decision[] })

/** `lap` answers both requests. After a start, it is the grid at lap 0. */
export type FromRaceWorker = Ids &
  ({ type: 'lap'; lap: number; cars: CarState[] } | { type: 'error'; message: string })
