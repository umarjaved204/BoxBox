import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision, RaceConfig } from '../src/engine/types'
import { advanceRace, receiveReply, startRace, type RaceView } from '../src/ui/raceState'
import type { FromRaceWorker, ToRaceWorker } from '../src/worker/messages'
import { handleMessage, type LiveRace } from '../src/worker/race'
import { deepFreeze } from './freeze'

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
