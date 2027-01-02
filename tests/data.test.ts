import { expect, test } from 'vitest'
import alderPark from '../src/data/tracks/alder-park.json'
import tyreData from '../src/data/tyres.json'
import type { Compound, Track, TrackCondition, TyreParams } from '../src/engine/types'

// The type annotations make the typecheck fail if a file stops matching the engine types.
const track: Track = alderPark
const tyres: Record<Compound, TyreParams> = tyreData

test('the track has a whole number of laps and positive times', () => {
  expect(Number.isInteger(track.laps)).toBe(true)
  for (const value of [track.laps, track.basePace, track.wearFactor, track.pitLoss, track.safetyCarPitLoss]) {
    expect(value).toBeGreaterThan(0)
  }
})

test('softer tyres are faster when new and wear out sooner', () => {
  const { soft, medium, hard } = tyres
  expect(soft.offset.dry).toBeLessThan(medium.offset.dry)
  expect(medium.offset.dry).toBeLessThan(hard.offset.dry)
  expect(soft.linear).toBeGreaterThan(medium.linear)
  expect(medium.linear).toBeGreaterThan(hard.linear)
  expect(soft.cliff).toBeLessThan(medium.cliff)
  expect(medium.cliff).toBeLessThan(hard.cliff)
})

test('each kind of tyre is the fastest one on its own track', () => {
  const fastest = (track: TrackCondition) =>
    Object.entries(tyres).reduce((best, tyre) => (tyre[1].offset[track] < best[1].offset[track] ? tyre : best))[0]
  expect([fastest('dry'), fastest('damp'), fastest('wet')]).toEqual(['soft', 'intermediate', 'wet'])
})

test('the live track has the chance of rain that the strategy was checked with (decision 46)', () => {
  expect(track.rainChance).toBe(0.012)
})
