import { expect, test } from 'vitest'
import { drivers, teamColors } from '../src/data/drivers'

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

test('every team has its own colour, which shows on the dark panel', () => {
  const teams = new Set(drivers.map(({ team }) => team))
  expect(new Set(Object.keys(teamColors))).toEqual(teams)
  expect(new Set(Object.values(teamColors)).size).toBe(teams.size)

  const light = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
      const part = parseInt(hex.slice(at, at + 2), 16) / 255
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  for (const color of Object.values(teamColors)) {
    expect((light(color) + 0.05) / (light('#151a21') + 0.05)).toBeGreaterThan(3)
  }
})
