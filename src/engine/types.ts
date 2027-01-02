/** Stable id from the config. Never a running position or an array index. */
export type CarId = number

export type Compound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet'

export type TrackCondition = 'dry' | 'damp' | 'wet'

export interface TyreParams {
  /** Seconds per lap slower, when new, than a new soft on a dry track. */
  offset: Record<TrackCondition, number>
  /** Seconds added per lap of tyre age. */
  linear: number
  /** Tyre age in laps after which wear speeds up. */
  cliff: number
}

export interface Track {
  id: string
  name: string
  laps: number
  basePace: number
  wearFactor: number
  pitLoss: number
  /** Pit loss on a lap run behind the safety car. */
  safetyCarPitLoss: number
  /** Chance per lap that a rain front appears while the track is dry. */
  rainChance: number
}

export interface Driver {
  id: CarId
  name: string
  team: string
  /** Seconds per lap slower than base pace. */
  pace: number
  /** Seconds of tyre wear per lap at which a rival pits. */
  wearLimit: number
  startCompound: Compound
}

export interface RaceConfig {
  /** A 32-bit integer. */
  seed: number
  playerCar: CarId
  track: Track
  tyres: Record<Compound, TyreParams>
  /** In grid order. */
  drivers: Driver[]
}

export interface CarState {
  id: CarId
  /** Seconds since the start. Lower is ahead. */
  totalTime: number
  lastLapTime: number
  compound: Compound
  tyreAge: number
  usedCompounds: Compound[]
  pitLaps: number[]
  /** The lap it retired on and did not complete. Missing while the car is running. */
  retiredOnLap?: number
}

export interface SafetyCar {
  /** Laps run behind it so far. */
  lapsRun: number
}

/** What everyone can see now. It never says what the weather will really do. */
export interface Weather {
  /** The track on the next lap. */
  track: TrackCondition
  raining: boolean
  /** Laps until a rain front is expected, or null without one. It can be late or miss, but is never early. */
  front: number | null
}

export interface RaceState {
  config: RaceConfig
  /** Laps completed. 0 is the grid. */
  lap: number
  /** In running order, then retired cars, latest first. */
  cars: CarState[]
  /** Whether the safety car is out on the next lap. Never says when it will leave. */
  safetyCar: SafetyCar | null
  weather: Weather
}

/** A safety car called on a lap comes out on the next one. */
export type Decision = { lap: number; type: 'pit'; compound: Compound } | { lap: number; type: 'safetyCar' }
