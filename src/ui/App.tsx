import { useState } from 'react'
import { drivers } from '../data/drivers'
import track from '../data/tracks/alder-park.json'
import tyres from '../data/tyres.json'
import type { RaceConfig } from '../engine/types'
import { PitWall } from './PitWall'
import { chooseSeed, randomSeed } from './seed'
import { useRace } from './useRace'

/** Car 11 starts mid-grid and has the most useful undercut chances (decision 29). */
export const raceConfig = (seed: number): RaceConfig => ({ seed, playerCar: 11, track, tyres, drivers })

/** `search` is the query part of the page address, such as `?seed=42`. */
export function App({ search }: { search: string }) {
  const [first] = useState(() => chooseSeed(search))
  const [seedProblem, setSeedProblem] = useState(first.problem)
  const { view, runner } = useRace(raceConfig(first.seed))

  function newRace(seed?: number) {
    // Only a chosen seed goes in the address, so reloading after a random race gives another one.
    const url = new URL(window.location.href)
    if (seed === undefined) url.searchParams.delete('seed')
    else url.searchParams.set('seed', String(seed))
    url.hash = 'race' // Without a seed, only this keeps the address on the race.
    window.history.replaceState(null, '', url)
    setSeedProblem(undefined)
    runner.start(raceConfig(seed ?? randomSeed()))
  }

  return (
    <PitWall
      view={view}
      seedProblem={seedProblem}
      onNextLap={() => runner.advance()}
      onPlaying={runner.setPlaying}
      onSpeed={runner.setSpeed}
      onCall={runner.setCall}
      onSafetyCarCall={runner.setSafetyCarCall}
      onRewind={runner.rewind}
      onPredict={runner.predict}
      onCancelPrediction={runner.cancelPrediction}
      onNewRace={newRace}
    />
  )
}
