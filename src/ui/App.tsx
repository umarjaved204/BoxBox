import { useState } from 'react'
import { drivers } from '../data/drivers'
import track from '../data/tracks/alder-park.json'
import tyres from '../data/tyres.json'
import type { RaceConfig } from '../engine/types'
import { PitWall } from './PitWall'
import { chooseSeed } from './seed'
import { useRace } from './useRace'

/** `search` is the query part of the page address, such as `?seed=42`. */
export function App({ search }: { search: string }) {
  const [{ seed, problem }] = useState(() => chooseSeed(search))
  // Car 11 starts mid-grid and has the most useful undercut chances (decision 29).
  const [config] = useState<RaceConfig>(() => ({ seed, playerCar: 11, track, tyres, drivers }))
  const { race, advance } = useRace(config)

  return <PitWall config={config} race={race} seedProblem={problem} onNextLap={() => advance([])} />
}
