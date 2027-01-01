/** Chance of a pass. `advantage` is how many seconds per lap faster the attacker is before traffic. */
export function passChance(advantage: number): number {
  return Math.min(0.9, Math.max(0, 0.5 * (advantage - 0.3)))
}
