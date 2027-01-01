import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { lapTime } from '../src/engine/laptime'
import { createRace, step } from '../src/engine/step'
import type { CarId, RaceConfig, RaceState } from '../src/engine/types'

const config: RaceConfig = { seed: 1, playerCar: 1, track, tyres, drivers }

function findCar(state: RaceState, id: CarId) {
  const car = state.cars.find((car) => car.id === id)
  if (!car) throw new Error(`No car ${id}`)
  return car
}

test('a new race has the cars in grid order, 0.4 s apart, on new tyres', () => {
  const race = createRace(config)
  expect(race.lap).toBe(0)
  expect(race.cars.map((car) => car.id)).toEqual(drivers.map((driver) => driver.id))
  race.cars.forEach((car, index) => {
    const compound = drivers[index]?.startCompound
    expect(car.totalTime).toBeCloseTo(index * 0.4, 10)
    expect(car).toMatchObject({ compound, tyreAge: 0, usedCompounds: [compound], pitLaps: [] })
  })
})

test('a lap adds the lap time to the total and ages the tyres', () => {
  const [driver] = drivers
  if (!driver) throw new Error('No drivers')
  const before = createRace({ ...config, drivers: [driver] })
  const [car] = before.cars
  if (!car) throw new Error('No cars')
  const time = lapTime(config, driver, car, 1)

  const after = step(before, [])
  expect(after.lap).toBe(1)
  expect(after.cars).toEqual([{ ...car, totalTime: time, lastLapTime: time, tyreAge: 1 }])
})

test('a faster car moves ahead', () => {
  const [fast, slow] = [drivers[0], drivers[19]]
  if (!fast || !slow) throw new Error('No drivers')
  const race = createRace({ ...config, drivers: [{ ...slow, pace: 5 }, fast] })
  expect(step(race, []).cars.map((car) => car.id)).toEqual([fast.id, slow.id])
})

test('a tie goes to the car that was ahead', () => {
  // So large that every other part of the time rounds away, which leaves all cars level.
  const race = createRace({ ...config, track: { ...track, basePace: 2 ** 60 } })
  const reversed: RaceState = { ...race, cars: race.cars.toReversed() }
  const after = step(reversed, [])
  expect(new Set(after.cars.map((car) => car.totalTime)).size).toBe(1)
  expect(after.cars.map((car) => car.id)).toEqual(reversed.cars.map((car) => car.id))
})

test('reversing the order of widely spaced cars leaves each lap time unchanged', () => {
  const race = createRace(config)
  const spaced = (cars: RaceState['cars']): RaceState => ({
    ...race,
    cars: cars.map((car, index) => ({ ...car, totalTime: index * 100 })),
  })
  const lapTimes = (state: RaceState) =>
    new Map(step(state, []).cars.map((car) => [car.id, car.lastLapTime]))
  expect(lapTimes(spaced(race.cars.toReversed()))).toEqual(lapTimes(spaced(race.cars)))
})

test('a pit stop costs the pit loss and fits new tyres for the next lap', () => {
  const race = step(createRace(config), [])
  const stayedOut = findCar(step(race, []), 1)
  const after = step(race, [{ lap: 2, type: 'pit', compound: 'hard' }])
  const pitted = findCar(after, 1)

  expect(pitted.lastLapTime).toBeCloseTo(stayedOut.lastLapTime + track.pitLoss, 10)
  expect(pitted.totalTime).toBeCloseTo(stayedOut.totalTime + track.pitLoss, 10)
  expect(pitted).toMatchObject({
    compound: 'hard',
    tyreAge: 0,
    usedCompounds: ['soft', 'hard'],
    pitLaps: [2],
  })
  expect(after.cars.at(-1)?.id).toBe(1)
  expect(findCar(step(after, []), 1).tyreAge).toBe(1)
})

test('a stop for the same compound does not count as a second one', () => {
  const after = step(createRace(config), [{ lap: 1, type: 'pit', compound: 'soft' }])
  expect(findCar(after, 1)).toMatchObject({ tyreAge: 0, usedCompounds: ['soft'], pitLaps: [1] })
})

