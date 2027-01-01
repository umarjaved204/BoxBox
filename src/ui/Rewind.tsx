import type { Decision } from '../engine/types'

interface Props {
  /** The lap picked on the chart. Undefined while the chart follows the latest lap. */
  lap?: number
  /** Every call made so far. */
  calls: Decision[]
  onRewind: (lap: number) => void
}

/** Goes back to the picked lap, and says what that throws away. */
export function Rewind({ lap, calls, onRewind }: Props) {
  if (lap === undefined) {
    return <p className="flex min-h-11 items-center text-sm text-muted">Pick an earlier lap to rewind to it.</p>
  }
  const removed = calls.filter((call) => call.lap > lap).length
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        className="rounded border border-line px-3 py-2 font-semibold hover:bg-line"
        onClick={() => onRewind(lap)}
      >
        Rewind to {lap === 0 ? 'the start' : `lap ${lap}`}
      </button>
      {removed > 0 && (
        <span className="text-sm text-muted">
          Removes {removed} later {removed === 1 ? 'call' : 'calls'}
        </span>
      )}
    </div>
  )
}
