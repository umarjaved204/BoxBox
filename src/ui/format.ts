import type { Decision } from '../engine/types'

/** 98.42 becomes 1:38.420. */
export function lapTimeText(seconds: number): string {
  // Round first, so 59.9996 becomes 1:00.000 and not 0:60.000.
  const ms = Math.round(seconds * 1000)
  return `${Math.floor(ms / 60_000)}:${((ms % 60_000) / 1000).toFixed(3).padStart(6, '0')}`
}

export function gapText(seconds: number): string {
  return `+${seconds.toFixed(3)}`
}

/** 0.344 becomes 34%. Only 0 and 1 themselves become 0% and 100%. */
export function percentText(share: number): string {
  const percent = Math.round(share * 100)
  if (percent === 0 && share > 0) return 'under 1%'
  if (percent === 100 && share < 1) return 'over 99%'
  return `${percent}%`
}

export function rangeText(best?: number, worst?: number): string {
  return best === worst ? `P${best}` : `P${best} to P${worst}`
}

/** The calls for one lap in words. */
export function callText(decisions: Decision[]): string {
  const pit = decisions.find((decision) => decision.type === 'pit')
  const text = pit ? `Box for ${pit.compound}` : 'Stay out this lap'
  return decisions.some(({ type }) => type === 'safetyCar') ? `${text} and call the safety car` : text
}
