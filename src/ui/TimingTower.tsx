import { COMPOUND_PENALTY } from '../engine/step'
import type { CarState, Compound, RaceConfig } from '../engine/types'
import { gapText, lapTimeText } from './format'

const badges: Record<Compound, string> = {
  soft: 'border-soft text-soft',
  medium: 'border-medium text-medium',
  hard: 'border-hard text-hard',
}

interface Props {
  config: RaceConfig
  lap: number
  /** In running order. */
  cars: CarState[]
}

export function TimingTower({ config, lap, cars }: Props) {
  const { drivers, playerCar, track } = config
  const teams = [...new Set(drivers.map((driver) => driver.team))]

  function status(car: CarState) {
    if (lap === track.laps && car.usedCompounds.length < 2) return `+${COMPOUND_PENALTY} s penalty`
    return car.pitLaps.includes(lap) ? 'Pit' : ''
  }

  return (
    <section aria-labelledby="tower-title" className="rounded-lg border border-line bg-panel">
      <h2 id="tower-title" className="px-4 py-3 font-display text-xl uppercase">
        Timing tower
      </h2>
      {/* Focusable, so it can be scrolled from the keyboard on a narrow screen. */}
      <div role="region" aria-labelledby="tower-title" tabIndex={0} className="overflow-x-auto">
        <table className="w-full text-sm whitespace-nowrap">
          <thead className="border-y border-line text-xs text-muted uppercase [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium">
            <tr>
              <th scope="col" className="text-right">Pos</th>
              <th scope="col" className="text-left">Driver</th>
              <th scope="col" className="text-left">Team</th>
              <th scope="col" className="text-left">Tyre, laps</th>
              <th scope="col" className="text-right">Gap to leader</th>
              <th scope="col" className="text-right">Interval</th>
              <th scope="col" className="text-right">Last lap</th>
              <th scope="col" className="text-right">Stops</th>
              <th scope="col" className="text-left">Status</th>
            </tr>
          </thead>
          <tbody className="[&_td]:px-3 [&_td]:py-1.5 [&_th]:px-3">
            {cars.map((car, index) => {
              const driver = drivers.find(({ id }) => id === car.id)
              const isPlayer = car.id === playerCar
              const ahead = cars[index - 1]
              const leader = cars[0]
              const hue = (teams.indexOf(driver?.team ?? '') * 360) / teams.length
              return (
                <tr key={car.id} className={`border-b border-line last:border-0 ${isPlayer ? 'bg-accent/25' : ''}`}>
                  <td className="text-right font-mono">{index + 1}</td>
                  <th scope="row" className="text-left font-medium">
                    <span
                      aria-hidden="true"
                      className="mr-2 inline-block h-4 w-1 align-middle"
                      style={{ backgroundColor: `hsl(${hue} 70% 60%)` }}
                    />
                    {driver?.name}
                    {isPlayer && <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-xs text-white">You</span>}
                  </th>
                  <td className="text-muted">{driver?.team}</td>
                  <td className="font-mono">
                    <span
                      aria-hidden="true"
                      className={`mr-2 inline-flex size-5 items-center justify-center rounded-full border-2 text-xs ${badges[car.compound]}`}
                    >
                      {car.compound.charAt(0).toUpperCase()}
                    </span>
                    <span className="sr-only">{car.compound} </span>
                    {car.tyreAge}
                  </td>
                  <td className="text-right font-mono">
                    {ahead && leader ? gapText(car.totalTime - leader.totalTime) : 'Leader'}
                  </td>
                  <td className="text-right font-mono">{ahead ? gapText(car.totalTime - ahead.totalTime) : '-'}</td>
                  <td className="text-right font-mono">{lap === 0 ? '-' : lapTimeText(car.lastLapTime)}</td>
                  <td className="text-right font-mono">{car.pitLaps.length}</td>
                  <td>{status(car)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
