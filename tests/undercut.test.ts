import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import type { RaceConfig } from '../src/engine/types'

const config: RaceConfig = { seed: 297, playerCar: 11, track, tyres, drivers }
const HADDIX = 10

/** Seconds from Haddix to the player after `lap`, if the player boxes for hards on `boxLap`. Above 0 is behind. */
function gapToHaddix(boxLap: number, lap: number) {
  const { cars } = replay(config, [{ lap: boxLap, type: 'pit', compound: 'hard' }], lap)
  const player = cars.find(({ id }) => id === config.playerCar)
  const haddix = cars.find(({ id }) => id === HADDIX)
  if (!player || !haddix) throw new Error('A car is missing')
  return { gap: player.totalTime - haddix.totalTime, haddixStops: haddix.pitLaps }
}

test.each([
  ['works', 16, 18],
  ['fails', 17, 19],
])('an undercut %s when the player boxes on lap %i', (result, boxLap, checkLap) => {
  // The player starts just behind, and Haddix answers one lap later.
  const before = gapToHaddix(boxLap, boxLap - 1)
  expect(before.gap).toBeGreaterThan(0)
  expect(before.gap).toBeLessThan(1)
  expect(before.haddixStops).toEqual([])

  const after = gapToHaddix(boxLap, checkLap)
  expect(after.haddixStops).toEqual([boxLap + 1])
  expect(after.gap < 0).toBe(result === 'works')
})

test('nothing else decides the example: no rain or forecast, safety car or retirement', () => {
  for (let lap = 0; lap <= track.laps; lap++) {
    const { weather, safetyCar, cars } = replay(config, [], lap)
    expect(weather).toEqual({ track: 'dry', raining: false, front: null })
    expect(safetyCar).toBeNull()
    expect(cars.filter((car) => car.retiredOnLap)).toEqual([])
  }
})
