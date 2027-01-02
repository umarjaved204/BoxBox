import type { Purpose } from './rng'
import type { Weather } from './types'

/** A new front is this many laps away at least, and up to `FRONT_RANGE - 1` more. */
const FRONT_MIN = 3
const FRONT_RANGE = 6
/** Chance per lap that a front vanishes. */
const MISS_CHANCE = 0.04
/** Chance per lap that a front stands still. */
const LATE_CHANCE = 0.25
/** Chance that rain stops, per lap. */
const RAIN_END_CHANCE = 0.12
/** Chance per lap that rain turns a damp track wet. */
const WETTER_CHANCE = 0.25
/** Chance per lap that a track dries one step once the rain has stopped. */
const DRIER_CHANCE = 0.3

/**
 * The weather for the next lap. `draw` gives the lap's random number from 0 up to 1 for a purpose.
 * Depends on nothing the player can do.
 */
export function nextWeather(
  { track, raining, front }: Weather,
  rainChance: number,
  draw: (purpose: Purpose) => number,
): Weather {
  if (raining) {
    if (draw('rainEnd') < RAIN_END_CHANCE) return { track, raining: false, front: null }
    const wetter = track === 'wet' || draw('trackChange') < WETTER_CHANCE
    return { track: wetter ? 'wet' : 'damp', raining, front: null }
  }
  if (track !== 'dry') {
    if (draw('trackChange') >= DRIER_CHANCE) return { track, raining, front }
    return { track: track === 'wet' ? 'damp' : 'dry', raining, front }
  }
  if (front === null) {
    const appears = draw('front') < rainChance
    // `| 0` rounds down.
    return { track, raining, front: appears ? FRONT_MIN + ((draw('frontDistance') * FRONT_RANGE) | 0) : null }
  }
  const luck = draw('frontMove')
  if (luck < MISS_CHANCE) return { track, raining, front: null }
  if (luck < MISS_CHANCE + LATE_CHANCE) return { track, raining, front }
  if (front === 1) return { track: 'damp', raining: true, front: null }
  return { track, raining, front: front - 1 }
}

/**
 * The chance that a front brings rain before the finish, from 0 up to 1.
 * `lapsLeft` counts the laps after the next one, because the next lap is already sure to be dry.
 */
export function rainLikelihood(front: number, lapsLeft: number): number {
  // Rain that is `late` laps late took `front` laps that came closer and `late` that stood still.
  let chance = 1
  for (let lap = 0; lap < front; lap++) chance *= 1 - MISS_CHANCE - LATE_CHANCE
  let total = 0
  for (let late = 0; front + late <= lapsLeft; late++) {
    total += chance
    chance *= (LATE_CHANCE * (front + late)) / (late + 1)
  }
  return total
}
