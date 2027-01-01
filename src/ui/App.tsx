import { drivers } from '../data/drivers'
import track from '../data/tracks/alder-park.json'
import tyres from '../data/tyres.json'
import type { RaceConfig } from '../engine/types'
import { useRace } from './useRace'

/** Car 11 starts mid-grid and has the most useful undercut chances (decision 29). */
const config: RaceConfig = { seed: 1, playerCar: 11, track, tyres, drivers }

export function App() {
  const { race, advance } = useRace(config)
  const lap = race.history.at(-1)?.lap

  return (
    <main className="p-6">
      <h1 className="text-3xl font-bold">BoxBox</h1>
      <p>Unofficial race strategy sandbox</p>
      <p role="status">{lap === undefined ? 'Starting the race' : `Lap ${lap} of ${track.laps}`}</p>
      <button
        type="button"
        className="border px-4 py-2 disabled:opacity-50"
        disabled={lap === undefined || lap === track.laps}
        onClick={() => advance([])}
      >
        Next lap
      </button>
      {race.error && <p role="alert">{race.error}</p>}
    </main>
  )
}
