import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { defaultTrack, tracks } from '../src/data/tracks'
import { App } from '../src/ui/App'
import { NewRaceDialog } from '../src/ui/NewRaceDialog'
import { chooseTrack, trackFacts } from '../src/ui/track'

test.each(tracks)('?track= finds $track.name, with and without a seed', ({ track }) => {
  expect(chooseTrack(`?track=${track.id}`)).toEqual({ track })
  expect(chooseTrack(`?seed=42&track=${track.id}`)).toEqual({ track })
})

test.each(['', '?seed=42', '?other=1'])('the address "%s" means Alder Park, without a message', (search) => {
  expect(chooseTrack(search)).toEqual({ track: defaultTrack })
})

test.each(['?track=', '?track=monaco', '?track=Spa', '?track=port-sella', '?seed=42&track=__proto__'])(
  'an unknown track in "%s" means Alder Park, with a message',
  (search) => {
    const { track, problem } = chooseTrack(search)
    expect(track).toBe(defaultTrack)
    expect(problem).toContain('Alder Park')
  },
)

test('the race uses the track and seed from the address', () => {
  const html = renderToStaticMarkup(<App search="?track=singapore&seed=4242" />).replace(/<!-- -->/g, '')
  expect(html).toContain('Singapore, seed <span class="font-mono text-ink">4242<')
  expect(html).toContain('Lap - / 62')
  expect(html).not.toContain('role="alert"')
})

test('a bad track and a bad seed each show a message', () => {
  const html = renderToStaticMarkup(<App search="?track=nowhere&seed=abc" />)
  expect(html.match(/role="alert"/g)).toHaveLength(2)
  expect(html).toContain('no track with the name')
  expect(html).toContain('seed in the address is not valid')
})

test('New race lists every track with its facts, and starts on the current one', () => {
  const current = tracks[2]!.track
  const html = renderToStaticMarkup(<NewRaceDialog current={current} onOpen={() => {}} onStart={() => {}} />)
  const options = html.split('<label').filter((part) => part.includes('type="radio"'))
  expect(options).toHaveLength(tracks.length)
  tracks.forEach(({ track }, index) => {
    expect(options[index]).toContain(track.name)
    expect(options[index]).toContain(trackFacts(track))
    expect(options[index]?.includes('checked=""')).toBe(track === current)
  })
})

test('the facts of each track', () => {
  expect(tracks.map(({ track }) => trackFacts(track))).toEqual([
    '50 laps, 22 s per stop, medium tyre wear, some rain',
    '62 laps, 23.5 s per stop, medium tyre wear, some rain',
    '57 laps, 25 s per stop, high tyre wear, little rain',
    '44 laps, 19 s per stop, high tyre wear, a lot of rain',
  ])
})
