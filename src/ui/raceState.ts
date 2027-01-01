import type { Decision, RaceConfig, RaceState } from '../engine/types'
import type { FromRaceWorker, ToRaceWorker } from '../worker/messages'

/** The race as the page knows it. */
export interface RaceView {
  raceId: number
  lastRequestId: number
  /** True from sending a request until its reply. Only one request runs at a time. */
  waiting: boolean
  /** One entry per lap, starting with the grid. Empty until the race starts. */
  history: Omit<RaceState, 'config'>[]
  error?: string
}

/** Starts a race. Replies for the previous one no longer count, even if a lap is in flight. */
export function startRace(
  previous: RaceView | undefined,
  config: RaceConfig,
): { race: RaceView; message: ToRaceWorker } {
  const raceId = (previous?.raceId ?? 0) + 1
  const requestId = (previous?.lastRequestId ?? 0) + 1
  return {
    race: { raceId, lastRequestId: requestId, waiting: true, history: [] },
    message: { raceId, requestId, type: 'start', config },
  }
}

/** Asks for the next lap. There is no message to send while another request is in flight. */
export function advanceRace(
  race: RaceView,
  decisions: Decision[],
): { race: RaceView; message?: ToRaceWorker } {
  if (race.waiting) return { race }
  const { raceId } = race
  const requestId = race.lastRequestId + 1
  return {
    race: { ...race, lastRequestId: requestId, waiting: true, error: undefined },
    message: { raceId, requestId, type: 'advance', decisions },
  }
}

/** Applies a reply, or returns the same race if the reply is not for the request in flight. */
export function receiveReply(race: RaceView, reply: FromRaceWorker): RaceView {
  const current = race.waiting && reply.raceId === race.raceId && reply.requestId === race.lastRequestId
  if (!current) return race
  if (reply.type === 'error') return { ...race, waiting: false, error: reply.message }
  const { lap, cars, safetyCar } = reply
  return { ...race, waiting: false, error: undefined, history: [...race.history, { lap, cars, safetyCar }] }
}

/** After a crash no reply will come, so the race stays waiting and only a new race can follow. */
export function crashRace(race: RaceView): RaceView {
  return { ...race, waiting: true, error: 'The race engine stopped working. Start a new race or reload the page.' }
}

/** True while there are laps left and the worker can run them. */
export function canRun(race: RaceView, laps: number): boolean {
  const lap = race.history.at(-1)?.lap
  const crashed = race.waiting && race.error !== undefined
  return lap !== undefined && lap < laps && !crashed
}

/** The lap a call made now would be for, or undefined if it is too late for one. */
export function nextCallLap(race: RaceView, laps: number): number | undefined {
  const last = race.history.at(-1)
  if (!last || !canRun(race, laps)) return undefined
  // A lap already sent to the worker can no longer be changed.
  const lap = last.lap + (race.waiting ? 2 : 1)
  return lap < laps ? lap : undefined
}

/** The same for a pit call, which a retired car cannot make. */
export function nextPitLap(race: RaceView, { track, playerCar }: RaceConfig): number | undefined {
  const player = race.history.at(-1)?.cars.find((car) => car.id === playerCar)
  return player?.retiredOnLap ? undefined : nextCallLap(race, track.laps)
}

/** The same for a manual safety car, which does nothing while one is already out. */
export function nextSafetyCarLap(race: RaceView, { track }: RaceConfig): number | undefined {
  return race.history.at(-1)?.safetyCar ? undefined : nextCallLap(race, track.laps)
}
