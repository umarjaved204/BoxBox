import type { CarId } from '../engine/types'
import type { RaceView } from './raceState'

/**
 * Each car's gap to the leader in seconds. The index is the lap, starting with the grid.
 * A retired car's list ends with the last lap it completed.
 */
export function gapsToLeader(history: RaceView['history']): Map<CarId, number[]> {
  const gaps = new Map<CarId, number[]>()
  for (const { cars } of history) {
    const leader = cars[0]?.totalTime ?? 0
    for (const { id, totalTime, retiredOnLap } of cars) {
      if (retiredOnLap) continue
      const gap = totalTime - leader
      const list = gaps.get(id)
      if (list) list.push(gap)
      else gaps.set(id, [gap])
    }
  }
  return gaps
}

/** The bottom of the chart and its grid lines, in whole seconds, with some room under `largest`. */
export function gapScale(largest: number): { max: number; ticks: number[] } {
  const target = Math.max(5, largest * 1.1)
  const step = [1, 2, 5, 10, 20, 50].find((size) => target / size <= 5) ?? 100
  const count = Math.ceil(target / step)
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) }
}

/** The height of a chart label, in percent of the chart on a phone. */
export const LABEL = 8

/** The top of a label as close to `line` as it can be without covering the labels at `taken`. All in percent. */
export function freeSpot(line: number, taken: number[]): number {
  const centred = line - LABEL / 2
  const free = [centred, ...taken.flatMap((top) => [top - LABEL, top + LABEL])].filter((spot) =>
    taken.every((top) => Math.abs(top - spot) >= LABEL),
  )
  return free.sort((a, b) => Math.abs(a - centred) - Math.abs(b - centred))[0] ?? centred
}

/** One lap in words, from both gaps to the leader. A car without a gap has retired. */
export function lapSummary(lap: number, mine: number | undefined, theirs: number | undefined, rival: string): string {
  const place = (gap?: number) => {
    if (gap === undefined) return 'out'
    return gap === 0 ? 'leading' : `+${gap.toFixed(3)}`
  }
  if (mine === undefined || theirs === undefined) return `Lap ${lap}: You: ${place(mine)}. ${rival}: ${place(theirs)}.`
  const difference = Math.abs(mine - theirs).toFixed(3)
  let result = `you are ${difference} s behind ${rival}`
  if (mine < theirs) result = `you are ${difference} s ahead of ${rival}`
  if (difference === '0.000') result = `you are level with ${rival}`
  return `Lap ${lap}: ${result}. You: ${place(mine)}. ${rival}: ${place(theirs)}.`
}
