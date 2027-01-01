import type { CarId, CarState } from './types'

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

/**
 * Takes the cars in running order and returns them in their order after traffic.
 * `draw` gives a car's random number from 0 up to 1 for this lap.
 *
 * 1. Cars run front to back, in the order they started the lap. Each is finished before the next.
 * 2. A car is compared with the one directly ahead, using that car's current time, including any
 *    push back. Pace advantage always uses lap times before traffic.
 * 3. After a pass, it tries the next car ahead with the same draw. It stops at the first failed
 *    pass, hold or clear gap.
 * 4. Then the cars it passed are pushed back, front to back, to keep the gap. They get no second
 *    try that lap.
 */
export function applyTraffic(
  cars: Omit<Runner, 'lapTime'>[],
  draw: (car: CarId) => number,
): Runner[] {
  const order: Runner[] = []
  for (const { car, cleanTime } of cars) {
    const runner = { car, cleanTime, lapTime: cleanTime }
    const luck = draw(car.id)
    let place = order.length
    let ahead = order[place - 1]
    while (
      ahead &&
      finish(runner) < finish(ahead) &&
      luck < passChance(ahead.cleanTime - cleanTime)
    ) {
      place -= 1
      ahead = order[place - 1]
    }
    order.splice(place, 0, runner)

    // Holds this car behind the one ahead, then pushes back the cars it passed.
    for (const behind of order.slice(place)) {
      if (ahead) keepGap(ahead, behind)
      ahead = behind
    }
  }
  return order
}
