import { COMPOUND_PENALTY } from '../engine/step'
import type { RaceConfig } from '../engine/types'
import type { RaceView } from './raceState'
import { TimingTower } from './TimingTower'

interface Props {
  config: RaceConfig
  race: RaceView
  seedProblem?: string
  onNextLap: () => void
}

export function PitWall({ config, race, seedProblem, onNextLap }: Props) {
  const { track, drivers, playerCar, seed } = config
  const now = race.history.at(-1)
  const finished = now?.lap === track.laps
  // No reply will come after a crash, so the button could do nothing.
  const stopped = race.waiting && race.error !== undefined

  let status = race.error ? 'Race not started' : 'Starting the race'
  if (now) status = `Lap ${now.lap} / ${track.laps}`
  if (now && finished) {
    const position = now.cars.findIndex((car) => car.id === playerCar) + 1
    status = `Finished: you are P${position} of ${drivers.length}`
    if (now.cars.some((car) => car.id === playerCar && car.usedCompounds.length < 2)) {
      status += `, with a ${COMPOUND_PENALTY} s penalty for using only one compound`
    }
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-panel px-4 py-3">
        <div>
          <h1 className="font-display text-3xl leading-none uppercase">BoxBox</h1>
          <p className="mt-1 text-sm text-muted">Unofficial race strategy sandbox</p>
        </div>
        <p className="text-sm text-muted">
          {track.name}, seed <span className="font-mono text-ink">{seed}</span>
        </p>
        <p role="status" className="text-lg font-semibold">
          {status}
        </p>
        <button
          type="button"
          className="rounded bg-accent px-4 py-2 font-semibold text-white hover:brightness-90 disabled:opacity-50"
          disabled={!now || finished || stopped}
          onClick={onNextLap}
        >
          Next lap
        </button>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 p-4">
        {race.error && (
          <p role="alert" className="rounded border border-alert p-3 text-alert">
            {race.error}
          </p>
        )}
        {seedProblem && (
          <p role="alert" className="rounded border border-medium p-3 text-medium">
            {seedProblem}
          </p>
        )}
        {now && <TimingTower config={config} lap={now.lap} cars={now.cars} />}
      </main>
    </>
  )
}
