import { expect, test } from 'vitest'
import type { CarState } from '../src/engine/types'
import { closeUp, rejoin } from '../src/ui/rejoin'

const cars = [0, 5, 20, 30, 60].map(
  (totalTime, index): CarState => ({
    id: index + 1,
    totalTime,
    lastLapTime: 90,
    compound: 'soft',
    tyreAge: 5,
    usedCompounds: ['soft'],
    pitLaps: [],
  }),
)

test.each([
  ['the leader drops behind cars within the pit loss', 1, 22, { position: 3, behind: 3 }],
  ['a car further back counts the cars already ahead', 2, 26, { position: 4, behind: 4 }],
  ['the last car stays last', 5, 22, { position: 5, behind: 4 }],
  ['a leader with a big enough gap keeps the lead', 1, 4, { position: 1, behind: undefined }],
])('%s', (_, id, pitLoss, expected) => {
  expect(rejoin(cars, id, pitLoss)).toEqual(expected)
})

test('a retired car does not count as ahead', () => {
  const withRetired = cars.map((car) => (car.id === 2 ? { ...car, retiredOnLap: 9 } : car))
  expect(rejoin(withRetired, 1, 22)).toEqual({ position: 2, behind: 3 })
})

const track = { id: 'test', name: 'Test', laps: 50, basePace: 90, wearFactor: 1, pitLoss: 22, safetyCarPitLoss: 12, rainChance: 0 }

test('behind the safety car the estimate closes the gaps first, except on its first lap', () => {
  // Gaps to the leader are 0, 5, 20, 30 and 60 s, and 30% of each interval is 0, 1.5, 6, 9 and 18 s.
  const after = (lapsRun: number) => rejoin(closeUp(cars, track, { lapsRun }), 1, 12)
  expect(after(0)).toEqual({ position: 2, behind: 2 })
  expect(after(1)).toEqual({ position: 4, behind: 4 })
})
