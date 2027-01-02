import { existsSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { tracks } from '../src/data/tracks'
import { Landing } from '../src/ui/Landing'
import { isRace } from '../src/ui/Site'

test.each([
  ['', '', false],
  ['', '#how-it-works', false],
  ['?other=1', '', false],
  ['', '#race', true],
  ['?seed=42', '', true],
  ['?seed=abc', '', true], // The race page explains what is wrong with the seed.
  ['?seed=1', '#race', true],
  ['?track=spa', '', true],
  ['?track=nowhere', '', true], // The race page explains that too.
])('the address "%s%s" opens the race: %s', (search, hash, race) => {
  expect(isRace({ search, hash })).toBe(race)
})

const html = renderToStaticMarkup(<Landing />)

test('the landing page says it is unofficial and links to the race and the rules', () => {
  expect(html).toContain('Unofficial')
  expect(html).toContain('not connected to any racing series')
  expect(html).toContain('href="#race"')
  expect(html).toContain('href="#how-it-works"')
  expect(html).toContain('id="how-it-works"')
  expect(html).toContain('href="/?seed=297#race"')
})

test('the landing page links to a race at every track', () => {
  for (const { track } of tracks) expect(html).toContain(`href="/?track=${track.id}#race"`)
})

test('the landing page credits OpenF1 and links its licence', () => {
  expect(html).toContain('href="https://openf1.org/"')
  expect(html).toContain('href="https://creativecommons.org/licenses/by-nc-sa/4.0/"')
})

test('How it works says how far to trust the forecast', () => {
  expect(html.replace(/\s+/g, ' ')).toContain('Rain can be late or miss, but it is never early.')
})

test('How it works says what a prediction assumes', () => {
  expect(html.replace(/<!-- -->/g, '').replace(/\s+/g, ' ')).toContain('1,000 times')
  expect(html.replace(/\s+/g, ' ')).toContain('After that lap, your car pits like a rival')
})

test('the hero pictures exist', () => {
  const pictures = [...html.matchAll(/(?:src|srcSet)="([^"]+)"/g)].map((match) => match[1])
  expect(pictures).toHaveLength(2)
  for (const picture of pictures) expect(existsSync(`public${picture}`)).toBe(true)
})

test('the example shows an undercut that works', () => {
  const row = (lap: number) => {
    const [, you, haddix] = new RegExp(`<th scope="row">${lap}</th><td>(.*?)</td><td>(.*?)</td>`).exec(html) ?? []
    return { you: you ?? '', haddix: haddix ?? '' }
  }
  const gap = (text: string) => Number(text.split('+')[1])
  expect(row(16).you).toContain('PIT')
  expect(row(17).haddix).toContain('PIT')
  expect(gap(row(15).you)).toBeGreaterThan(gap(row(15).haddix))
  expect(gap(row(18).you)).toBeLessThan(gap(row(18).haddix))
})
