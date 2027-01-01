import { useCallback, useRef } from 'react'
import { COMPOUND_PENALTY } from '../engine/step'
import type { Compound } from '../engine/types'
import { NewRaceDialog } from './NewRaceDialog'
import { PitCall } from './PitCall'
import { SPEEDS, type RunnerView, type Speed } from './raceRunner'
import { canRun, nextPitLap } from './raceState'
import { useSpaceKey } from './spaceKey'
import { TimingTower } from './TimingTower'

interface Props {
  view: RunnerView
  seedProblem?: string
  onNextLap: () => void
  onPlaying: (playing: boolean) => void
  onSpeed: (speed: Speed) => void
  onCall: (compound?: Compound) => void
  onNewRace: (seed?: number) => void
}

export function PitWall({ view, seedProblem, onNextLap, onPlaying, onSpeed, onCall, onNewRace }: Props) {
  const { config, race, playing, speed, call } = view
  const { track, drivers, playerCar, seed } = config
  const now = race.history.at(-1)
  const finished = now?.lap === track.laps
  const ready = canRun(race, track.laps)
  const position = now && `P${now.cars.findIndex((car) => car.id === playerCar) + 1} of ${drivers.length}`

  const controls = useRef<HTMLElement>(null)
  const toggle = useCallback(() => onPlaying(!playing), [onPlaying, playing])
  useSpaceKey(ready, toggle)

  // Screen readers read this out when it changes, so it stays the same while laps are playing.
  let status = race.error ? 'Race not started' : 'Starting the race'
  if (now) status = playing ? 'Playing' : `Lap ${now.lap} of ${track.laps}, you are ${position}`
  if (now && finished) {
    status = `Finished: you are ${position}`
    if (now.cars.some((car) => car.id === playerCar && car.usedCompounds.length < 2)) {
      status += `, with a ${COMPOUND_PENALTY} s penalty for using only one compound`
    }
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-panel px-4 py-3">
        <div>
          <h1 className="font-display text-3xl leading-none uppercase">BoxBox</h1>
          <p className="mt-1 text-sm text-muted">Unofficial race strategy sandbox</p>
        </div>
        <p className="text-sm text-muted">
          {track.name}, seed <span className="font-mono text-ink">{seed}</span>
        </p>
        <NewRaceDialog
          onOpen={() => onPlaying(false)}
          onStart={(newSeed) => {
            onNewRace(newSeed)
            // Otherwise focus returns to New race, and Space would open the dialog again.
            controls.current?.focus()
          }}
        />
      </header>
      <section
        ref={controls}
        tabIndex={-1}
        aria-label="Race controls"
        className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line bg-panel px-4 py-2 outline-none"
      >
        <p className="flex gap-4 text-lg font-semibold">
          <span>
            Lap {now?.lap ?? '-'} / {track.laps}
          </span>
          <span>{position}</span>
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="w-20 rounded bg-accent py-2 font-semibold text-white hover:brightness-90 disabled:opacity-50"
            disabled={!ready}
            onClick={toggle}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <fieldset className="flex rounded border border-line">
            <legend className="sr-only">Speed</legend>
            {SPEEDS.map((option) => (
              <label
                key={option}
                className="relative cursor-pointer rounded px-3 py-2 font-mono text-muted has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2"
              >
                <input
                  type="radio"
                  name="speed"
                  className="sr-only"
                  checked={speed === option}
                  onChange={() => onSpeed(option)}
                />
                {option}x
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="rounded border border-line px-3 py-2 font-semibold hover:bg-line disabled:opacity-50"
            disabled={!ready || playing}
            onClick={onNextLap}
          >
            Next lap
          </button>
        </div>
      </section>
      <main className="mx-auto max-w-6xl space-y-4 p-2 md:p-4">
        <p role="status" className={now && !finished ? 'sr-only' : 'px-2 text-lg font-semibold'}>
          {status}
        </p>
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
      {now && ready && (
        <PitCall
          config={config}
          cars={now.cars}
          lap={nextPitLap(race, track.laps)}
          call={call}
          onCall={onCall}
        />
      )}
    </>
  )
}
