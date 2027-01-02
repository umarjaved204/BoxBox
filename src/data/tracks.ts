import type { Track } from '../engine/types'
import abuDhabi from './tracks/abu-dhabi.json'
import alderPark from './tracks/alder-park.json'
import austin from './tracks/austin.json'
import bahrain from './tracks/bahrain.json'
import jeddah from './tracks/jeddah.json'
import melbourne from './tracks/melbourne.json'
import miami from './tracks/miami.json'
import monza from './tracks/monza.json'
import silverstone from './tracks/silverstone.json'
import singapore from './tracks/singapore.json'
import spa from './tracks/spa.json'
import suzuka from './tracks/suzuka.json'

/** Used when nobody picks a track, and by links from before there was a choice. */
export const defaultTrack: Track = alderPark

/**
 * The fictional Alder Park, then real circuits by name. For those, pace, wear and stop cost were measured from
 * OpenF1 data (openf1.org, CC BY-NC-SA 4.0) by scripts/calibrate/circuits.py and rounded. Rain and safety car
 * stops are chosen.
 */
export const tracks: { track: Track; about: string }[] = [
  { track: alderPark, about: 'A fictional all-rounder. One stop is usually enough, and the question is when.' },
  { track: abuDhabi, about: 'High wear and very little rain. One stop is best on paper, but rivals usually make two.' },
  { track: austin, about: 'Medium wear. Start on softs and stop once, or push harder and stop twice.' },
  { track: bahrain, about: 'A rough surface that eats tyres. Little separates one stop from two.' },
  { track: jeddah, about: 'The lowest tyre wear here. One stop is clearly best, so timing is everything.' },
  { track: melbourne, about: 'Low wear and a quick stop. One stop and two come out level.' },
  { track: miami, about: 'Low wear and a quick stop, with a little more to gain from a single one.' },
  { track: monza, about: 'The slowest pit stop here. A second one has to earn a lot of time back.' },
  { track: silverstone, about: 'Low wear and changeable weather. Softs then mediums can be enough.' },
  { track: singapore, about: 'A street circuit and the longest race here. One stop is best, but two come close.' },
  { track: spa, about: 'The longest lap and the most rain. Watch the forecast before you stop.' },
  { track: suzuka, about: 'The highest tyre wear here. Cars that start on softs usually stop by lap 10.' },
]
