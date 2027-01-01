import type { RaceConfig, RaceState } from './types'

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
