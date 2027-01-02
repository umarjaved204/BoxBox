import type { Track } from '../engine/types'
import alderPark from './tracks/alder-park.json'
import bahrain from './tracks/bahrain.json'
import singapore from './tracks/singapore.json'
import spa from './tracks/spa.json'

/** Used when nobody picks a track, and by links from before there was a choice. */
export const defaultTrack: Track = alderPark

/**
 * Alder Park is fictional. For the others, pace, wear and stop cost were measured from OpenF1 data
 * (openf1.org, CC BY-NC-SA 4.0) by scripts/calibrate/circuits.py and rounded. Rain and safety car stops are chosen.
 */
export const tracks: { track: Track; about: string }[] = [
  { track: alderPark, about: 'A fictional all-rounder. One stop is usually enough, and the question is when.' },
  { track: singapore, about: 'A street circuit and the longest race here. One stop is best, but two come close.' },
  { track: bahrain, about: 'A rough surface that eats tyres. Little separates one stop from two.' },
  { track: spa, about: 'The longest lap and the most rain. Watch the forecast before you stop.' },
]
