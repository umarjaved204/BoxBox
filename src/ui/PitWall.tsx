import { useCallback, useRef, useState } from 'react'
import { COMPOUND_PENALTY } from '../engine/step'
import { needsSecondCompound } from '../engine/tyres'
import type { Compound, Track } from '../engine/types'
import { GapChart } from './GapChart'
import { NewRaceDialog } from './NewRaceDialog'
import { PitCall } from './PitCall'
import { PredictionPanel } from './PredictionPanel'
import { SPEEDS, type RunnerView, type Speed } from './raceRunner'
import { canRun, hasCrashed, nextPitLap, nextSafetyCarLap } from './raceState'
import { SafetyCar } from './SafetyCar'
import { useSpaceKey } from './spaceKey'
import { TimingTower } from './TimingTower'
import { Weather } from './Weather'

const tabs = ['Tower', 'Chart'] as const

interface Props {
  view: RunnerView
  /** What is wrong with the page address. */
  addressProblems?: string[]
  onNextLap: () => void
  onPlaying: (playing: boolean) => void
  onSpeed: (speed: Speed) => void
  onCall: (compound?: Compound) => void
  onSafetyCarCall: (called: boolean) => void
  onRewind: (lap: number) => void
  onPredict: () => void
  onCancelPrediction: () => void
  onNewRace: (track: Track, seed?: number) => void
}

