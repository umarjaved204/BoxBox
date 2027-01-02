import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Compound, RaceConfig } from '../src/engine/types'
import { createRunner, type RaceWorker } from '../src/ui/raceRunner'
import type { FromPredictionWorker, FromRaceWorker, ToPredictionWorker, ToRaceWorker } from '../src/worker/messages'
import { handleMessage, type LiveRace } from '../src/worker/race'

const config: RaceConfig = { seed: 1, playerCar: 11, track, tyres, drivers }

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

/** A worker without the browser. It holds its replies until `reply` is called. */
function fakeWorker() {
  let live: LiveRace | undefined
  const replies: FromRaceWorker[] = []
  const worker = {
    onmessage: null as ((event: { data: FromRaceWorker }) => void) | null,
    onerror: null as (() => void) | null,
    postMessage: vi.fn((message: ToRaceWorker) => {
      const result = handleMessage(live, structuredClone(message))
      live = result.race
      replies.push(result.reply)
    }),
    terminate: vi.fn(),
    reply() {
      const data = replies.shift()
      if (!data) throw new Error('There is no reply to send')
      worker.onmessage?.({ data })
    },
  }
  return worker
}

/** A prediction worker that says only what a test tells it to. */
function fakePredictionWorker() {
  const worker = {
    onmessage: null as ((event: { data: FromPredictionWorker }) => void) | null,
    onerror: null as (() => void) | null,
    postMessage: vi.fn((message: ToPredictionWorker) => void structuredClone(message)),
    terminate: vi.fn(),
    say: (data: FromPredictionWorker) => worker.onmessage?.({ data }),
  }
  return worker
}

/** A runner with its race on the grid, and every worker it has made. */
function onGrid(raceConfig = config) {
  const workers: ReturnType<typeof fakeWorker>[] = []
  const predictions: ReturnType<typeof fakePredictionWorker>[] = []
  const runner = createRunner(
    raceConfig,
    () => {
      const worker = fakeWorker()
      workers.push(worker)
      return worker as unknown as RaceWorker
    },
    () => {
      const worker = fakePredictionWorker()
      predictions.push(worker)
      return worker as unknown as RaceWorker
    },
  )
  const worker = (index: number) => {
    const found = workers[index]
    if (!found) throw new Error(`There is no worker ${index}`)
    return found
  }
  runner.start(raceConfig)
  worker(0).reply()
  const sent = (index: number) => worker(index).postMessage.mock.calls.length
  const lap = () => runner.view().race.history.at(-1)?.lap
  const prediction = (index: number) => {
    const found = predictions[index]
    if (!found) throw new Error(`There is no prediction worker ${index}`)
    return found
  }
  return { runner, workers, worker, sent, lap, predictions, prediction }
}

test.each([
  [1, 4000],
  [2, 2000],
  [4, 1000],
] as const)('at %ix, a lap follows the last one after %i ms', (speed, delay) => {
  const { runner, worker, sent, lap } = onGrid()
  runner.setSpeed(speed)
  runner.setPlaying(true)
  for (let next = 1; next <= 3; next++) {
    vi.advanceTimersByTime(delay - 1)
    expect(sent(0)).toBe(next)
    vi.advanceTimersByTime(1)
    expect(sent(0)).toBe(next + 1)
    worker(0).reply()
    expect(lap()).toBe(next)
  }
})

test('laps do not pile up while a reply is late', () => {
  const { runner, sent } = onGrid()
  runner.setPlaying(true)
  vi.advanceTimersByTime(20_000)
  expect(sent(0)).toBe(2)
})

test('after Pause the lap in flight still arrives, and no other follows', () => {
  const { runner, worker, sent, lap } = onGrid()
  runner.setPlaying(true)
  vi.advanceTimersByTime(4000)
  runner.setPlaying(false)
  worker(0).reply()
  vi.advanceTimersByTime(20_000)
  expect(lap()).toBe(1)
  expect(sent(0)).toBe(2)
})