test('a pit call for the wrong lap is rejected', () => {
  const race = createRace(config)
  expect(() => step(race, [{ lap: 2, type: 'pit', compound: 'hard' }])).toThrow('this is lap 1')
})

test('two pit calls on one lap are rejected', () => {
  const race = createRace(config)
  const call = { lap: 1, type: 'pit', compound: 'hard' } as const
  expect(() => step(race, [call, call])).toThrow('Only one pit call')
})

test('a pit call on the final lap is rejected', () => {
  const race: RaceState = { ...createRace(config), lap: track.laps - 1 }
  const call = { lap: track.laps, type: 'pit', compound: 'hard' } as const
  expect(() => step(race, [call])).toThrow('final lap')
})

test.each(['ultra', 'Soft', '', 'constructor', 'toString', '__proto__'])('a pit call for the unknown compound "%s" is rejected', (name) => {
  const race = createRace(config)
  const compound = name as 'soft' // A log from the browser can hold any string.
  expect(() => step(race, [{ lap: 1, type: 'pit', compound }])).toThrow('Unknown compound')
})

test('a decision that is not a pit call is rejected', () => {
  const call = { lap: 1, type: 'safetyCar' as 'pit', compound: 'hard' } as const
  expect(() => step(createRace(config), [call])).toThrow('Unknown decision type: safetyCar')
})

test('a pit call for a car that is not in the race is rejected', () => {
  const race = createRace({ ...config, playerCar: 99 })
  expect(() => step(race, [{ lap: 1, type: 'pit', compound: 'hard' }])).toThrow('Car 99 is not in the race')
})

test('no lap can run after the finish', () => {
  const race: RaceState = { ...createRace(config), lap: track.laps }
  const call = { lap: track.laps + 1, type: 'pit', compound: 'hard' } as const
  expect(() => step(race, [])).toThrow('has finished')
  expect(() => step(race, [call])).toThrow('has finished')
})

test('using one compound costs 30 s at the finish and can lose places', () => {
  const race = createRace(config)
  const nearlyDone: RaceState = {
    ...race,
    lap: track.laps - 1,
    cars: race.cars.map((car) => (car.id === 1 ? car : { ...car, usedCompounds: ['soft', 'hard'] })),
  }
  const before = findCar(nearlyDone, 1)
  const after = step(nearlyDone, [])
  const penalised = findCar(after, 1)
  expect(penalised.totalTime).toBeCloseTo(before.totalTime + penalised.lastLapTime + 30, 10)
  expect(after.cars.at(-1)?.id).toBe(1)

  const other = findCar(after, 2)
  expect(other.totalTime).toBeCloseTo(findCar(nearlyDone, 2).totalTime + other.lastLapTime, 10)
})

test.each([2, 78])('a race can have %i laps', (laps) => {
  expect(createRace({ ...config, track: { ...track, laps } }).lap).toBe(0)
})

test.each([1, 0, -3, 50.5, NaN, Infinity])('a race of %d laps is rejected', (laps) => {
  expect(() => createRace({ ...config, track: { ...track, laps } })).toThrow('whole number of laps')
})

test.each([-(2 ** 31), 0, 2 ** 31 - 1])('seed %d is allowed', (seed) => {
  expect(createRace({ ...config, seed }).config.seed).toBe(seed)
})

test.each([-(2 ** 31) - 1, 2 ** 31, 2 ** 32 + 1, 1.5, NaN])('seed %d is rejected', (seed) => {
  expect(() => createRace({ ...config, seed })).toThrow('not a 32-bit integer')
})

test('a seed sent as text is rejected', () => {
  expect(() => createRace({ ...config, seed: '7' as unknown as number })).toThrow('32-bit')
})

test('two drivers with the same id are rejected', () => {
  const [first] = drivers
  if (!first) throw new Error('No drivers')
  expect(() => createRace({ ...config, drivers: [...drivers, first] })).toThrow('same id')
})
