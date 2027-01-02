import { expect, test } from 'vitest'
import { bestCompound, rivalStop } from '../src/engine/rivals'
import type { CarState, Driver, RaceConfig, RaceState, Weather } from '../src/engine/types'
import tyres from '../src/data/tyres.json'
import { slick } from './slick'

const driver: Driver = {
  id: 2,
  name: 'Test Rival',
  team: 'Test Team',
  pace: 0,
  wearLimit: 1.2,
  startCompound: 'soft',
}

const config: RaceConfig = {
  seed: 1,
  playerCar: 1,
  track: { id: 'test', name: 'Test', laps: 50, basePace: 90, wearFactor: 1, pitLoss: 22, safetyCarPitLoss: 12, rainChance: 0 },
  tyres: {
    soft: slick(0, 0.09, 14),
    medium: slick(0.5, 0.055, 23),
    hard: slick(0.8, 0.035, 34),
    intermediate: tyres.intermediate,
    wet: tyres.wet,
  },
  drivers: [driver],
}

const rival: CarState = {
  id: 2,
  totalTime: 1000,
  lastLapTime: 90,
  compound: 'soft',
  tyreAge: 5,
  usedCompounds: ['soft'],
  pitLaps: [],
}

/** What the rival does on `lap`. */
function decide(
  lap: number,
  car: Partial<CarState>,
  { laps = 50, others = [] as CarState[], safetyCar = null as RaceState['safetyCar'], weather = {} as Partial<Weather>, wearLimit = 1.2 } = {},
) {
  const state: RaceState = {
    config: { ...config, track: { ...config.track, laps } },
    lap: lap - 1,
    safetyCar,
    weather: { track: 'dry', raining: false, front: null, ...weather },
    cars: [{ ...rival, ...car }, ...others],
  }
  return rivalStop(state, { ...rival, ...car }, { ...driver, wearLimit })
}

/** The laps on which the rival would stop, asked separately for each lap. */
function stopLaps(car: Partial<CarState>, laps: number): number[] {
  return Array.from({ length: laps }, (_, index) => index + 1).filter((lap) => decide(lap, car, { laps }))
}

test('a rival picks the fastest compound for the laps left', () => {
  expect(bestCompound(config, ['medium', 'hard'], 1)).toBe('soft')
  expect(bestCompound(config, ['soft', 'hard'], 32)).toBe('hard')
})

test('a rival that has used one compound must change to another', () => {
  expect(bestCompound(config, ['soft'], 1)).toBe('medium')
  expect(bestCompound(config, ['hard'], 32)).toBe('medium')
})

test('a tie goes to the softer compound', () => {
  const { hard } = config.tyres
  const level = { ...config, tyres: { ...config.tyres, soft: hard, medium: hard } }
  expect(bestCompound(level, ['soft', 'hard'], 10)).toBe('soft')
  expect(bestCompound(level, ['soft'], 10)).toBe('medium')
})

test('a rival stops when wear on the lap reaches its limit', () => {
  // A soft costs 1.17 s at age 13 and 1.26 s at age 14. The limit is 1.2 s.
  expect(decide(20, { tyreAge: 13 })).toBeUndefined()
  expect(decide(20, { tyreAge: 14 })).toBe('hard')
})

test('the last lap for a worn tyre stop is 45 of 50, and a forced stop is on lap 49', () => {
  expect(stopLaps({ tyreAge: 20 }, 50).slice(-2)).toEqual([45, 49])
})

test('a rival with good tyres and one compound stops only on lap 49 of 50', () => {
  expect(stopLaps({ tyreAge: 5 }, 50)).toEqual([49])
})

test('in a 5-lap race a rival stops only on lap 4', () => {
  expect(stopLaps({ tyreAge: 20 }, 5)).toEqual([4])
  expect(stopLaps({ tyreAge: 0 }, 5)).toEqual([4])
})

test('a rival that has used two compounds makes no stop in the last 5 laps', () => {
  const car = { tyreAge: 30, usedCompounds: ['medium', 'soft'] as CarState['usedCompounds'] }
  for (const lap of [46, 47, 48, 49, 50]) expect(decide(lap, car)).toBeUndefined()
})

test('a stop after two compounds has to pay back', () => {
  // On lap 44, staying out on old mediums costs 14.9 s over 6 laps, less than the 22 s stop.
  const worn = { compound: 'medium', tyreAge: 24, usedCompounds: ['soft', 'medium'] } as const
  const car = { ...worn, usedCompounds: [...worn.usedCompounds] }
  expect(decide(44, car)).toBeUndefined()
  // With 30 laps left it pays back easily.
  expect(decide(20, car)).toBe('hard')
})

test('the first stop does not have to pay back', () => {
  expect(decide(44, { compound: 'medium', tyreAge: 24, usedCompounds: ['medium'] })).toBe('soft')
})

// Mediums, because softs are worn enough to stop anyway at the age where covering starts.
const onMediums = { compound: 'medium', usedCompounds: ['medium'] as CarState['usedCompounds'] } as const

/** A car that stopped on `pitLap`, `gap` seconds behind the rival before its stop. */
function stopper(gap: number, pitLap: number): CarState {
  return { ...rival, id: 3, totalTime: 1000 + 22 + gap, tyreAge: 0, pitLaps: [pitLap] }
}