test('a new speed applies at once and leaves only one timer', () => {
  const { runner, sent } = onGrid()
  runner.setPlaying(true)
  vi.advanceTimersByTime(400)
  runner.setSpeed(4)
  expect(vi.getTimerCount()).toBe(1)
  vi.advanceTimersByTime(1000)
  expect(sent(0)).toBe(2)
})

test('playing stops at the finish', () => {
  const { runner, worker, lap } = onGrid({ ...config, track: { ...track, laps: 2 } })
  runner.setPlaying(true)
  for (let i = 0; i < 2; i++) {
    vi.advanceTimersByTime(4000)
    worker(0).reply()
  }
  expect(lap()).toBe(2)
  expect(runner.view().playing).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  runner.setPlaying(true)
  expect(runner.view().playing).toBe(false)
})

test('New race during Play stops the old timer and worker', () => {
  const { runner, workers, worker, sent } = onGrid()
  runner.setPlaying(true)
  expect(vi.getTimerCount()).toBe(1)

  runner.start({ ...config, seed: 2 })
  expect(vi.getTimerCount()).toBe(0)
  expect(worker(0).terminate).toHaveBeenCalledOnce()
  expect(workers).toHaveLength(2)
  worker(1).reply()
  vi.advanceTimersByTime(20_000)
  expect(sent(0)).toBe(1)
  expect(sent(1)).toBe(1)
  expect(runner.view()).toMatchObject({ playing: false, config: { seed: 2 } })
})

test('nothing late from the old worker changes the new race', () => {
  const { runner, worker, lap } = onGrid()
  runner.setPlaying(true)
  vi.advanceTimersByTime(4000) // Lap 1 is now in flight.
  runner.start({ ...config, seed: 2 })

  const before = runner.view()
  worker(0).reply()
  worker(0).onerror?.()
  expect(runner.view()).toBe(before)

  worker(1).reply()
  expect(lap()).toBe(0)
  const ready = runner.view()
  worker(0).onerror?.()
  expect(runner.view()).toBe(ready)
})

test('a crash stops playing, and a new race recovers', () => {
  const { runner, worker, lap } = onGrid()
  runner.setPlaying(true)
  worker(0).onerror?.()
  expect(runner.view().playing).toBe(false)
  expect(runner.view().race.error).toContain('stopped working')
  expect(vi.getTimerCount()).toBe(0)

  runner.start(config)
  worker(1).reply()
  expect(runner.view().race.error).toBeUndefined()
  expect(lap()).toBe(0)
})

/** The decisions sent to the worker, one list per lap asked for. */
const decisions = (worker: ReturnType<typeof fakeWorker>) =>
  worker.postMessage.mock.calls.flatMap(([message]) => (message.type === 'advance' ? [message.decisions] : []))
const pit = (lap: number, compound: Compound) => ({ lap, type: 'pit' as const, compound })

test('a call is sent once, with the next lap, and gives the same race as a replay', () => {
  const { runner, worker } = onGrid()
  for (let lap = 1; lap <= 50; lap++) {
    if (lap === 16) runner.setCall('hard')
    runner.advance()
    worker(0).reply()
    expect(runner.view().call).toBeUndefined()
  }
  expect(decisions(worker(0)).flat()).toEqual([pit(16, 'hard')])
  expect(decisions(worker(0))[15]).toEqual([pit(16, 'hard')])
  expect(runner.view().race.history.at(-1)?.cars).toEqual(replay(config, [pit(16, 'hard')], 50).cars)
})

test('the play timer sends the call too', () => {
  const { runner, worker } = onGrid()
  runner.setPlaying(true)
  runner.setCall('soft')
  vi.advanceTimersByTime(4000)
  expect(decisions(worker(0))).toEqual([[pit(1, 'soft')]])
})

test('a call can be changed or cancelled before its lap starts', () => {
  const { runner, worker } = onGrid()
  runner.setCall('soft')
  runner.setCall('hard')
  runner.advance()
  worker(0).reply()
  runner.setCall('soft')
  runner.setCall(undefined)
  runner.advance()
  expect(decisions(worker(0))).toEqual([[pit(1, 'hard')], []])
})

