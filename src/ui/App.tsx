import { useState } from 'react'
import { drivers } from '../data/drivers'
import { defaultTrack } from '../data/tracks'
import tyres from '../data/tyres.json'
import type { RaceConfig, Track } from '../engine/types'
import { PitWall } from './PitWall'
import { chooseSeed, randomSeed } from './seed'
import { chooseTrack } from './track'
import { useRace } from './useRace'

/** Car 11 starts mid-grid and has the most useful undercut chances (decision 29). */
export const raceConfig = (seed: number, track: Track): RaceConfig => ({ seed, playerCar: 11, track, tyres, drivers })

/** `search` is the query part of the page address, such as `?track=greywater&seed=42`. */
export function App({ search }: { search: string }) {
  const [first] = useState(() => ({ seed: chooseSeed(search), track: chooseTrack(search) }))
  const [problems, setProblems] = useState([first.track.problem, first.seed.problem])
  const { view, runner } = useRace(raceConfig(first.seed.seed, first.track.track))

  function newRace(track: Track, seed?: number) {
    // Only a chosen seed goes in the address, so reloading after a random race gives another one.
    const url = new URL(window.location.href)
    if (seed === undefined) url.searchParams.delete('seed')
    else url.searchParams.set('seed', String(seed))
    if (track.id === defaultTrack.id) url.searchParams.delete('track')
    else url.searchParams.set('track', track.id)
    url.hash = 'race' // Without a seed, only this keeps the address on the race.
    window.history.replaceState(null, '', url)
    setProblems([])
    runner.start(raceConfig(seed ?? randomSeed(), track))
  }

  return (
    <PitWall
      view={view}
      addressProblems={problems.filter((problem) => problem !== undefined)}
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
