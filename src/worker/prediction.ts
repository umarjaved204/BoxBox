import { predictRun } from '../engine/predict'
import type { FromPredictionWorker, PositionCounts, ToPredictionWorker } from './messages'

/** Runs between two progress messages. */
const PROGRESS_STEP = 50

/** Runs a prediction, and posts its progress and then its result. */
export function predict(
  { state, decisions, runs }: ToPredictionWorker,
  post: (message: FromPredictionWorker) => void,
): void {
  const start = performance.now()
  try {
    const { length } = state.cars
    const positionCounts: PositionCounts = {}
    for (const { id } of state.cars) positionCounts[id] = Array<number>(length + 1).fill(0)
    for (let run = 1; run <= runs; run++) {
      predictRun(state, decisions, run).forEach(({ id, retiredOnLap }, index) => {
        const counts = positionCounts[id]
        const place = retiredOnLap ? length : index
        if (counts) counts[place] = (counts[place] ?? 0) + 1
      })
      if (run % PROGRESS_STEP === 0) post({ type: 'progress', done: run })
    }
    post({ type: 'result', positionCounts, ms: performance.now() - start })
  } catch (error) {
    post({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