test('a call made while a lap is in flight is for the lap after it', () => {
  const { runner, worker } = onGrid()
  runner.advance()
  runner.setCall('hard')
  worker(0).reply()
  expect(runner.view().call).toBe('hard')
  runner.advance()
  expect(decisions(worker(0))).toEqual([[], [pit(2, 'hard')]])
})

test('no call can be made while lap 49 is in flight, or after it', () => {
  const { runner, worker, lap } = onGrid()
  for (let next = 1; next <= 48; next++) {
    runner.advance()
    worker(0).reply()
  }
  runner.setCall('hard')
  expect(runner.view().call).toBe('hard') // Lap 49 is the last that allows a stop.
  runner.setCall(undefined)

  runner.advance()
  runner.setCall('hard')
  expect(runner.view().call).toBeUndefined()
  worker(0).reply()
  expect(lap()).toBe(49)
  runner.setCall('hard')
  expect(runner.view().call).toBeUndefined()
  runner.advance()
  worker(0).reply()
  expect(lap()).toBe(50)
  expect(decisions(worker(0)).flat()).toEqual([])
})

test('a rejected call shows an error, stops playing and is not sent again', () => {
  const { runner, worker, lap } = onGrid()
  runner.setPlaying(true)
  runner.setCall('ultra' as Compound)
  vi.advanceTimersByTime(4000)
  worker(0).reply()
  expect(runner.view().race.error).toBe('Unknown compound: ultra')
  expect(runner.view()).toMatchObject({ playing: false, call: undefined })
  expect(lap()).toBe(0)

  runner.advance()
  worker(0).reply()
  expect(runner.view().race.error).toBeUndefined()
  expect(lap()).toBe(1)
  expect(decisions(worker(0))).toEqual([[pit(1, 'ultra' as Compound)], []])
})

test('New race clears the call', () => {
  const { runner, worker } = onGrid()
  runner.setCall('hard')
  runner.start(config)
  worker(1).reply()
  expect(runner.view().call).toBeUndefined()
})

test('a call armed while my car retires is not sent, and the race runs to the finish', () => {
  const { runner, worker, lap } = onGrid({ ...config, seed: 349 })
  for (let next = 1; next < 30; next++) {
    runner.advance()
    worker(0).reply()
  }
  runner.advance()
  runner.setCall('hard') // For lap 31, but the car retires on lap 30.
  worker(0).reply()
  for (let next = 31; next <= 50; next++) {
    runner.advance()
    worker(0).reply()
  }
  expect(runner.view().race.error).toBeUndefined()
  expect(lap()).toBe(50)
})

test('a safety car call is sent once, can share a lap with a pit call, and can be cancelled', () => {
  const { runner, worker } = onGrid({ ...config, seed: 9 })
  runner.setSafetyCarCall(true)
  runner.setSafetyCarCall(false)
  runner.advance()
  worker(0).reply()
  expect(runner.view().race.history.at(-1)?.safetyCar).toBeNull()

  runner.setSafetyCarCall(true)
  runner.setCall('hard')
  runner.advance()
  expect(worker(0).postMessage.mock.lastCall?.[0]).toMatchObject({
    decisions: [{ lap: 2, type: 'pit', compound: 'hard' }, { lap: 2, type: 'safetyCar' }],
  })
  expect(runner.view().safetyCarCall).toBe(false)
  worker(0).reply()
  expect(runner.view().race.history.at(-1)?.safetyCar).toEqual({ lapsRun: 0 })

  // It is out, so another call does nothing.
  runner.setSafetyCarCall(true)
  expect(runner.view().safetyCarCall).toBe(false)
})

/** A runner that has run `laps` laps without calls. */
function afterLaps(laps: number) {
  const race = onGrid()
  for (let lap = 1; lap <= laps; lap++) {
    race.runner.advance()
    race.worker(0).reply()
  }
  return race
}

