import type { RaceState, Track } from '../engine/types'
import { rainLikelihood } from '../engine/weather'

const names = { dry: 'Dry track', damp: 'Damp track', wet: 'Wet track' }

interface Props {
  track: Track
  /** Laps completed. */
  lap: number
  weather: RaceState['weather']
}

/** The track on the next lap, and the forecast. */
export function Weather({ track, lap, weather: { track: condition, raining, front } }: Props) {
  let now = names[condition]
  if (raining) now += ', raining'
  else if (condition !== 'dry') now += ', the rain has stopped'

  const chance = front === null ? 0 : rainLikelihood(front, track.laps - lap - 1)
  let forecast = condition === 'dry' ? 'No rain in the forecast' : ''
  if (front !== null) {
    forecast = chance
      ? `Rain expected in ${front} ${front === 1 ? 'lap' : 'laps'} (lap ${lap + front + 1}), ${Math.round(chance * 100)}% likely`
      : 'Rain expected after the finish'
  }

  const active = condition !== 'dry' || chance > 0
  return (
    <div
      className={`flex min-h-12 flex-wrap items-center justify-between gap-x-4 rounded border px-3 py-1.5 text-sm ${active ? 'border-wet' : 'border-line'}`}
    >
      {/* Only the track is announced. The forecast changes on most laps. */}
      <p role="status" className={condition === 'dry' ? 'text-muted' : 'font-semibold text-wet'}>
        {now}
      </p>
      <p className={chance > 0 ? 'font-semibold text-wet' : 'text-muted'}>{forecast}</p>
    </div>
  )
}
