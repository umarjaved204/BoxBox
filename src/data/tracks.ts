import type { Track } from '../engine/types'
import alderPark from './tracks/alder-park.json'
import cinderFlats from './tracks/cinder-flats.json'
import greywater from './tracks/greywater.json'
import portSella from './tracks/port-sella.json'

/** Used when nobody picks a track, and by links from before there was a choice. */
export const defaultTrack: Track = alderPark

export const tracks: { track: Track; about: string }[] = [
  { track: alderPark, about: 'The all-rounder. One stop is usually enough, and the question is when.' },
  { track: portSella, about: 'A short street lap. Tyres last, but stops are slow, so one or two can work.' },
  { track: cinderFlats, about: 'A rough surface that eats tyres, with a quick pit lane. Plan for two stops.' },
  { track: greywater, about: 'A long lap and the most rain. Watch the forecast before you stop.' },
]
