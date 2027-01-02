import type { RaceConfig } from '../engine/types'
import type { PositionCounts } from '../worker/messages'
import { finishSummary, tooClose } from './finishSummary'
import { callText, percentText, rangeText } from './format'
import type { Prediction } from './raceRunner'

interface Props {
  config: RaceConfig
  prediction: Prediction
  /** An earlier prediction from the same lap, with another call. */
  before?: Prediction
}

/** The share of runs that end in each position. An earlier call is an outline over the bars. */
export function FinishChart({ config, prediction, before }: Props) {
  const { drivers, playerCar } = config
  const calls = [
    { prediction, swatch: 'bg-accent', bar: 'fill-accent' },
    ...(before ? [{ prediction: before, swatch: 'border-2 border-ink', bar: 'fill-none stroke-ink' }] : []),
  ].flatMap(({ prediction: { decisions, positionCounts }, swatch, bar }) => {
    const counts = positionCounts?.[playerCar]
    if (!counts) return []
    const runs = counts.reduce((sum, count) => sum + count, 0)
    const shares = counts.map((count) => count / runs)
    return [{ name: callText(decisions), swatch, bar, counts, shares, summary: finishSummary(counts) }]
  })
  const [first, second] = calls
  if (!first) return null

  const places = drivers.length
  const placeName = (index: number) => (index === places ? 'Out' : `P${index + 1}`)
  const highest = Math.max(...calls.flatMap(({ shares }) => shares)) * 100
  const gap = highest > 50 ? 20 : 10
  const max = Math.ceil(highest / gap) * gap
  const ticks = Array.from({ length: max / gap + 1 }, (_, index) => index * gap)
  // Retirements stand apart from the positions.
  const width = places + 1.5
  const left = (index: number) => (index === places ? places + 0.5 : index)

  return (
    <div className="mt-3 border-t border-line pt-3">
      <table aria-label="Predicted finish" className="w-full text-left [&_td]:py-1 [&_th]:py-1 [&_th]:pr-2">
        <thead className="text-xs text-muted">
          <tr>
            <th scope="col">Call</th>
            <th scope="col">Most likely</th>
            <th scope="col">Top 10</th>
            <th scope="col">Retire</th>
          </tr>
        </thead>
        <tbody>
          {calls.map(({ name, swatch, summary }) => (
            <tr key={name}>
              <th scope="row" className="font-normal">
                <span aria-hidden="true" className={`mr-2 inline-block size-3 ${swatch}`} />
                {name}
              </th>
              <td className="font-mono text-lg">{summary.likely ? `P${summary.likely}` : '-'}</td>
              <td className="font-mono text-lg">{percentText(summary.topTen)}</td>
              <td className="font-mono text-lg">{percentText(summary.retireShare)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {second && tooClose(first.counts, second.counts) && (
        <p className="mt-1 font-semibold">These two calls are too close to separate.</p>
      )}

      <div className="mt-5 ml-9 text-xs">
        <div role="img" aria-label="Share of runs for each finishing position. The table below has the numbers." className="relative h-40 md:h-48">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(tick / max) * 100}%` }}>
              <span className="absolute right-full -translate-y-1/2 pr-1 font-mono text-muted">{tick}%</span>
            </div>
          ))}
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full overflow-visible"
            viewBox={`0 0 ${width} ${max}`}
            preserveAspectRatio="none"
          >
            {calls.map(({ name, shares, bar }) =>
              shares.map(
                (share, index) =>
                  share > 0 && (
                    <rect
                      key={`${name} ${index}`}
                      x={left(index) + 0.12}
                      y={max - share * 100}
                      width={0.76}
                      height={share * 100}
                      className={bar}
                      strokeWidth={2}
                      vectorEffect="non-scaling-stroke"
                    />
                  ),
              ),
            )}
          </svg>
        </div>
        <div aria-hidden="true" className="relative mt-1 h-4 font-mono text-muted">
          {Array.from({ length: places + 1 }, (_, index) => index)
            .filter((index) => index === 0 || index === places || (index + 1) % 5 === 0)
            .map((index) => (
              <span
                key={index}
                // On a phone, the last position would touch Out.
                className={`absolute -translate-x-1/2 ${index === places - 1 ? 'max-sm:hidden' : ''}`}
                style={{ left: `${((left(index) + 0.5) / width) * 100}%` }}
              >
                {placeName(index)}
              </span>
            ))}
        </div>
      </div>

      <details className="mt-2">
        <summary className="cursor-pointer text-muted">Show as table</summary>
        <table aria-label="Share of runs by position" className="mt-2 w-full text-right font-mono text-xs">
          <thead className="text-muted">
            <tr>
              <th scope="col">Finish</th>
              {calls.map(({ name }) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {first.shares.map((_, index) => (
              <tr key={index}>
                <th scope="row">{placeName(index)}</th>
                {calls.map(({ name, shares }) => (
                  <td key={name}>{percentText(shares[index] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {prediction.positionCounts && <Field config={config} positionCounts={prediction.positionCounts} />}
    </div>
  )
}

/** Every car in the order of its average finish. */
function Field({ config: { drivers, playerCar }, positionCounts }: { config: RaceConfig; positionCounts: PositionCounts }) {
  const cars = drivers
    .map(({ id, name }) => ({ id, name, ...finishSummary(positionCounts[id] ?? []) }))
    .sort((a, b) => (a.average ?? Infinity) - (b.average ?? Infinity) || 0)
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-muted">Predicted order of the field</summary>
      <table aria-label="Predicted order of the field" className="mt-2 w-full text-right text-xs [&_td]:py-0.5">
        <thead className="text-muted">
          <tr>
            <th scope="col" className="text-left">
              Driver
            </th>
            <th scope="col">Average</th>
            <th scope="col">80% range</th>
            <th scope="col">Retire</th>
          </tr>
        </thead>
        <tbody>
          {cars.map(({ id, name, average, best, worst, retireShare }) => (
            <tr key={id} className={id === playerCar ? 'bg-accent/25 font-semibold' : ''}>
              <th scope="row" className="text-left font-[inherit]">
                {name}
                {id === playerCar && ' (you)'}
              </th>
              <td className="font-mono">{average === undefined ? 'Out' : average.toFixed(1)}</td>
              <td className="font-mono">{average === undefined ? '-' : rangeText(best, worst)}</td>
              <td className="font-mono">{percentText(retireShare)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
