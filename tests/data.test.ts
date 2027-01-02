import { expect, test } from 'vitest'
import { defaultTrack, tracks } from '../src/data/tracks'
import tyreData from '../src/data/tyres.json'
import type { Compound, TrackCondition, TyreParams } from '../src/engine/types'

// The type annotation makes the typecheck fail if the file stops matching the engine types.
const tyres: Record<Compound, TyreParams> = tyreData

test.each(tracks)('$track.name has a whole number of laps, positive times and a cheaper stop behind the safety car', ({ track }) => {
  expect(Number.isInteger(track.laps)).toBe(true)
  for (const value of [track.laps, track.basePace, track.wearFactor, track.pitLoss, track.safetyCarPitLoss]) {
    expect(value).toBeGreaterThan(0)
  }
  expect(track.safetyCarPitLoss).toBeLessThan(track.pitLoss)
  expect(track.rainChance).toBeGreaterThan(0)
  expect(track.rainChance).toBeLessThan(0.1)
})

test('every track has its own id, which an address can hold as it is, and its own name', () => {
  expect(new Set(tracks.map(({ track }) => track.id)).size).toBe(tracks.length)
  expect(new Set(tracks.map(({ track }) => track.name)).size).toBe(tracks.length)
  for (const { track } of tracks) expect(track.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
})

test('old links go to Alder Park', () => {
  expect(defaultTrack.id).toBe('alder-park')
  expect(tracks[0]?.track).toBe(defaultTrack)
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

test('each track has the chance of rain that its strategy was checked with (decisions 46, 59 and 61)', () => {
  expect(Object.fromEntries(tracks.map(({ track }) => [track.id, track.rainChance]))).toEqual({
    'alder-park': 0.012,
    'abu-dhabi': 0.002,
    austin: 0.005,
    bahrain: 0.003,
    jeddah: 0.002,
    melbourne: 0.012,
    miami: 0.01,
    monza: 0.008,
    silverstone: 0.018,
    singapore: 0.012,
    spa: 0.025,
    suzuka: 0.015,
  })
})
