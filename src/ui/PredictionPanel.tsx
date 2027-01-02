import type { RaceConfig } from '../engine/types'
import { FinishChart } from './FinishChart'
import { finishSummary } from './finishSummary'
import { callText, percentText, rangeText } from './format'
import { PREDICTION_RUNS, type Prediction } from './raceRunner'

interface Props {
  prediction?: Prediction
  config: RaceConfig
  /** Laps completed in the race. */
  lap: number
  /** Hides the chart on narrow screens, where it has its own tab. */
  hideChart: boolean
  /** Whether a new prediction can start. */
  open: boolean
  onPredict: () => void
  onCancel: () => void
}

function resultText(counts: number[]): string {
  const { likely, best, worst, retireShare } = finishSummary(counts)
  if (likely === undefined) return 'You retire in every run.'
  return `Most likely P${likely}. At least 80% of finishes are ${rangeText(best, worst)}. You retire in ${percentText(retireShare)} of runs.`
}

/** Starts and cancels a prediction, and shows its progress and result. */
export function PredictionPanel({ prediction, config, lap, hideChart, open, onPredict, onCancel }: Props) {
  const counts = prediction?.positionCounts?.[config.playerCar]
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
            <p className="text-muted">
              After lap {prediction.lap + 1}, your car pits like a rival.
              {prediction.ms !== undefined && ` Simulated in ${(prediction.ms / 1000).toFixed(1)} s.`}
            </p>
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
      {prediction && (
        <div className={hideChart ? 'max-md:hidden' : ''}>
          <FinishChart
            config={config}
            prediction={prediction}
            before={prediction.lap === lap ? prediction.before : undefined}
          />
        </div>
      )}
    </section>
  )
}
