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

test.each(['?track=', '?track=nowhere', '?track=Spa', '?track=port-sella', '?seed=42&track=__proto__'])(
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

test('New race lists every track, and starts on the current one with its facts', () => {
  const current = tracks[2]!.track
  const html = renderToStaticMarkup(<NewRaceDialog current={current} onOpen={() => {}} onStart={() => {}} />)
  const options = [...html.matchAll(/<option value="([^"]*)"( selected="")?>([^<]*)</g)]
  expect(options.map(([, id, , name]) => [id, name])).toEqual(tracks.map(({ track }) => [track.id, track.name]))
  expect(options.filter(([, , selected]) => selected).map(([, id]) => id)).toEqual([current.id])
  expect(html).toContain(trackFacts(current))
})

test.each([
  ['alder-park', '50 laps, 22 s per stop, medium tyre wear, some rain'],
  ['jeddah', '50 laps, 21 s per stop, low tyre wear, little rain'],
  ['singapore', '62 laps, 23.5 s per stop, medium tyre wear, some rain'],
  ['spa', '44 laps, 19 s per stop, high tyre wear, a lot of rain'],
])('the facts of %s', (id, facts) => {
  expect(trackFacts(tracks.find(({ track }) => track.id === id)!.track)).toBe(facts)
})
