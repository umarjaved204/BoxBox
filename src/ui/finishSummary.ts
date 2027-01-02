/** Standard errors on either side that hold the true value 95% of the time. */
const CONFIDENCE = 1.96

/**
 * Sums up one car's finishes. `counts` holds the runs for each position, then the retirements.
 * At least 80% of the finishes are from `best` to `worst`. Retirements count against `topTen`, but
 * not in the average. Positions are missing if it never finished.
 */
export function finishSummary(counts: number[]) {
  const places = counts.slice(0, -1)
  const add = (list: number[]) => list.reduce((sum, count) => sum + count, 0)
  const finishes = add(places)
  const runs = add(counts)
  const retireShare = (runs - finishes) / runs
  const topTen = add(places.slice(0, 10)) / runs
  if (finishes === 0) return { runs, finishes, topTen, retireShare }

  /** The first position by which this share of the finishes is reached. */
  const reached = (share: number) => {
    let sum = 0
    return places.findIndex((count) => (sum += count) >= share * finishes) + 1
  }
  const average = add(places.map((count, index) => count * (index + 1))) / finishes
  return {
    runs,
    finishes,
    likely: places.indexOf(Math.max(...places)) + 1,
    best: reached(0.1),
    worst: reached(0.9),
    average,
    variance: add(places.map((count, index) => count * (index + 1 - average) ** 2)) / finishes,
    topTen,
    retireShare,
  }
}

/**
 * Whether two calls differ by no more than chance could explain, in both the top 10 and the average finish.
 * It treats the runs as unrelated. They share their luck, so the real error is usually smaller.
 */
export function tooClose(a: number[], b: number[]): boolean {
  const [one, two] = [finishSummary(a), finishSummary(b)]
  const within = (difference: number, squaredErrors: number) => Math.abs(difference) <= CONFIDENCE * Math.sqrt(squaredErrors)
  const topTenError = ({ topTen, runs }: typeof one) => (topTen * (1 - topTen)) / runs
  if (!within(one.topTen - two.topTen, topTenError(one) + topTenError(two))) return false
  if (one.average === undefined || two.average === undefined) return one.average === two.average
  return within(one.average - two.average, one.variance / one.finishes + two.variance / two.finishes)
}
