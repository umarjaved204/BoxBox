import type { CarId, Decision } from '../engine/types'
import { finishSummary } from './finishSummary'
import { PREDICTION_RUNS, type Prediction } from './raceRunner'

interface Props {
  prediction?: Prediction
  playerCar: CarId
  /** Whether a new prediction can start. */
  open: boolean
  onPredict: () => void
  onCancel: () => void
}

function callText(decisions: Decision[]): string {
  const pit = decisions.find((decision) => decision.type === 'pit')
  const text = pit ? `Box for ${pit.compound}` : 'Stay out this lap'
  return decisions.some(({ type }) => type === 'safetyCar') ? `${text} and call the safety car` : text
}

function resultText(counts: number[]): string {
  const { likely, best, worst, retireShare } = finishSummary(counts)
  if (likely === undefined) return 'You retire in every run.'
  const range = best === worst ? `P${best}` : `P${best} to P${worst}`
  const percent = Math.round(retireShare * 100)
  const retire = retireShare > 0 && percent === 0 ? 'under 1' : percent
  return `Most likely P${likely}. At least 80% of finishes are ${range}. You retire in ${retire}% of runs.`
}

/** Starts and cancels a prediction, and shows its progress and result. */
export function PredictionPanel({ prediction, playerCar, open, onPredict, onCancel }: Props) {
  const counts = prediction?.positionCounts?.[playerCar]
  const running = prediction && !prediction.positionCounts && !prediction.error
  return (
    <section
      aria-label="Prediction"
      className="rounded-lg border border-line bg-panel p-3 text-sm xl:order-last xl:mt-4"
    >
      <div className="flex min-h-24 items-start justify-between gap-4 xl:min-h-20">
        <div className="min-w-0 flex-1 space-y-1">
          {prediction ? (
            <p className="font-semibold">
              Lap {prediction.lap + 1}: {callText(prediction.decisions)}
            </p>
          ) : (
            <p className="text-muted">
              Simulate {PREDICTION_RUNS.toLocaleString('en')} finishes with the call you have chosen for the next lap.
            </p>
          )}
          {running && (
            <progress
              aria-label="Prediction progress"
              className="block h-3 w-full appearance-none [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-accent"
              max={PREDICTION_RUNS}
              value={prediction.done}
            />
          )}
          <p role="status">{counts && resultText(counts)}</p>
          {prediction && !prediction.error && (
            <p className="text-muted">After lap {prediction.lap + 1}, your car pits like a rival.</p>
          )}
          {prediction?.error && (
            <p role="alert" className="text-alert">
              {prediction.error}
            </p>
          )}
        </div>
        {/* One button for both, so it keeps keyboard focus. */}
        <button
          type="button"
          className="shrink-0 rounded border border-line px-3 py-2 font-semibold hover:bg-line disabled:opacity-50"
          disabled={!open && !running}
          onClick={running ? onCancel : onPredict}
        >
          {running ? 'Cancel prediction' : 'Predict finish'}
        </button>
      </div>
    </section>
  )
}
