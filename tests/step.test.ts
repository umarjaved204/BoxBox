import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import { createRace } from '../src/engine/step'
import type { RaceConfig } from '../src/engine/types'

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
