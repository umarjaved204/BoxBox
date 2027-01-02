import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RaceConfig } from '../engine/types'
import { createRunner } from './raceRunner'

const createWorker = () =>
  new Worker(new URL('../worker/race.worker.ts', import.meta.url), { type: 'module' })

const createPredictionWorker = () =>
  new Worker(new URL('../worker/prediction.worker.ts', import.meta.url), { type: 'module' })

/** Runs races in a worker, starting with the config from the first render. */
export function useRace(config: RaceConfig) {
  const [runner] = useState(() => createRunner(config, createWorker, createPredictionWorker))
  const view = useSyncExternalStore(runner.subscribe, runner.view, runner.view)

  useEffect(() => {
    runner.start(runner.view().config)
    return runner.stop
  }, [runner])

  return { view, runner }
}
