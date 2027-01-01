import type { Track } from '../engine/types'

interface Props {
  track: Track
  /** Whether it is out on the next lap. */
  out: boolean
  /** The lap a call would be for. Undefined when it is out or too late for one. */
  lap?: number
  called: boolean
  onCall: (called: boolean) => void
}

/** Says when the safety car is out, and lets the player call one. */
export function SafetyCar({ track, out, lap, called, onCall }: Props) {
  let message = 'No safety car'
  if (out) {
    message = `Safety car: a stop on the next lap costs ${track.safetyCarPitLoss} s instead of ${track.pitLoss} s`
  } else if (called && lap) message = `Safety car called on lap ${lap}, out from lap ${lap + 1}`

  const active = out || called
  return (
    <div
      className={`flex min-h-12 flex-wrap items-center justify-between gap-2 rounded border px-3 py-1.5 text-sm ${active ? 'border-medium' : 'border-line'}`}
    >
      <p role="status" className={active ? 'font-semibold text-medium' : 'text-muted'}>
        {message}
      </p>
      {!out && (
        <button
          type="button"
          className="rounded border border-line px-3 py-1.5 font-semibold hover:bg-line disabled:opacity-50"
          disabled={lap === undefined}
          onClick={() => onCall(!called)}
        >
          {called ? 'Cancel safety car' : 'Call safety car'}
        </button>
      )}
    </div>
  )
}
