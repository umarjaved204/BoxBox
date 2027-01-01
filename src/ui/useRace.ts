import { useEffect, useRef, useState } from 'react'
import type { Decision, RaceConfig } from '../engine/types'
import type { FromRaceWorker } from '../worker/messages'
import { advanceRace, receiveReply, startRace, type RaceView } from './raceState'

/** Runs a race in a worker. Uses the config from the first render. */
export function useRace(config: RaceConfig) {
  const [first] = useState(() => startRace(undefined, config))
  const [race, setRace] = useState(first.race)
  // Updated at once, because a second click can arrive before React renders the first.
  const latest = useRef(first.race)
  const worker = useRef<Worker>(null)

  function update(next: RaceView) {
    latest.current = next
    setRace(next)
  }

  useEffect(() => {
    const raceWorker = new Worker(new URL('../worker/race.worker.ts', import.meta.url), { type: 'module' })
    worker.current = raceWorker
    latest.current = first.race
    raceWorker.onmessage = (event: MessageEvent<FromRaceWorker>) => {
      update(receiveReply(latest.current, event.data))
    }
    raceWorker.onerror = () => {
      update({ ...latest.current, error: 'The race engine stopped working. Reload the page.' })
    }
    raceWorker.postMessage(first.message)
    return () => raceWorker.terminate()
  }, [first])

  function advance(decisions: Decision[]) {
    const { race: next, message } = advanceRace(latest.current, decisions)
    if (!message) return
    update(next)
    worker.current?.postMessage(message)
  }

  return { race, advance }
}
