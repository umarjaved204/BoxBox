import * as fc from 'fast-check'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import { tracks } from '../src/data/tracks'
import tyres from '../src/data/tyres.json'
import { replay } from '../src/engine/replay'
import { createRace, step } from '../src/engine/step'
import type { Compound, Decision, RaceConfig } from '../src/engine/types'
import { possibleCalls } from './possible-calls'

const seeds = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 })
const compound = fc.constantFrom<Compound>('soft', 'medium', 'hard', 'intermediate', 'wet')

test.each(tracks)('at $track.name races reach the finish, and a rewind changes nothing', async ({ track }) => {
  const calls = fc.uniqueArray(
    fc.record({ lap: fc.integer({ min: 1, max: track.laps - 1 }), type: fc.constant('pit' as const), compound }),
    { selector: (call) => call.lap, maxLength: 4 },
  )
  await fc.assert(
    fc.property(seeds, calls, fc.integer({ min: 0, max: track.laps }), (seed, calls, rewindTo) => {
      const config: RaceConfig = { seed, playerCar: 11, track, tyres, drivers }
      const log: Decision[] = possibleCalls(config, calls)
      const on = (lap: number) => log.filter((call) => call.lap === lap)

      let state = createRace(config)
      for (let lap = 1; lap <= track.laps; lap++) {
        state = step(state, on(lap))
        const running = state.cars.filter((car) => !car.retiredOnLap)
        expect(state.cars).toHaveLength(drivers.length)
        expect(running.every((car, index) => index === 0 || car.totalTime >= running[index - 1]!.totalTime)).toBe(true)
      }
      for (const car of state.cars) {
        const dryOnly = !car.usedCompounds.some((used) => used === 'intermediate' || used === 'wet')
        if (car.id !== 11 && !car.retiredOnLap && dryOnly) expect(car.usedCompounds.length).toBeGreaterThan(1)
      }

      let rewound = replay(config, log, rewindTo)
      while (rewound.lap < track.laps) rewound = step(rewound, on(rewound.lap + 1))
      expect(rewound).toEqual(state)
    }),
    { numRuns: 25 },
  )
})
