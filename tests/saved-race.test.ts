import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision } from '../src/engine/types'

// If this fails, the same seed and log now give a different race. Find the rule or value that
// changed first. Update the snapshot only when that change was intended, never to make it pass.
test('a saved race never changes', () => {
  const dryTrack = { ...track, rainChance: 0 }
  const log: Decision[] = [
    { lap: 16, type: 'pit', compound: 'medium' },
    { lap: 36, type: 'pit', compound: 'soft' },
  ]
  const { lap, cars } = replay({ seed: 2026, playerCar: 5, track: dryTrack, tyres, drivers }, log, track.laps)
  expect({ lap, cars }).toMatchSnapshot()
})

test('a saved race in the rain never changes', () => {
  // The track is damp from lap 12 and wet from lap 14. The rain stops before lap 21.
  const log: Decision[] = [
    { lap: 11, type: 'pit', compound: 'intermediate' },
    { lap: 14, type: 'pit', compound: 'wet' },
    { lap: 30, type: 'pit', compound: 'medium' },
  ]
  const { lap, cars } = replay({ seed: 9, playerCar: 5, track, tyres, drivers }, log, track.laps)
  expect({ lap, cars }).toMatchSnapshot()
})
