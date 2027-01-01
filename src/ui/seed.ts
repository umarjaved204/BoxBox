/** Reads `?seed=` from the page address. Without a valid one, picks a random seed. */
export function chooseSeed(search: string): { seed: number; problem?: string } {
  const text = new URLSearchParams(search).get('seed')
  const seed = Number(text) | 0
  if (text !== null && /^-?\d+$/.test(text) && Number(text) === seed) return { seed }

  const random = { seed: Math.floor(Math.random() * 2 ** 31) }
  if (text === null) return random
  return {
    ...random,
    problem:
      'The seed in the address is not valid, so this race uses a random one. A seed is a whole number from -2147483648 to 2147483647.',
  }
}
