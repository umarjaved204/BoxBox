import { followSafetyCar } from '../engine/safetycar'
import type { CarId, CarState, SafetyCar, Track } from '../engine/types'

/** The running cars as they would be after the next lap behind the safety car, before any stops. */
export function closeUp(cars: CarState[], track: Track, safetyCar: SafetyCar): CarState[] {
  const running = cars.filter((car) => !car.retiredOnLap)
  // Base pace is close enough here, and keeps the real lap times to come out of the estimate.
  const runners = running.map((car) => ({ car, cleanTime: track.basePace }))
  return followSafetyCar(runners, track, safetyCar).map(({ car, lapTime }) => ({
    ...car,
    totalTime: car.totalTime + lapTime,
  }))
}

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
