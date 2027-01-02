import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { drivers } from '../src/data/drivers'
import track from '../src/data/tracks/alder-park.json'
import tyres from '../src/data/tyres.json'
import type { Decision, RaceConfig } from '../src/engine/types'
import { Compare } from '../src/ui/Compare'
import { GapChart } from '../src/ui/GapChart'
import { freeSpot, gapsToLeader, LABEL } from '../src/ui/gaps'
import { advanceRace, receiveReply, rewindRace, startRace, type RaceView, type Run } from '../src/ui/raceState'
import type { ToRaceWorker } from '../src/worker/messages'
import { handleMessage, type LiveRace } from '../src/worker/race'

const config: RaceConfig = { seed: 92, playerCar: 11, track, tyres, drivers }
const pit = (lap: number): Decision => ({ lap, type: 'pit', compound: 'hard' })
const safetyCar = (lap: number): Decision => ({ lap, type: 'safetyCar' })

/** A race driven through the page's state and the worker's code, as in the app. */
function play(raceConfig = config) {
  let live: LiveRace | undefined
  let race: RaceView
  const send = (request: { race: RaceView; message?: ToRaceWorker }) => {
    if (!request.message) throw new Error('There is nothing to send')
    const result = handleMessage(live, request.message)
    live = result.race
    race = receiveReply(request.race, result.reply)
  }
  send(startRace(undefined, raceConfig))
  return {
    race: () => race,
    runTo(lap: number, log: Decision[] = []) {
      while (race.history.length <= lap) {
        send(advanceRace(race, log.filter((call) => call.lap === race.history.length)))
        expect(race.error).toBeUndefined()
      }
    },
    rewind: (lap: number) => send(rewindRace(race, lap)),
  }
}

const keptLaps = (race: RaceView) => race.kept && race.kept.history.length - 1
function bothRuns(race: RaceView): { before: Run; now: Run } {
  if (!race.kept) throw new Error('No run was kept')
  return { before: race.kept, now: race }
}
const text = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
const table = (race: RaceView, lap = 50, raceConfig = config) =>
  text(renderToStaticMarkup(<Compare config={raceConfig} {...bothRuns(race)} lap={lap} />))
const chart = (race: RaceView, raceConfig = config) =>
  renderToStaticMarkup(
    <GapChart
      config={raceConfig}
      history={race.history}
      rival={10}
      onRival={() => {}}
      compare={race.kept && { before: race.kept, calls: race.calls }}
    />,
  )
const dots = (html: string) => /<polyline points="([^"]*)"[^>]*stroke-linecap="round"/.exec(html)?.[1]

test('a rewind keeps the laps and calls it removes', () => {
  const game = play()
  game.runTo(20, [pit(16)])
  expect(game.race().kept).toBeUndefined()
  const { history, calls } = game.race()
  game.rewind(15)
  expect(game.race().kept).toEqual({ history, calls })
  expect(game.race().calls).toEqual([])
  game.runTo(18)
  expect(game.race().kept).toEqual({ history, calls })
})

test('a rewind keeps the run it leaves only if that run got at least as far', () => {
  const game = play()
  game.runTo(30)
  game.rewind(15)
  game.runTo(20, [pit(16)])
  game.rewind(10)
  expect(keptLaps(game.race())).toBe(30)
  expect(game.race().kept?.calls).toEqual([])
  game.runTo(30, [pit(12)])
  game.rewind(0)
  expect(game.race().kept?.calls).toEqual([pit(12)]) // Just as far, so the newer one.
})

test('a failed rewind keeps nothing, and a new race forgets the kept run', () => {
  const game = play()
  game.runTo(5)
  const { race, message } = rewindRace(game.race(), 2)
  if (!message) throw new Error('There is no rewind')
  const failed = receiveReply(race, { raceId: message.raceId, requestId: message.requestId, type: 'error', message: 'No' })
  expect(failed.kept).toBeUndefined()
  expect(failed.history).toHaveLength(6)
  game.rewind(2)
  expect(keptLaps(game.race())).toBe(5)
  expect(startRace(game.race(), config).race.kept).toBeUndefined()
})

