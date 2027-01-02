import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision, RaceConfig } from '../src/engine/types'
import { advanceRace, receiveReply, rewindRace, startRace, type RaceView } from '../src/ui/raceState'
import type { FromRaceWorker, ToRaceWorker } from '../src/worker/messages'
import { handleMessage, type LiveRace } from '../src/worker/race'
import { deepFreeze } from './freeze'
import { possibleCalls } from './possible-calls'

const config: RaceConfig = deepFreeze(structuredClone({ seed: 1, playerCar: 11, track, tyres, drivers }))
const pit = (lap: number): Decision => ({ lap, type: 'pit', compound: 'hard' })

/** A worker without the browser. Like postMessage, it copies everything that goes in and out. */
function fakeWorker() {
  let live: LiveRace | undefined
  return {
    live: () => live,
    send(message: ToRaceWorker | undefined): FromRaceWorker {
      if (!message) throw new Error('There was no message to send')
      const result = handleMessage(live, structuredClone(message))
      live = deepFreeze(result.race)
      return structuredClone(result.reply)
    },
  }
}

/** A page and worker with the race on the grid. */
function started() {
  const worker = fakeWorker()
  const { race, message } = startRace(undefined, config)
  return { worker, race: deepFreeze(receiveReply(race, worker.send(message))) }
}

test('50 advances give the same race as a replay, and the config is sent only once', () => {
  const worker = fakeWorker()
  const start = startRace(undefined, config)
  const traffic: unknown[] = []
  let race = receiveReply(start.race, worker.send(start.message))
  for (let lap = 1; lap <= 50; lap++) {
    const sent = advanceRace(race, lap === 16 ? [pit(16)] : [])
    const reply = worker.send(sent.message)
    traffic.push(sent.message, reply)
    race = receiveReply(sent.race, reply)
  }

  expect(race.history.map(({ lap }) => lap)).toEqual(Array.from({ length: 51 }, (_, lap) => lap))
  for (const { lap, cars } of race.history) expect(cars).toEqual(replay(config, [pit(16)], lap).cars)
  expect(worker.live()?.log).toEqual([pit(16)])
  expect(traffic).toHaveLength(100)
  expect(JSON.stringify(traffic)).not.toMatch(/"(config|drivers|seed)"/)

  // The race is over, so another lap fails and changes nothing.
  const extra = advanceRace(race, [])
  const after = receiveReply(extra.race, worker.send(extra.message))
  expect(after.error).toBe('The race has finished')
  expect(after.history).toEqual(race.history)
})

test('an invalid call changes neither the race nor the log, and the race can carry on', () => {
  const { worker, race } = started()
  const before = worker.live()
  const bad = advanceRace(race, [pit(7)])
  const failed = receiveReply(bad.race, worker.send(bad.message))
  expect(failed.error).toContain('this is lap 1')
  expect(failed.waiting).toBe(false)
  expect(failed.history).toEqual(race.history)
  expect(worker.live()).toBe(before)

  const good = advanceRace(failed, [pit(1)])
  const next = receiveReply(good.race, worker.send(good.message))
  expect(next.error).toBeUndefined()
  expect(next.history.at(-1)?.lap).toBe(1)
  expect(worker.live()?.log).toEqual([pit(1)])
})

test('a race must start before it can advance', () => {
  const advance: ToRaceWorker = { raceId: 1, requestId: 1, type: 'advance', decisions: [] }
  expect(fakeWorker().send(advance)).toMatchObject({ type: 'error', message: 'This race has not started' })
  // The same goes for a race other than the live one.
  expect(started().worker.send({ ...advance, raceId: 2 }).type).toBe('error')
})

test('invalid race settings give an error instead of a race', () => {
  const { race, message } = startRace(undefined, { ...config, seed: 1.5 })
  const failed = receiveReply(race, fakeWorker().send(message))
  expect(failed.error).toContain('32-bit')
  expect(failed.history).toEqual([])
})

test('a second request while one is in flight sends nothing', () => {
  const sent = advanceRace(started().race, [])
  expect(sent.message).toBeDefined()
  const again = advanceRace(sent.race, [])
  expect(again.message).toBeUndefined()
  expect(again.race).toBe(sent.race)
})

test('a new race ignores the reply to a lap from the old one', () => {
  const { worker, race } = started()
  const lap = advanceRace(race, [])
  const fresh = startRace(lap.race, { ...config, seed: 2 })

  // The worker answers in order: the old lap first, then the new grid.
  const lateReply = worker.send(lap.message)
  const grid = worker.send(fresh.message)
  const unchanged = receiveReply(fresh.race, lateReply)
  expect(unchanged).toBe(fresh.race)

  const ready = receiveReply(unchanged, grid)
  expect(ready.history.map(({ lap }) => lap)).toEqual([0])
  expect(worker.live()).toMatchObject({ raceId: ready.raceId, log: [], state: { config: { seed: 2 } } })
})