export function PitWall({
  view,
  addressProblems = [],
  onNextLap,
  onPlaying,
  onSpeed,
  onCall,
  onSafetyCarCall,
  onRewind,
  onPredict,
  onCancelPrediction,
  onNewRace,
}: Props) {
  const { config, race, playing, speed, call, safetyCarCall = false, prediction } = view
  const { track, drivers, playerCar, seed } = config
  const now = race.history.at(-1)
  const finished = now?.lap === track.laps
  const ready = canRun(race, track.laps)
  const player = now?.cars.find((car) => car.id === playerCar)
  const outOn = player?.retiredOnLap
  const position = now && (outOn ? 'Out' : `P${now.cars.findIndex((car) => car.id === playerCar) + 1} of ${drivers.length}`)

  const [tab, setTab] = useState<(typeof tabs)[number]>('Tower')
  // The car ahead on the grid, which is the first one to undercut. From pole, the car behind.
  const grid = drivers.findIndex(({ id }) => id === playerCar)
  const [rival, setRival] = useState(() => (drivers[grid - 1] ?? drivers[grid + 1])?.id ?? playerCar)

  const controls = useRef<HTMLElement>(null)
  const toggle = useCallback(() => onPlaying(!playing), [onPlaying, playing])
  useSpaceKey(ready, toggle)

  // Screen readers read this out when it changes, so it stays the same while laps are playing.
  let status = race.error ? 'Race not started' : 'Starting the race'
  if (now) status = playing ? 'Playing' : `Lap ${now.lap} of ${track.laps}, you are ${outOn ? 'out' : position}`
  if (player && finished) {
    status = outOn ? `Finished: you retired on lap ${outOn}` : `Finished: you are ${position}`
    if (!outOn && needsSecondCompound(player.usedCompounds)) {
      status += `, with a ${COMPOUND_PENALTY} s penalty for using only one compound`
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-panel px-4 py-3">
        <div>
          <h1 className="font-display text-3xl leading-none uppercase">BoxBox</h1>
          <p className="mt-1 text-sm text-muted">Unofficial race strategy sandbox</p>
        </div>
        <p className="text-sm text-muted">
          {track.name}, seed <span className="font-mono text-ink">{seed}</span>
        </p>
        <div className="flex items-center gap-4">
          {/* A new tab, because leaving this page would lose the race. */}
          <a href="/#how-it-works" target="_blank" className="text-sm underline underline-offset-4">
            How it works<span className="sr-only"> (opens a new tab)</span>
          </a>
          <NewRaceDialog
            current={track}
            onOpen={() => onPlaying(false)}
            onStart={(newTrack, newSeed) => {
              onNewRace(newTrack, newSeed)
              // Otherwise focus returns to New race, and Space would open the dialog again.
              controls.current?.focus()
            }}
          />
        </div>
      </header>
      <section
        ref={controls}
        tabIndex={-1}
        aria-label="Race controls"
        className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-line bg-panel px-4 py-2 outline-none"
      >
        <p className="flex gap-3 font-semibold sm:gap-4 sm:text-lg">
          <span>
            Lap {now?.lap ?? '-'} / {track.laps}
          </span>
          <span>{position}</span>
        </p>
        <fieldset className="flex rounded border border-line md:hidden">
          <legend className="sr-only">View</legend>
          {tabs.map((option) => (
            <label
              key={option}
              className="relative cursor-pointer rounded px-2.5 py-1 text-sm text-muted has-checked:bg-line has-checked:text-ink has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="view"
                className="sr-only"
                checked={tab === option}
                onChange={() => setTab(option)}
              />
              {option}
            </label>
          ))}
        </fieldset>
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
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-2 p-2 pb-0 md:gap-4 md:p-4 md:pb-0 xl:pb-4">
        <p role="status" className={now && !finished ? 'sr-only' : 'px-2 text-lg font-semibold'}>
          {status}
        </p>
        {now && ready && <Weather track={track} lap={now.lap} weather={now.weather} />}
        {now && ready && (
          <SafetyCar
            track={track}
            out={now.safetyCar !== null}
            lap={nextSafetyCarLap(race, config)}
            called={safetyCarCall}
            onCall={onSafetyCarCall}
          />
        )}
        {outOn && !finished && (
          <p role="alert" className="rounded border border-alert p-3 text-alert">
            Your car retired on lap {outOn}. You can watch the rest of the race or start a new one.
          </p>
        )}
        {race.error && (
          <p role="alert" className="rounded border border-alert p-3 text-alert">
            {race.error}
          </p>
        )}
        {addressProblems.map((problem) => (
          <p key={problem} role="alert" className="rounded border border-medium p-3 text-medium">
            {problem}
          </p>
        ))}
        {now && (
          <div className="flex flex-1 flex-col gap-2 md:gap-4 xl:grid xl:grid-cols-2 xl:items-start">
            <div className={tab === 'Tower' ? '' : 'max-md:hidden'}>
              <TimingTower config={config} lap={now.lap} cars={now.cars} />
            </div>
            {/* Below xl this box is ignored, so the pit call can stick to the bottom of the whole page.
                From xl the prediction goes under the pit call, so the calls stay in sight. */}
            <div className="contents xl:sticky xl:top-18 xl:flex xl:flex-col">
              <div className={tab === 'Chart' ? '' : 'max-md:hidden'}>
                {/* The key makes a new race forget the lap picked in the old one. */}
                <GapChart
                  key={race.raceId}
                  config={config}
                  history={race.history}
                  rival={rival}
                  onRival={setRival}
                  compare={race.kept && { before: race.kept, calls: race.calls }}
                  rewind={
                    hasCrashed(race)
                      ? undefined
                      : {
                          calls: race.calls,
                          onRewind: (lap) => {
                            onRewind(lap)
                            controls.current?.focus() // The button that had focus is gone.
                          },
                        }
                  }
                />
              </div>
              {((ready && !outOn) || prediction) && (
                <PredictionPanel
                  prediction={prediction}
                  config={config}
                  lap={now.lap}
                  hideChart={tab !== 'Chart'}
                  open={ready && !outOn}
                  onPredict={onPredict}
                  onCancel={onCancelPrediction}
                />
              )}
              {ready && !outOn && (
                <PitCall
                  config={config}
                  cars={now.cars}
                  safetyCar={now.safetyCar}
                  lap={nextPitLap(race, config)}
                  call={call}
                  onCall={onCall}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
