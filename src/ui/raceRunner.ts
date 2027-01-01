import type { Decision, RaceConfig } from '../engine/types'
import type { FromRaceWorker } from '../worker/messages'
import { advanceRace, canRun, crashRace, receiveReply, startRace, type RaceView } from './raceState'

export const SPEEDS = [1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

/** Milliseconds from one lap to the next at 1x. */
const LAP_DELAY = 2000

export interface RunnerView {
  config: RaceConfig
  race: RaceView
  playing: boolean
  speed: Speed
}

export type RaceWorker = Pick<Worker, 'onmessage' | 'onerror' | 'postMessage' | 'terminate'>

/** Owns the worker and the play timer. Nothing runs until `start`. */
export function createRunner(firstConfig: RaceConfig, createWorker: () => RaceWorker) {
  let view: RunnerView = {
    config: firstConfig,
    race: startRace(undefined, firstConfig).race,
    playing: false,
    speed: 1,
  }
  let worker: RaceWorker | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()

  /** Every change sets the timer again, so there is never more than one. */
  function update(change: Partial<RunnerView>) {
    view = { ...view, ...change }
    if (!canRun(view.race, view.config.track.laps)) view.playing = false
    clearTimeout(timer)
    if (view.playing && !view.race.waiting) timer = setTimeout(() => advance([]), LAP_DELAY / view.speed)
    listeners.forEach((listener) => listener())
  }

  function stop() {
    clearTimeout(timer)
    worker?.terminate()
    worker = undefined
  }

  /** Starts a race in a new worker, which also recovers from a crash. */
  function start(config: RaceConfig) {
    stop()
    const current = createWorker()
    worker = current
    current.onmessage = (event: MessageEvent<FromRaceWorker>) => {
      if (worker !== current) return
      const race = receiveReply(view.race, event.data)
      update({ race, playing: view.playing && race.error === undefined })
    }
    current.onerror = () => {
      if (worker === current) update({ race: crashRace(view.race) })
    }
    const { race, message } = startRace(view.race, config)
    update({ config, race, playing: false })
    current.postMessage(message)
  }

  function advance(decisions: Decision[]) {
    const { race, message } = advanceRace(view.race, decisions)
    if (!message) return
    update({ race })
    worker?.postMessage(message)
  }

  return {
    view: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start,
    stop,
    advance,
    setPlaying: (playing: boolean) => update({ playing }),
    setSpeed: (speed: Speed) => update({ speed }),
  }
}
