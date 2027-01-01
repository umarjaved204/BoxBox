/** 98.42 becomes 1:38.420. */
export function lapTimeText(seconds: number): string {
  // Round first, so 59.9996 becomes 1:00.000 and not 0:60.000.
  const ms = Math.round(seconds * 1000)
  return `${Math.floor(ms / 60_000)}:${((ms % 60_000) / 1000).toFixed(3).padStart(6, '0')}`
}

export function gapText(seconds: number): string {
  return `+${seconds.toFixed(3)}`
}
