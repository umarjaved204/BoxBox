import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'

test('the grid has 20 cars with unique ids and names', () => {
  expect(drivers).toHaveLength(20)
  expect(new Set(drivers.map((driver) => driver.id)).size).toBe(20)
  expect(new Set(drivers.map((driver) => driver.name)).size).toBe(20)
})

test('there are 10 teams with two cars each', () => {
  const sizes = new Map<string, number>()
  for (const { team } of drivers) sizes.set(team, (sizes.get(team) ?? 0) + 1)
  expect([...sizes.values()]).toEqual(new Array(10).fill(2))
})

test('driver pace is from 0 to 1.2 s off base pace', () => {
  const paces = drivers.map((driver) => driver.pace)
  expect(Math.min(...paces)).toBe(0)
  expect(Math.max(...paces)).toBe(1.2)
})