test('a rewind during Play pauses, clears the waiting calls and can be followed by Play', () => {
  const { runner, worker, sent, lap } = afterLaps(5)
  runner.setCall('hard')
  runner.setSafetyCarCall(true)
  runner.setPlaying(true)
  runner.rewind(2)
  expect(runner.view()).toMatchObject({ playing: false, call: undefined, safetyCarCall: false })
  const before = sent(0)
  vi.advanceTimersByTime(20_000)
  expect(sent(0)).toBe(before) // The old timer is gone.
  worker(0).reply()
  expect(lap()).toBe(2)

  runner.setPlaying(true)
  vi.advanceTimersByTime(4000)
  worker(0).reply()
  expect(lap()).toBe(3)
})

test('a rewind while a lap is in flight does nothing', () => {
  const { runner, worker, sent, lap } = afterLaps(5)
  runner.advance()
  const before = sent(0)
  runner.rewind(2)
  expect(sent(0)).toBe(before)
  worker(0).reply()
  expect(lap()).toBe(6)
})

test('a finished race can be rewound twice and finished again', () => {
  const { runner, worker, lap } = afterLaps(50)
  for (const toLap of [30, 0]) {
    runner.rewind(toLap)
    worker(0).reply()
    expect(lap()).toBe(toLap)
  }
  for (let next = 1; next <= 50; next++) {
    runner.advance()
    worker(0).reply()
  }
  expect(lap()).toBe(50)
  expect(runner.view().race.error).toBeUndefined()
})

test('New race ignores the reply to a rewind of the old one', () => {
  const { runner, worker, lap } = afterLaps(5)
  runner.rewind(2)
  runner.start({ ...config, seed: 2 })
  worker(0).reply()
  expect(lap()).toBeUndefined()
  worker(1).reply()
  expect(lap()).toBe(0)
})

test('nothing can be rewound after a crash', () => {
  const { runner, worker, sent } = afterLaps(5)
  worker(0).onerror?.()
  const before = sent(0)
  runner.rewind(2)
  expect(sent(0)).toBe(before)
})

const result: FromPredictionWorker = { type: 'result', positionCounts: { 11: [1000] }, ms: 1300 }

test('a prediction sends the last lap with the waiting calls, and shows progress and then the result', () => {
  const { runner, prediction } = onGrid()
  runner.setCall('hard')
  runner.setSafetyCarCall(true)
  runner.predict()
  const decisions = [{ lap: 1, type: 'pit', compound: 'hard' }, { lap: 1, type: 'safetyCar' }]
  expect(prediction(0).postMessage.mock.calls[0]?.[0]).toEqual({ state: replay(config, [], 0), decisions, runs: 1000 })
  expect(runner.view()).toMatchObject({ call: 'hard', safetyCarCall: true, prediction: { lap: 0, decisions, done: 0 } })
  prediction(0).say({ type: 'progress', done: 50 })
  expect(runner.view().prediction?.done).toBe(50)
  prediction(0).say(result)
  expect(runner.view().prediction).toMatchObject({ positionCounts: { 11: [1000] }, ms: 1300 })
  expect(prediction(0).terminate).toHaveBeenCalledOnce()
})

test('progress never puts off the next lap, and the result keeps its own lap and call', () => {
  const { runner, worker, sent, lap, prediction } = onGrid()
  runner.setPlaying(true)
  runner.predict()
  for (let i = 1; i <= 8; i++) {
    vi.advanceTimersByTime(500)
    prediction(0).say({ type: 'progress', done: i * 50 })
  }
  expect(sent(0)).toBe(2)
  worker(0).reply()
  runner.setCall('soft')
  prediction(0).say(result)
  expect(lap()).toBe(1)
  expect(runner.view()).toMatchObject({ playing: true, prediction: { lap: 0, decisions: [], done: 1000 } })
})

