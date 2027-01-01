import { MIN_GAP, type Runner } from './traffic'
import type { RaceState, SafetyCar, Track } from './types'

/** Seconds per lap the leader loses behind the safety car. */
const SLOWER = 40
/** Share of its gap a car keeps on each lap after the first. */
const GAP_KEPT = 0.3
/** Laps before the safety car may leave. */
const MIN_LAPS = 3
/** Chance that it leaves at the end of a lap, from then on. */
const END_CHANCE = 0.5
/** Tyre age added by a lap behind the safety car. A normal lap adds 1. */
export const SAFETY_CAR_WEAR = 0.5

/** Seconds a stop costs on the next lap. */
export function pitLoss({ config: { track }, safetyCar }: Pick<RaceState, 'config' | 'safetyCar'>): number {
  return safetyCar ? track.safetyCarPitLoss : track.pitLoss
}

/**
 * Runs a lap behind the safety car. Takes the cars in running order, and nobody passes.
 * Gaps hold on the first lap, so a cheap stop then is worth it. After that they close up, but no car
 * laps faster than its own pace to catch the pack.
 */
export function followSafetyCar(
  cars: Omit<Runner, 'lapTime'>[],
  track: Track,
  { lapsRun }: SafetyCar,
): Runner[] {
  const kept = lapsRun === 0 ? 1 : GAP_KEPT
  let ahead: Runner | undefined
  return cars.map(({ car, cleanTime }) => {
    let target = track.basePace + SLOWER
    if (ahead) {
      const gap = Math.max(MIN_GAP, (car.totalTime - ahead.car.totalTime) * kept)
      target = ahead.car.totalTime + ahead.lapTime + gap - car.totalTime
    }
    ahead = { car, cleanTime, lapTime: Math.max(cleanTime, target) }
    return ahead
  })
}

/** The safety car for the next lap. A trigger while it is out does nothing. `luck` is from 0 up to 1. */
export function nextSafetyCar(now: SafetyCar | null, triggered: boolean, luck: number): SafetyCar | null {
  if (!now) return triggered ? { lapsRun: 0 } : null
  const lapsRun = now.lapsRun + 1
  return lapsRun >= MIN_LAPS && luck < END_CHANCE ? null : { lapsRun }
}
