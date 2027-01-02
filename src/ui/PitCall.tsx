import { pitLoss } from '../engine/safetycar'
import { needsSecondCompound } from '../engine/tyres'
import type { CarState, Compound, RaceConfig, RaceState } from '../engine/types'
import { useCallKeys } from './callKey'
import { closeUp, rejoin } from './rejoin'
import { TyreBadge } from './TyreBadge'

const choices = [
  { name: 'Stay out this lap', compound: undefined },
  { name: 'Soft', compound: 'soft' },
  { name: 'Medium', compound: 'medium' },
  { name: 'Hard', compound: 'hard' },
  { name: 'Inter', compound: 'intermediate' },
  { name: 'Wet', compound: 'wet' },
] as const

interface Props {
  config: RaceConfig
  cars: CarState[]
  safetyCar: RaceState['safetyCar']
  /** The lap a call would be for. Undefined when it is too late to stop. */
  lap?: number
  call?: Compound
  onCall: (compound?: Compound) => void
}

export function PitCall({ config, cars, safetyCar, lap, call, onCall }: Props) {
  const { track, tyres, drivers, playerCar } = config
  const open = lap !== undefined
  useCallKeys(open, onCall)

  const cost = pitLoss({ config, safetyCar })
  const { position, behind } = rejoin(safetyCar ? closeUp(cars, track, safetyCar) : cars, playerCar, cost)
  const rival = drivers.find(({ id }) => id === behind)?.name
  const needsCompound = cars.some(({ id, usedCompounds }) => id === playerCar && needsSecondCompound(usedCompounds))

  let message = 'Staying out'
  if (!open) message = 'Too late to stop: only the final lap is left'
  else if (call) message = `Box on lap ${lap} for ${call}`

  return (
    <section
      aria-label="Pit call"
      className={`sticky bottom-0 z-10 -mx-2 mt-auto border-t-2 bg-panel p-2 md:-mx-4 xl:static xl:mx-0 xl:mt-4 xl:rounded-lg xl:border-2 xl:p-3 ${call ? 'border-accent' : 'border-line'}`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <p role="status" className={`rounded px-2 py-0.5 font-semibold ${call ? 'bg-accent text-white' : ''}`}>
            {message}
          </p>
          <p className="hidden text-xs text-muted lg:block">Keys: S, M, H, I, W or 1 to 5 to box, Esc to stay out</p>
        </div>
        <fieldset disabled={!open} className="grid grid-cols-3 gap-2 sm:grid-cols-6 disabled:opacity-50">
          <legend className="sr-only">Call for the next lap</legend>
          {choices.map(({ name, compound }) => (
            <label
              key={name}
              className="relative flex cursor-pointer flex-col items-center justify-center rounded border border-line px-1 py-1.5 text-center text-sm font-semibold has-checked:border-ink has-checked:bg-line has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="call"
                className="sr-only"
                checked={call === compound}
                onChange={() => onCall(compound)}
              />
              <span className="flex items-center">
                {compound && <TyreBadge compound={compound} />}
                {name}
              </span>
              {compound && <span className="text-xs font-normal text-muted">{tyres[compound].cliff} laps*</span>}
            </label>
          ))}
        </fieldset>
        {open && (
          <p className="text-xs text-muted">
            A stop costs {cost} s. If nobody else stops, you rejoin about P{position}
            {rival && `, behind ${rival}`}.{' '}
            {needsCompound && <strong className="text-ink">You still need a second compound. </strong>}
            *Before wear speeds up.
          </p>
        )}
      </div>
    </section>
  )
}
