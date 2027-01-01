export const SEED_RULE = 'A seed is a whole number from -2147483648 to 2147483647.'

/** The seed written in `text`, or undefined if it is not a 32-bit integer. */
export function parseSeed(text: string): number | undefined {
  const seed = Number(text) | 0
  return /^-?\d+$/.test(text) && Number(text) === seed ? seed : undefined
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** Reads `?seed=` from the page address. Without a valid one, picks a random seed. */
export function chooseSeed(search: string): { seed: number; problem?: string } {
  const text = new URLSearchParams(search).get('seed')
  if (text === null) return { seed: randomSeed() }
  const seed = parseSeed(text)
  if (seed !== undefined) return { seed }
  return {
    seed: randomSeed(),
    problem: `The seed in the address is not valid, so this race uses a random one. ${SEED_RULE}`,
  }
}