test.each([
  ['just behind', 0.5, 19, true],
  ['2.5 s behind', 2.5, 19, true],
  ['too far behind', 3, 19, false],
  ['level', 0, 19, false],
  ['already ahead', -1, 19, false],
  ['stopped two laps ago', 0.5, 18, false],
])('covering a car that was %s', (_, gap, pitLap, covers) => {
  const stop = decide(20, { ...onMediums, tyreAge: 14 }, { others: [stopper(gap, pitLap)] })
  expect(stop).toBe(covers ? 'hard' : undefined)
})

test('a rival covers only when its tyres are at least 14 laps old', () => {
  const others = [stopper(0.5, 19)]
  expect(decide(20, { ...onMediums, tyreAge: 13 }, { others })).toBeUndefined()
  expect(decide(20, { ...onMediums, tyreAge: 14 }, { others })).toBe('hard')
})

test('covering after two compounds has to pay back too', () => {
  const car: Partial<CarState> = { compound: 'hard', tyreAge: 14, usedCompounds: ['soft', 'hard'] }
  expect(decide(40, car, { others: [stopper(0.5, 39)] })).toBeUndefined()
})

test('under the safety car a rival stops from a tyre age of 10 laps, but not in the last 5', () => {
  const safetyCar = { lapsRun: 0 }
  expect(decide(20, { ...onMediums, tyreAge: 9.5 }, { safetyCar })).toBeUndefined()
  expect(decide(20, { ...onMediums, tyreAge: 10 }, { safetyCar })).toBe('hard')
  expect(decide(20, { ...onMediums, tyreAge: 10 })).toBeUndefined()
  expect(decide(46, { ...onMediums, tyreAge: 20 }, { safetyCar })).toBeUndefined()
})

test('a second stop under the safety car has to pay back its lower cost', () => {
  const car: Partial<CarState> = { compound: 'medium', tyreAge: 22, usedCompounds: ['soft', 'medium'] }
  // Over the last 9 laps, staying out costs 21.9 s. New softs cost 3.2 s, plus the stop.
  expect(decide(41, car)).toBeUndefined()
  expect(decide(41, car, { safetyCar: { lapsRun: 0 } })).toBe('soft')
  expect(decide(41, { ...car, tyreAge: 10 }, { safetyCar: { lapsRun: 0 } })).toBeUndefined()
})

const wet: Partial<Weather> = { track: 'wet', raining: true }
const damp: Partial<Weather> = { track: 'damp', raining: true }
const inters: Partial<CarState> = { compound: 'intermediate', usedCompounds: ['soft', 'intermediate'] }
const twoSlicks: Partial<CarState> = { usedCompounds: ['medium', 'soft'] }

test('a rival on slicks fits wets on a wet track', () => {
  expect(decide(30, {}, { weather: wet })).toBe('wet')
})

test('on a damp track, less patient rivals fit intermediates first', () => {
  expect(decide(30, {}, { weather: damp, wearLimit: 1 })).toBe('intermediate')
  expect(decide(30, {}, { weather: damp, wearLimit: 1.4 })).toBeUndefined()
})

test('a cheap stop under the safety car makes more rivals change to rain tyres', () => {
  expect(decide(30, {}, { weather: damp })).toBeUndefined()
  expect(decide(30, {}, { weather: damp, safetyCar: { lapsRun: 0 } })).toBe('intermediate')
})

test('a rival goes back to slicks when the track is dry, and not before', () => {
  expect(decide(30, inters)).toBe('soft')
  expect(decide(30, inters, { weather: { track: 'damp', raining: true } })).toBeUndefined()
})

test('a worn rival waits for rain that is 3 laps away or less', () => {
  const worn = { tyreAge: 20 }
  expect(decide(25, worn, { weather: { front: 4 } })).toBeDefined()
  expect(decide(25, worn, { weather: { front: 3 } })).toBeUndefined()
  expect(decide(49, worn, { weather: { front: 1 } })).toBeDefined() // The forced stop never waits.
})

test('only the boldest rivals stop on the forecast, one lap before the rain', () => {
  expect(decide(30, {}, { weather: { front: 1 }, wearLimit: 1.1 })).toBe('intermediate')
  expect(decide(30, {}, { weather: { front: 2 }, wearLimit: 1.1 })).toBeUndefined()
  expect(decide(30, {}, { weather: { front: 1 }, wearLimit: 1.15 })).toBeUndefined()
  expect(decide(46, {}, { weather: { front: 1 }, wearLimit: 1.1 })).toBeUndefined()
})

test('in the last laps on the wrong tyre, a rival stops only while it still pays', () => {
  expect(decide(47, twoSlicks, { weather: wet })).toBe('wet')
  expect(decide(48, twoSlicks, { weather: wet })).toBeUndefined()
  expect(decide(48, twoSlicks, { weather: wet, wearLimit: 1 })).toBe('wet')
  expect(decide(49, twoSlicks, { weather: wet, wearLimit: 1 })).toBeUndefined()
  expect(decide(46, twoSlicks, { weather: damp })).toBeUndefined()
})

test('the forced stop on lap 49 happens in the rain too, on the best tyre for the track', () => {
  expect(decide(49, {}, { weather: wet, wearLimit: 1.4 })).toBe('wet')
  expect(decide(49, {}, { weather: damp, wearLimit: 1.4 })).toBe('intermediate')
  expect(decide(49, { compound: 'intermediate', usedCompounds: ['intermediate'] }, { weather: wet })).toBeUndefined()
  expect(decide(50, {}, { weather: wet })).toBeUndefined()
})
