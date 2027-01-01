import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { lapTime } from '../src/engine/laptime'
import { createRace, step } from '../src/engine/step'
import type { RaceConfig, RaceState } from '../src/engine/types'

const config: RaceConfig = { seed: 1, playerCar: 1, track, tyres, drivers }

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

  const after = step(before)
  expect(after.lap).toBe(1)
  expect(after.cars).toEqual([{ ...car, totalTime: time, lastLapTime: time, tyreAge: 1 }])
})

test('a faster car moves ahead', () => {
  const [fast, slow] = [drivers[0], drivers[19]]
  if (!fast || !slow) throw new Error('No drivers')
  const race = createRace({ ...config, drivers: [{ ...slow, pace: 5 }, fast] })
  expect(step(race).cars.map((car) => car.id)).toEqual([fast.id, slow.id])
})

test('a tie goes to the car that was ahead', () => {
  // So large that every other part of the time rounds away, which leaves all cars level.
  const race = createRace({ ...config, track: { ...track, basePace: 2 ** 60 } })
  const reversed: RaceState = { ...race, cars: race.cars.toReversed() }
  const after = step(reversed)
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
    new Map(step(state).cars.map((car) => [car.id, car.lastLapTime]))
  expect(lapTimes(spaced(race.cars.toReversed()))).toEqual(lapTimes(spaced(race.cars)))
})
