import { tyreWear } from './tyres'
import type { CarState, Driver, RaceConfig } from './types'

const FUEL_PER_LAP = 0.032

/** Lap time before traffic. `lap` is the lap being driven, starting from 1. */
export function lapTime(
  { track, tyres }: RaceConfig,
  driver: Driver,
  car: Pick<CarState, 'compound' | 'tyreAge'>,
  lap: number,
): number {
  const tyre = tyres[car.compound]
  return (
    track.basePace +
    driver.pace +
    tyre.offset +
    tyreWear(tyre, car.tyreAge, track.wearFactor) +
    FUEL_PER_LAP * (track.laps - lap)
  )
}
