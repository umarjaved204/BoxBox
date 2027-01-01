import type { CarId, CarState } from '../engine/types'

/**
 * Roughly where a car would rejoin if it stopped now and nobody else did.
 * Uses only the current gaps, so it gives nothing away about the rest of the race.
 */
export function rejoin(cars: CarState[], id: CarId, pitLoss: number): { position: number; behind?: CarId } {
  const car = cars.find((car) => car.id === id)
  if (!car) throw new Error(`Car ${id} is not in the race`)
  const ahead = cars.filter(
    (other) => other.id !== id && !other.retiredOnLap && other.totalTime <= car.totalTime + pitLoss,
  )
  return { position: ahead.length + 1, behind: ahead.at(-1)?.id }
}
