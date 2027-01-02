/**
 * Sums up one car's finishes. `counts` holds the runs for each position, then the retirements.
 * At least 80% of the finishes are from `best` to `worst`. Positions are missing if it never finished.
 */
export function finishSummary(counts: number[]) {
  const places = counts.slice(0, -1)
  const finishes = places.reduce((sum, count) => sum + count, 0)
  const retired = counts.at(-1) ?? 0
  const retireShare = retired / (finishes + retired)
  if (finishes === 0) return { retireShare }

  /** The first position by which this share of the finishes is reached. */
  const reached = (share: number) => {
    let sum = 0
    return places.findIndex((count) => (sum += count) >= share * finishes) + 1
  }
  return {
    likely: places.indexOf(Math.max(...places)) + 1,
    best: reached(0.1),
    worst: reached(0.9),
    retireShare,
  }
}
