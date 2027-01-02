import { useState, type PointerEvent } from 'react'
import type { CarId, Decision, RaceConfig } from '../engine/types'
import { Compare } from './Compare'
import { freeSpot, LABEL, gapScale, gapsToLeader, lapSummary } from './gaps'
import type { RaceView, Run } from './raceState'
import { Rewind } from './Rewind'

interface Props {
  config: RaceConfig
  /** Must hold at least the grid. */
  history: RaceView['history']
  rival: CarId
  onRival: (rival: CarId) => void
  /** The run that was rewound and the calls of this one. Left out when there is nothing to compare. */
  compare?: { before: Run; calls: Decision[] }
  /** Left out when this race cannot be rewound. */
  rewind?: { calls: Decision[]; onRewind: (lap: number) => void }
}

export function GapChart({ config, history, rival, onRival, compare, rewind }: Props) {
  const { track, drivers, playerCar } = config
  const last = history.length - 1
  const [hovered, setHovered] = useState<number>()
  const [picked, setPicked] = useState<number>() // Without a pick, the chart follows the latest lap.
  const lap = Math.min(hovered ?? picked ?? last, last)

  const gaps = gapsToLeader(history)
  /** The player's gaps in the run that was rewound. */
  const before = compare && gapsToLeader(compare.before.history).get(playerCar)
  const gap = (id: CarId, lap: number) => gaps.get(id)?.[lap]
  /** The last lap the car completed, where its line ends. */
  const end = (id: CarId) => (gaps.get(id)?.length ?? 1) - 1
  const stops = (id: CarId) => history.at(-1)?.cars.find((car) => car.id === id)?.pitLaps ?? []
  const rivalName = drivers.find(({ id }) => id === rival)?.name.split(' ').at(-1) ?? ''
  const pair = [
    { id: playerCar, name: 'You' },
    { id: rival, name: rivalName },
  ]

  const { max, ticks } = gapScale(Math.max(...pair.flatMap(({ id }) => gaps.get(id) ?? []), ...(before ?? [])))
  // The plot is stretched to fit, so lines use laps and seconds, and text sits on top in HTML.
  const top = -max * 0.03 // Room for a thick line at a gap of 0.
  const left = (lap: number) => `${(lap / track.laps) * 100}%`
  const percent = (gap = 0) => ((gap - top) / (max - top)) * 100
  const down = (gap?: number) => `${percent(gap)}%`
  const points = (list?: number[]) => list?.map((gap, lap) => `${lap},${gap}`).join(' ')

  const safetyCarLaps = history.slice(0, -1).filter(({ safetyCar }) => safetyCar).map(({ lap }) => lap + 1)
  /** The track while a lap was driven. The grid has none. */
  const trackOn = (lap: number) => history[lap - 1]?.weather.track
  const rainLaps = history.filter(({ lap }) => (trackOn(lap) ?? 'dry') !== 'dry').map(({ lap }) => lap)
  const summary = lapSummary(lap, gap(playerCar, lap), gap(rival, lap), rivalName)
  const shared = Math.min(end(playerCar), end(rival))
  const playerAhead = (gap(playerCar, shared) ?? 0) <= (gap(rival, shared) ?? 0)

  // A label above its line starts one label higher.
  const labelTops = pair.map(({ id }) => percent(gap(id, end(id))) - ((id === playerCar) === playerAhead ? LABEL : 0))

  function lapAt(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    return Math.min(last, Math.max(0, Math.round(((event.clientX - left) / width) * track.laps)))
  }

  function beforeText(lap: number) {
    if (!compare?.before.history[lap]) return '-' // That run never got this far.
    const gap = before?.[lap]
    return gap === undefined ? 'Out' : `+${gap.toFixed(3)}`
  }

  /** The latest lap is not a pick, so the chart goes on following the race. */
  const pick = (lap: number) => setPicked(lap < last ? lap : undefined)

  function onPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') setHovered(lapAt(event))
    // A click picks the lap. A touch has no hover, so it always does.
    if (event.pointerType !== 'mouse' || event.type === 'pointerdown') pick(lapAt(event))
  }

  return (
    <section aria-labelledby="chart-title" className="rounded-lg border border-line bg-panel p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="chart-title" className="font-display text-xl uppercase">
          Gap to leader
        </h2>
        <label className="text-sm text-muted">
          Compare with{' '}
          <select
            className="rounded border border-line bg-page px-2 py-1 text-ink"
            value={rival}
            onChange={(event) => onRival(Number(event.target.value))}
          >
            {drivers
              .filter(({ id }) => id !== playerCar)
              .map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div className="mt-8 mr-16 ml-9 text-xs">
        <div
          role="img"
          aria-label={`Gap to the leader for each lap, in seconds. ${summary}`}
          className="relative h-52 touch-pan-y md:h-72"
          onPointerDown={onPointer}
          onPointerMove={onPointer}
          onPointerLeave={() => setHovered(undefined)}
        >
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ top: down(tick) }}>
              <span className="absolute right-full -translate-y-1/2 pr-1 font-mono text-muted">+{tick}</span>
            </div>
          ))}
          <div className="absolute inset-y-0 border-l border-muted" style={{ left: left(lap) }} />
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full"
            viewBox={`0 ${top} ${track.laps} ${max - top}`}
            preserveAspectRatio="none"
            fill="none"
          >
            {safetyCarLaps.map((lap) => (
              <rect key={lap} x={lap - 1} y={top} width={1} height={max - top} className="fill-medium/20" />
            ))}
            {/* A strip along the bottom, so it stays clear on laps behind the safety car. */}
            {rainLaps.map((lap) => (
              <rect
                key={lap}
                x={lap - 1}
                y={max - (max - top) * 0.06}
                width={1}
                height={(max - top) * 0.06}
                className={trackOn(lap) === 'wet' ? 'fill-wet' : 'fill-wet/40'}
              />
            ))}
            {drivers
              .filter(({ id }) => id !== playerCar && id !== rival)
              .map(({ id }) => (
                <polyline
                  key={id}
                  points={points(gaps.get(id))}
                  className="stroke-muted/35"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            {/* Round dots, so it cannot be taken for the dashes of the rival. */}
            {before && (
              <polyline
                points={points(before)}
                className="stroke-before"
                strokeWidth={4}
                strokeDasharray="0.1 8"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <polyline
              points={points(gaps.get(rival))}
              className="stroke-ink"
              strokeWidth={2}
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
            <polyline
              points={points(gaps.get(playerCar))}
              className="stroke-alert"
              strokeWidth={4}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {pair.map(({ id, name }) => {
            const isPlayer = id === playerCar
            const ahead = isPlayer === playerAhead
            return (
              <div key={id}>
                {/* The car ahead is labelled above its line and the other below, so they never overlap. */}
                <span
                  className={`absolute pl-1.5 font-semibold whitespace-nowrap ${ahead ? '-translate-y-full' : ''}`}
                  style={{ left: left(end(id)), top: down(gap(id, end(id))) }}
                >
                  {name}
                  {end(id) < last && ' out'}
                </span>
                {/* To the left of the stop, clear of the end labels on the right. */}
                {stops(id).map((stop) => (
                  <span
                    key={stop}
                    className={`absolute flex -translate-x-full items-end ${isPlayer ? 'flex-col' : '-translate-y-full flex-col-reverse'}`}
                    style={{ left: left(stop), top: down(gap(id, stop)) }}
                  >
                    <span className="h-4 border-l border-ink" />
                    <span
                      className={`rounded border bg-page px-1 whitespace-nowrap ${isPlayer ? 'border-alert' : 'border-dashed border-ink'}`}
                    >
                      {name} PIT
                    </span>
                  </span>
                ))}
              </div>
            )
          })}
          {before && (
            <span
              className="absolute ml-1.5 rounded bg-page/85 font-semibold whitespace-nowrap text-before"
              style={{ left: left(before.length - 1), top: `${freeSpot(percent(before.at(-1)), labelTops)}%` }}
            >
              Before
            </span>
          )}
        </div>
        <div aria-hidden="true" className="relative mt-1 h-4 font-mono text-muted">
          {Array.from({ length: Math.floor(track.laps / 10) + 1 }, (_, index) => index * 10).map((lap) => (
            <span key={lap} className="absolute -translate-x-1/2" style={{ left: left(lap) }}>
              {lap}
            </span>
          ))}
        </div>
        <input
          type="range"
          aria-label="Lap to read"
          aria-valuetext={summary}
          className="w-full accent-muted"
          min={0}
          max={track.laps}
          value={lap}
          onChange={(event) => pick(Number(event.target.value))}
        />
      </div>

      <p className="text-sm">{summary}</p>
      {compare && <Compare config={config} before={compare.before} now={{ history, calls: compare.calls }} lap={lap} />}
      {rewind && (
        <Rewind
          lap={picked !== undefined && picked < last ? picked : undefined}
          calls={rewind.calls}
          onRewind={(lap) => {
            setPicked(undefined)
            rewind.onRewind(lap)
          }}
        />
      )}
      <p className="mt-1 text-xs text-muted">
        Thick line: you. Dashed line: {rivalName}. {before && 'Dotted line: you, before the rewind. '}Thin lines: other cars, which can run off the bottom. When the leader
        pits, every gap jumps.{safetyCarLaps.length > 0 && ' Yellow laps are behind the safety car.'}
        {rainLaps.length > 0 && ' Blue strip: damp track, or brighter for a wet one.'}
      </p>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Show as table</summary>
        {/* Focusable, so it can be scrolled from the keyboard. */}
        <div role="region" aria-label="Gaps by lap" tabIndex={0} className="mt-2 max-h-60 overflow-auto">
          <table className="w-full text-right font-mono text-xs">
            <thead className="sticky top-0 bg-panel text-muted">
              <tr>
                <th scope="col">Lap</th>
                {pair.map(({ id, name }) => (
                  <th key={id} scope="col">
                    {name}
                  </th>
                ))}
                {compare && <th scope="col">Before</th>}
                <th scope="col">Track</th>
              </tr>
            </thead>
            <tbody>
              {history.map(({ lap }) => (
                <tr key={lap}>
                  <th scope="row">{lap}</th>
                  {pair.map(({ id }) => (
                    <td key={id}>
                      {stops(id).includes(lap) && 'PIT '}
                      {gap(id, lap) === undefined ? 'Out' : `+${gap(id, lap)?.toFixed(3)}`}
                    </td>
                  ))}
                  {compare && <td>{beforeText(lap)}</td>}
                  <td>{trackOn(lap) ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