test.each(['cancel', 'rewind', 'new race', 'stop'])('%s ends a prediction, and nothing late from it counts', (action) => {
  const { runner, worker, lap, prediction } = onGrid()
  runner.advance()
  worker(0).reply()
  runner.predict()
  if (action === 'cancel') runner.cancelPrediction()
  if (action === 'rewind') runner.rewind(0)
  if (action === 'new race') runner.start({ ...config, seed: 2 })
  if (action === 'stop') runner.stop()
  expect(prediction(0).terminate).toHaveBeenCalledOnce()
  prediction(0).say({ type: 'progress', done: 100 })
  prediction(0).say(result)
  prediction(0).onerror?.()
  expect(runner.view().prediction).toBeUndefined()
  if (action !== 'cancel') return
  expect(worker(0).terminate).not.toHaveBeenCalled()
  runner.advance()
  worker(0).reply()
  expect(lap()).toBe(2)
})

test('a rewind and a new race also clear a finished prediction', () => {
  const { runner, worker, prediction } = onGrid()
  runner.advance()
  worker(0).reply()
  runner.predict()
  prediction(0).say(result)
  runner.rewind(0)
  expect(runner.view().prediction).toBeUndefined()
  worker(0).reply()
  runner.predict()
  prediction(1).say(result)
  runner.start(config)
  expect(runner.view().prediction).toBeUndefined()
})

test('predicting again replaces the one that is running', () => {
  const { runner, prediction } = onGrid()
  runner.predict()
  runner.setCall('soft')
  runner.predict()
  expect(prediction(0).terminate).toHaveBeenCalledOnce()
  prediction(0).say(result)
  expect(runner.view().prediction).toMatchObject({ done: 0, decisions: [{ compound: 'soft' }] })
})

test('a failed prediction leaves the race running, and another can start', () => {
  const { runner, worker, lap, prediction } = onGrid()
  runner.predict()
  prediction(0).onerror?.()
  expect(runner.view().prediction?.error).toContain('stopped working')
  runner.predict()
  expect(runner.view().prediction?.error).toBeUndefined()
  prediction(1).say({ type: 'error', message: 'No' })
  expect(runner.view().prediction?.error).toBe('No')
  runner.advance()
  worker(0).reply()
  expect(lap()).toBe(1)
  expect(runner.view().race.error).toBeUndefined()
})

test('no prediction starts while a lap is in flight, after the finish or once the player is out', () => {
  const short = onGrid({ ...config, track: { ...track, laps: 2 } })
  short.runner.advance()
  short.runner.predict()
  short.worker(0).reply()
  short.runner.advance()
  short.worker(0).reply()
  short.runner.predict()
  expect(short.lap()).toBe(2)
  expect(short.predictions).toHaveLength(0)

  // The player retires on lap 30 of this race.
  const out = onGrid({ ...config, seed: 349 })
  for (let i = 0; i < 30; i++) {
    out.runner.advance()
    out.worker(0).reply()
  }
  out.runner.predict()
  expect(out.predictions).toHaveLength(0)
})

test('a second call from the same lap keeps the first result to compare with', () => {
  const { runner, worker, prediction } = onGrid()
  const view = () => runner.view().prediction
  runner.predict()
  prediction(0).say(result)
  const first = view()
  runner.setCall('hard')
  runner.predict()
  expect(view()).toMatchObject({ done: 0, before: first })

  // Cancelling goes back to the first result.
  runner.cancelPrediction()
  expect(view()).toEqual(first)

  // A failure keeps it for the next try.
  runner.predict()
  prediction(2).say({ type: 'error', message: 'No' })
  runner.predict()
  prediction(3).say(result)
  expect(view()).toMatchObject({ decisions: [{ compound: 'hard' }], before: first })

  // The same call again is not compared with itself.
  runner.predict()
  prediction(4).say(result)
  expect(view()?.before).toEqual(first)

  // A third call is compared with the second, and only one is kept.
  runner.setCall('soft')
  runner.predict()
  expect(view()?.before?.decisions).toMatchObject([{ compound: 'hard' }])
  expect(view()?.before?.before).toBeUndefined()

  // Another lap starts again.
  prediction(5).say(result)
  runner.advance()
  worker(0).reply()
  runner.predict()
  expect(view()?.before).toBeUndefined()
})
