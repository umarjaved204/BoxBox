import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { Decision } from '../src/engine/types'

// If this fails, the same seed and log now give a different race. Find the rule or value that
// changed first. Update the snapshot only when that change was intended, never to make it pass.
test('a saved race never changes', () => {
  const log: Decision[] = [
    { lap: 16, type: 'pit', compound: 'medium' },
    { lap: 36, type: 'pit', compound: 'soft' },
  ]
  const { lap, cars } = replay({ seed: 2026, playerCar: 5, track, tyres, drivers }, log, track.laps)
  expect({ lap, cars }).toMatchSnapshot()
})
