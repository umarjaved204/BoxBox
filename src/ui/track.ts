import { defaultTrack, tracks } from '../data/tracks'
import type { Track } from '../engine/types'

/** Reads `?track=` from the page address. Without a known one, uses the default track. */
export function chooseTrack(search: string): { track: Track; problem?: string } {
  const id = new URLSearchParams(search).get('track')
  if (id === null) return { track: defaultTrack }
  const found = tracks.find(({ track }) => track.id === id)
  if (found) return { track: found.track }
  return {
    track: defaultTrack,
    problem: `There is no track with the name in the address, so this race is at ${defaultTrack.name}.`,
  }
}

/** What matters for strategy, in one line. */
export function trackFacts({ laps, pitLoss, wearFactor, rainChance }: Track): string {
  const wear = wearFactor < 0.9 ? 'low' : wearFactor < 1.3 ? 'medium' : 'high'
  const rain = rainChance < 0.01 ? 'little' : rainChance < 0.02 ? 'some' : 'a lot of'
  return `${laps} laps, ${pitLoss} s per stop, ${wear} tyre wear, ${rain} rain`
}