test('on seed 92, boxing under the safety car instead of on lap 16 turns P11 into P7', () => {
  const game = play()
  game.runTo(50, [pit(16)])
  game.rewind(15)
  game.runTo(50, [pit(18)])
  const html = table(game.race())
  expect(html).toContain('after lap 50')
  expect(html).toContain('|Position|P11|P7|')
  expect(html).toMatch(/\|Stops\|H\|Lap 16, hard\|H\|Lap 18, hard\|/)
  expect(html).toMatch(/Now: 4 places higher, [\d.]+ s faster\./)
  expect(html).toContain('Retirements, random safety cars and the weather were the same in both runs.')
  // The difference follows the lap: behind the safety car on lap 17, the two have not both stopped.
  expect(table(game.race(), 17)).toMatch(/\|Stops\|H\|Lap 16, hard\|None\|/)
})

test('a run with the 30 s penalty says so, and both of my lines fit on the chart', () => {
  const game = play()
  game.runTo(50)
  game.rewind(15)
  game.runTo(50, [pit(18)])
  expect(table(game.race())).toMatch(/\|Race time\|[\d:.]+, with 30 s penalty\|[\d:.]+\|/)
  expect(table(game.race(), 49)).not.toContain('penalty')

  const gapsOf = ({ history }: Run) => gapsToLeader(history).get(11) ?? []
  const { before, now } = bothRuns(game.race())
  expect(Math.max(...gapsOf(before))).toBeGreaterThan(Math.max(...gapsOf(now), ...(gapsToLeader(now.history).get(10) ?? [])))
  const fits = (race: RaceView) => {
    const html = chart(race)
    const [, top = 0, , height = 0] = (/viewBox="([^"]*)"/.exec(html)?.[1] ?? '').split(' ').map(Number)
    expect(Math.max(...gapsOf(before), ...gapsOf(now))).toBeLessThan(top + height)
    expect(dots(html)?.split(' ')).toHaveLength(51)
  }
  fits(game.race())
  // The other way round, the penalty is on the current line.
  fits({ ...game.race(), ...now, history: before.history, calls: before.calls, kept: { history: now.history, calls: now.calls } })
})

test('runs of different lengths are compared on the last lap both reached', () => {
  const game = play()
  game.runTo(20)
  game.rewind(10)
  expect(table(game.race(), 10)).toContain('the same position, the same race time')
  game.runTo(30)
  expect(table(game.race(), 30)).toContain('after lap 20')
  expect(table(game.race(), 12)).toContain('after lap 12')
  expect(table(game.race(), 0)).toContain('on the grid')
})

test('a manual safety car in one run is not a like-for-like comparison', () => {
  const game = play()
  game.runTo(30, [safetyCar(5)])
  game.rewind(10) // The call stays in both runs.
  game.runTo(30, [safetyCar(25)])
  expect(table(game.race(), 30)).toContain('Not a like-for-like comparison')
  expect(table(game.race(), 30)).not.toContain('were the same')
  expect(table(game.race(), 12)).toContain('Not a like-for-like comparison')
})

test('the same manual safety car in both runs is a fair comparison', () => {
  const game = play()
  game.runTo(30, [safetyCar(5)])
  game.rewind(10)
  game.runTo(30)
  expect(table(game.race(), 30)).toContain('were the same in both runs')
})

test('a retired car shows Out and is not given a difference', () => {
  // Car 17 retires on lap 16 of this race.
  const retired = { ...config, seed: 349, playerCar: 17 }
  const game = play(retired)
  game.runTo(20)
  game.rewind(5)
  game.runTo(20, [pit(8)])
  expect(table(game.race(), 20, retired)).toContain('|Position|Out|Out|')
  expect(table(game.race(), 20, retired)).not.toContain('Now:')
  expect(table(game.race(), 15, retired)).toContain('Now:')
})

test('the chart shows the kept run only after a rewind', () => {
  const game = play()
  game.runTo(20)
  expect(chart(game.race())).not.toMatch(/Before|stroke-linecap|were the same/)
  game.rewind(10)
  const html = chart(game.race())
  expect(dots(html)?.split(' ')).toHaveLength(21)
  expect(html).toContain('>Before</span>')
  expect(html).toContain('Dotted line: you, before the rewind.')
})

test.each([
  [50, [10, 80]],
  [50, [46, 54]],
  [50, [42, 50]],
  [50, [40, 52]],
])('a label for a line at %i%% keeps clear of labels at %j', (line, taken) => {
  const spot = freeSpot(line, taken)
  for (const top of taken) expect(Math.abs(top - spot)).toBeGreaterThanOrEqual(LABEL)
  expect(Math.abs(spot + LABEL / 2 - line)).toBeLessThanOrEqual(2 * LABEL)
})
