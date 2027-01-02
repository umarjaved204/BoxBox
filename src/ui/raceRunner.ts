import type { Compound, Decision, RaceConfig } from '../engine/types'
import type { FromPredictionWorker, FromRaceWorker, PositionCounts, ToPredictionWorker } from '../worker/messages'
import {
  advanceRace,
  canRun,
  crashRace,
  nextPitLap,
  nextSafetyCarLap,
  receiveReply,
  rewindRace,
  startRace,
  type RaceView,
} from './raceState'

export const SPEEDS = [1, 2, 4] as const
export type Speed = (typeof SPEEDS)[number]

/** Milliseconds from one lap to the next at 1x. */
const LAP_DELAY = 4000

/** Races simulated for one prediction. A percentage is then within about 3 points, 95% of the time. */
export const PREDICTION_RUNS = 1000

/** A prediction that is running, done or failed. */
export interface Prediction {
  /** Laps completed when it was asked for. */
  lap: number
  /** The player's calls for the lap after that. */
  decisions: Decision[]
  /** Runs completed so far. */
  done: number
  /** Set once it is done. */
  positionCounts?: PositionCounts
  /** How long the runs took, set with the result. */
  ms?: number
  error?: string
  /** The last result for another call from the same lap. */
  before?: Prediction
}

export interface RunnerView {
  config: RaceConfig
  race: RaceView
  playing: boolean
  speed: Speed
  /** The compound to box for on the next lap. Undefined means stay out. */
  call?: Compound
  /** Whether to call the safety car on the next lap. */
  safetyCarCall?: boolean
  prediction?: Prediction
}

export type RaceWorker = Pick<Worker, 'onmessage' | 'onerror' | 'postMessage' | 'terminate'>

/** Owns the workers and the play timer. Nothing runs until `start`. */
export function createRunner(
  firstConfig: RaceConfig,
  createWorker: () => RaceWorker,
  createPredictionWorker: () => RaceWorker,
) {
  let view: RunnerView = {
    config: firstConfig,
    race: startRace(undefined, firstConfig).race,
    playing: false,
    speed: 1,
  }
  let worker: RaceWorker | undefined
  let predictionWorker: RaceWorker | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()

  function show(change: Partial<RunnerView>) {
    view = { ...view, ...change }
    listeners.forEach((listener) => listener())
  }

  /** Every change sets the timer again, so there is never more than one. */
  function update(change: Partial<RunnerView>) {
    view = { ...view, ...change }
    if (!canRun(view.race, view.config.track.laps)) view.playing = false
    clearTimeout(timer)
    if (view.playing && !view.race.waiting) timer = setTimeout(() => advance(), LAP_DELAY / view.speed)
    listeners.forEach((listener) => listener())
  }

  /** Ends a prediction or clears its result. */
  function clearPrediction() {
    predictionWorker?.terminate()
    predictionWorker = undefined
    // Predictions use `show`, because `update` would keep putting off the next lap.
    if (view.prediction) show({ prediction: undefined })
  }

  /** Ends the running prediction and goes back to the result it was going to be compared with. */
  function cancelPrediction() {
    const before = view.prediction?.before
    clearPrediction()
    if (before) show({ prediction: before })
  }

  /** Predicts the finish from the last lap, with the calls waiting for the next one. */
  function predict() {
    const { race, config } = view
    const last = race.history.at(-1)
    // With a request in flight, the calls shown may no longer be for the lap after `last`.
    if (!last || race.waiting || !canRun(race, config.track.laps)) return
    if (last.cars.some(({ id, retiredOnLap }) => id === config.playerCar && retiredOnLap)) return
    const { lap } = last
    const decisions = nextDecisions()
    const sameCall = (other: Prediction) => JSON.stringify(other.decisions) === JSON.stringify(decisions)
    const found = [view.prediction, view.prediction?.before].find(
      (other) => other?.positionCounts && other.lap === lap && !sameCall(other),
    )
    // Only one is kept, so results do not pile up behind each other.
    const before = found && { ...found, before: undefined }
    clearPrediction()
    const current = createPredictionWorker()
    predictionWorker = current

    const finish = (change: Partial<Prediction>) => {
      current.terminate()
      predictionWorker = undefined
      show({ prediction: { lap, decisions, before, done: PREDICTION_RUNS, ...change } })
    }
    current.onmessage = ({ data }: MessageEvent<FromPredictionWorker>) => {
      if (predictionWorker !== current) return
      if (data.type === 'progress') show({ prediction: { lap, decisions, before, done: data.done } })
      else if (data.type === 'result') finish({ positionCounts: data.positionCounts, ms: data.ms })
      else finish({ error: data.message })
    }
    current.onerror = () => {
      if (predictionWorker === current) finish({ error: 'The prediction stopped working. Try again.' })
    }
    show({ prediction: { lap, decisions, before, done: 0 } })
    const message: ToPredictionWorker = { state: { ...last, config }, decisions, runs: PREDICTION_RUNS }
    current.postMessage(message)
  }

  function stop() {
    clearPrediction()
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
    update({ config, race, playing: false, call: undefined, safetyCarCall: false })
    current.postMessage(message)
  }

  /** The calls made for the next lap. */
  function nextDecisions(): Decision[] {
    const { call, safetyCarCall } = view
    const lap = nextPitLap(view.race, view.config)
    const safetyCarLap = nextSafetyCarLap(view.race, view.config)
    const decisions: Decision[] = call && lap ? [{ lap, type: 'pit', compound: call }] : []
    if (safetyCarCall && safetyCarLap) decisions.push({ lap: safetyCarLap, type: 'safetyCar' })
    return decisions
  }

  /** Runs the next lap with the calls made for it. */
  function advance() {
    const { race, message } = advanceRace(view.race, nextDecisions())
    if (!message) return
    // Cleared as they are sent, so a rejected call is never sent again.
    update({ race, call: undefined, safetyCarCall: false })
    worker?.postMessage(message)
  }

  /** Pauses and goes back to the end of an earlier lap. */
  function rewind(toLap: number) {
    const { race, message } = rewindRace(view.race, toLap)
    if (!message) return
    clearPrediction()
    update({ race, playing: false, call: undefined, safetyCarCall: false })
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
    rewind,
    predict,
    cancelPrediction,
    setPlaying: (playing: boolean) => update({ playing }),
    setCall(compound?: Compound) {
      if (nextPitLap(view.race, view.config) !== undefined) update({ call: compound })
    },
    setSafetyCarCall(safetyCarCall: boolean) {
      if (nextSafetyCarLap(view.race, view.config) !== undefined) update({ safetyCarCall })
    },
    setSpeed: (speed: Speed) => update({ speed }),
  }
}
