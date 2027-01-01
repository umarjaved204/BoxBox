import { lapTime } from './laptime'
import type { Compound, Decision, RaceConfig, RaceState } from './types'

/** Seconds between cars on the grid. */
const GRID_GAP = 0.4

export function createRace(config: RaceConfig): RaceState {
  return {
    config,
    lap: 0,
    cars: config.drivers.map((driver, index) => ({
      id: driver.id,
      totalTime: index * GRID_GAP,
      lastLapTime: 0,
      compound: driver.startCompound,
      tyreAge: 0,
      usedCompounds: [driver.startCompound],
      pitLaps: [],
    })),
  }
}

/** The compound the player pits for this lap, if any. */
function pitCall(decisions: Decision[]): Compound | undefined {
  return decisions[0]?.compound
}

/** Runs one lap and returns the new state. `decisions` are the player's calls for that lap. */
export function step(state: RaceState, decisions: Decision[]): RaceState {
  const { config } = state
  const lap = state.lap + 1
  const newCompound = pitCall(decisions)

  const cars = state.cars.map((car) => {
    const driver = config.drivers.find((driver) => driver.id === car.id)
    if (!driver) throw new Error(`Car ${car.id} has no driver`)
    const time = lapTime(config, driver, car, lap)
    if (car.id === config.playerCar && newCompound) {
      const lastLapTime = time + config.track.pitLoss
      return {
        ...car,
        totalTime: car.totalTime + lastLapTime,
        lastLapTime,
        compound: newCompound,
        tyreAge: 0,
        usedCompounds: [...new Set([...car.usedCompounds, newCompound])],
        pitLaps: [...car.pitLaps, lap],
      }
    }
    return { ...car, totalTime: car.totalTime + time, lastLapTime: time, tyreAge: car.tyreAge + 1 }
  })

  // The sort is stable, so a tie goes to the car that was ahead.
  cars.sort((a, b) => a.totalTime - b.totalTime)
  return { config, lap, cars }
}