test('a reply counts once, and only with both IDs right', () => {
  const { worker, race } = started()
  const sent = advanceRace(race, [])
  const reply = worker.send(sent.message)
  const ignored = (view: RaceView, late: FromRaceWorker) => expect(receiveReply(view, late)).toBe(view)
  ignored(sent.race, { ...reply, requestId: reply.requestId - 1 })
  ignored(sent.race, { ...reply, raceId: reply.raceId + 1 })
  const next = receiveReply(sent.race, reply)
  expect(next.history).toHaveLength(2)
  ignored(next, reply)
})

/** A worker that has run `laps` laps with the decisions in `log`. */
function afterLaps(laps: number, log: Decision[] = [], raceConfig = config) {
  const worker = fakeWorker()
  worker.send({ raceId: 1, requestId: 0, type: 'start', config: raceConfig })
  const advance = (lap: number) =>
    worker.send({ raceId: 1, requestId: lap, type: 'advance', decisions: log.filter((call) => call.lap === lap) })
  for (let lap = 1; lap <= laps; lap++) advance(lap)
  const rewind = (toLap: number) => worker.send({ raceId: 1, requestId: 99, type: 'rewind', toLap })
  return { worker, advance, rewind }
}

test('a rewind keeps calls up to its lap and drops later ones', () => {
  const log: Decision[] = [pit(16), { lap: 17, type: 'safetyCar' }, pit(30)]
  const { worker, rewind } = afterLaps(50, log)
  const check = (toLap: number, kept: Decision[]) => {
    const { lap, cars, safetyCar, weather } = replay(config, kept, toLap)
    expect(rewind(toLap)).toEqual({ raceId: 1, requestId: 99, type: 'lap', lap, cars, safetyCar, weather })
    expect(worker.live()?.log).toEqual(kept)
  }
  check(50, log) // The current lap, so nothing changes.
  check(30, log)
  check(29, log.slice(0, 2))
  check(17, log.slice(0, 2))
  check(16, log.slice(0, 1))
  check(15, [])
  check(0, [])
})

test.each([-1, 1.5, NaN, 11])('a rewind from lap 10 to lap %f fails and changes nothing', (toLap) => {
  const { worker, rewind } = afterLaps(10, [pit(5)])
  const before = worker.live()
  expect(rewind(toLap).type).toBe('error')
  expect(worker.live()).toBe(before)
})

test('a race must start before it can rewind', () => {
  const reply = fakeWorker().send({ raceId: 1, requestId: 1, type: 'rewind', toLap: 0 })
  expect(reply).toMatchObject({ type: 'error', message: 'This race has not started' })
})

test('rewinding and making the same calls gives the same race', async () => {
  const calls = fc.uniqueArray(fc.integer({ min: 1, max: 49 }).map(pit), { selector: ({ lap }) => lap, maxLength: 4 })
  const callLap = fc.integer({ min: 1, max: 49 })
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: 100_000 }), calls, callLap, callLap, (seed, pits, safetyCarLap, toLap) => {
      const race = { ...config, seed }
      const log: Decision[] = [...possibleCalls(race, pits), { lap: safetyCarLap, type: 'safetyCar' }]
      const { worker, advance, rewind } = afterLaps(50, log, race)
      const finish = worker.live()?.state
      rewind(toLap)
      for (let lap = toLap + 1; lap <= 50; lap++) advance(lap)
      expect(worker.live()?.state).toEqual(finish)
    }),
    { numRuns: 15 },
  )
})

test('after a rewind the page keeps the laps and calls up to it, and can carry on', () => {
  const worker = fakeWorker()
  const start = startRace(undefined, config)
  let race = receiveReply(start.race, worker.send(start.message))
  const run = (decisions: Decision[] = []) => {
    const sent = advanceRace(race, decisions)
    race = deepFreeze(receiveReply(sent.race, worker.send(sent.message)))
  }
  for (let lap = 1; lap <= 20; lap++) run(lap === 5 || lap === 16 ? [pit(lap)] : [])
  const before = race
  expect(race.calls).toEqual([pit(5), pit(16)])

  const sent = rewindRace(race, 10)
  expect(rewindRace(sent.race, 5).message).toBeUndefined() // One request at a time.
  race = receiveReply(sent.race, worker.send(sent.message))
  expect(race.history).toEqual(before.history.slice(0, 11))
  expect(race.calls).toEqual([pit(5)])

  run([pit(11)])
  expect(race.history).toHaveLength(12)
  expect(race.history.at(-1)?.cars).toEqual(replay(config, [pit(5), pit(11)], 11).cars)

  // There is nothing to go back to at the current lap or later.
  for (const lap of [11, 12]) expect(rewindRace(race, lap).message).toBeUndefined()

  // A rejected call is forgotten.
  run([pit(40)])
  expect(race.error).toBeDefined()
  expect(race.calls).toEqual([pit(5), pit(11)])
})
