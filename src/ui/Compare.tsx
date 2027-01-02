import { COMPOUND_PENALTY } from '../engine/step'
import { needsSecondCompound } from '../engine/tyres'
import type { CarId, Compound, RaceConfig } from '../engine/types'
import { gapText, lapTimeText } from './format'
import type { Run } from './raceState'
import { TyreBadge } from './TyreBadge'

interface Props {
  config: RaceConfig
  before: Run
  now: Run
  /** The lap to compare. If one run is shorter, its last lap is used for both. */
  lap: number
}

/** The player's car at the end of a lap that the run has reached. */
function carAt({ history, calls }: Run, lap: number, id: CarId) {
  const cars = history[lap]?.cars ?? []
  const index = cars.findIndex((car) => car.id === id)
  const car = cars[index]
  const leader = cars[0]
  if (!car || !leader) return undefined
  const stops = car.pitLaps.map((stop) => ({
    lap: stop,
    compound: calls.flatMap((call) => (call.type === 'pit' && call.lap === stop ? [call.compound] : []))[0],
  }))
  return { car, stops, place: index + 1, gap: car.totalTime - leader.totalTime, out: car.retiredOnLap !== undefined }
}

/** The laps of the safety cars the player called, up to `last`. */
const safetyCarCalls = ({ calls }: Run, last: number) =>
  calls.filter((call) => call.type === 'safetyCar' && call.lap <= last).map((call) => call.lap).join()

/** The player's car in the run that was rewound and in the current one, on the same lap. */
export function Compare({ config, before, now, lap }: Props) {
  const reached = Math.min(before.history.length, now.history.length) - 1
  const shared = Math.min(lap, reached)
  const old = carAt(before, shared, config.playerCar)
  const current = carAt(now, shared, config.playerCar)
  if (!old || !current) return null

  const columns = [
    { name: 'Before', ...old },
    { name: 'Now', ...current },
  ]
  const penalty = (usedCompounds: Compound[]) => shared === config.track.laps && needsSecondCompound(usedCompounds)
  const rows = [
    { name: 'Position', cells: columns.map(({ out, place }) => (out ? 'Out' : `P${place}`)) },
    { name: 'Gap to leader', cells: columns.map(({ out, place, gap }) => (out ? '-' : place === 1 ? 'Leader' : gapText(gap))) },
    {
      name: 'Race time',
      cells: columns.map(({ out, car }) => {
        if (out) return '-'
        return lapTimeText(car.totalTime) + (penalty(car.usedCompounds) ? `, with ${COMPOUND_PENALTY} s penalty` : '')
      }),
    },
  ]

  const places = old.place - current.place
  const seconds = Math.abs(old.car.totalTime - current.car.totalTime).toFixed(3)
  const placeText =
    places === 0 ? 'the same position' : `${Math.abs(places)} ${Math.abs(places) === 1 ? 'place' : 'places'} ${places > 0 ? 'higher' : 'lower'}`
  const timeText =
    seconds === '0.000' ? 'the same race time' : `${seconds} s ${current.car.totalTime < old.car.totalTime ? 'faster' : 'slower'}`

  return (
    <section aria-labelledby="compare-title" className="my-3 border-t border-line pt-3 text-sm">
      <h3 id="compare-title" className="font-semibold">
        Before and now, {shared === 0 ? 'on the grid' : `after lap ${shared}`}
      </h3>
      <table aria-labelledby="compare-title" className="mt-1 w-full table-fixed text-left [&_td]:py-1 [&_td]:pr-2 [&_th]:py-1 [&_th]:pr-2">
        <thead className="text-muted">
          <tr>
            <td />
            {columns.map(({ name }) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="align-top">
          {rows.map(({ name, cells }) => (
            <tr key={name}>
              <th scope="row" className="font-normal text-muted">
                {name}
              </th>
              {cells.map((cell, index) => (
                <td key={index} className="font-mono">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="font-normal text-muted">
              Stops
            </th>
            {columns.map(({ name, stops }) => (
              <td key={name}>
                {stops.length === 0 && 'None'}
                {stops.map(({ lap, compound }) => (
                  <span key={lap} className="flex items-center">
                    {compound && <TyreBadge compound={compound} />}
                    Lap {lap}, {compound}
                  </span>
                ))}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      {!old.out && !current.out && (
        <p className="mt-1 font-semibold">
          Now: {placeText}, {timeText}.
        </p>
      )}
      <p className="mt-1 text-muted">
        {safetyCarCalls(before, reached) === safetyCarCalls(now, reached)
          ? 'Retirements, random safety cars and the weather were the same in both runs.'
          : 'Not a like-for-like comparison: you called the safety car differently in these runs.'}
      </p>
    </section>
  )
}
