import type { CarState } from './types'

/** Seconds between cars on the grid, and the closest two cars can be after traffic. */
export const MIN_GAP = 0.4
/** Keeps floating-point error from holding a car that is exactly MIN_GAP behind. */
const ROUNDING = 1e-9

export interface Runner {
  car: CarState
  /** Lap time before traffic. */
  cleanTime: number
  /** Lap time after traffic. */
  lapTime: number
}

/** Chance of a pass. `advantage` is how many seconds per lap faster the attacker is before traffic. */
export function passChance(advantage: number): number {
  return Math.min(0.9, Math.max(0, 0.5 * (advantage - 0.3)))
}

function finish({ car, lapTime }: Runner): number {
  return car.totalTime + lapTime
}

function keepGap(ahead: Runner, behind: Runner): void {
  const earliest = finish(ahead) + MIN_GAP
  if (finish(behind) < earliest - ROUNDING) behind.lapTime = earliest - behind.car.totalTime
}

/** Takes the cars in running order and returns them with their times after traffic. */
export function applyTraffic(cars: Omit<Runner, 'lapTime'>[]): Runner[] {
  const order: Runner[] = []
  for (const { car, cleanTime } of cars) {
    const runner = { car, cleanTime, lapTime: cleanTime }
    const ahead = order.at(-1)
    if (ahead) keepGap(ahead, runner)
    order.push(runner)
  }
  return order
}
