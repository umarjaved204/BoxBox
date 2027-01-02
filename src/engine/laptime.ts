import { random } from './rng'
import { tyreWear } from './tyres'
import type { CarId, CarState, Driver, RaceConfig, TrackCondition } from './types'

const FUEL_PER_LAP = 0.032
const NOISE = 0.4

/** Random variation of up to 0.4 s either way. Small values are the most likely. */
export function lapNoise(seed: number, lap: number, car: CarId): number {
  return (random(seed, lap, car, 'noiseA') + random(seed, lap, car, 'noiseB') - 1) * NOISE
}

/** Lap time before traffic. `lap` is the lap being driven, starting from 1. */
export function lapTime(
  { seed, track, tyres }: RaceConfig,
  driver: Driver,
  car: Pick<CarState, 'compound' | 'tyreAge'>,
  lap: number,
  condition: TrackCondition,
): number {
  const tyre = tyres[car.compound]
  return (
    track.basePace +
    driver.pace +
    tyre.offset[condition] +
    tyreWear(tyre, car.tyreAge, track.wearFactor) +
    FUEL_PER_LAP * (track.laps - lap) +
    lapNoise(seed, lap, driver.id)
  )
}
