import type { CarId, Decision, RaceConfig, RaceState } from '../engine/types'

/** Every reply repeats the IDs of its request, so the UI can ignore one that is out of date. */
interface Ids {
  raceId: number
  requestId: number
}

/** Only `start` carries the config. The worker keeps it for the rest of the race. */
export type ToRaceWorker = Ids &
  (
    | { type: 'start'; config: RaceConfig }
    | { type: 'advance'; decisions: Decision[] }
    | { type: 'rewind'; toLap: number }
  )

/** `lap` answers every request. After a start, it is the grid at lap 0. */
export type FromRaceWorker = Ids &
  (({ type: 'lap' } & Omit<RaceState, 'config'>) | { type: 'error'; message: string })

/** Each prediction gets a new worker, so these messages need no IDs. */
export interface ToPredictionWorker {
  state: RaceState
  /** The player's calls for the next lap. */
  decisions: Decision[]
  runs: number
}

/** For each car, the runs that finished in each position, first place first. The last entry counts retirements. */
export type PositionCounts = Record<CarId, number[]>

export type FromPredictionWorker =
  | { type: 'progress'; done: number }
  /** `ms` is how long the runs took, without starting the worker. */
  | { type: 'result'; positionCounts: PositionCounts; ms: number }
  | { type: 'error'; message: string }
