import { ESLint } from 'eslint'
import { expect, test } from 'vitest'

const eslint = new ESLint()

/** The names of the lint rules that reject this code inside the engine. */
async function rulesBroken(code: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath: 'src/engine/example.ts' })
  return result?.messages.map((message) => message.ruleId) ?? []
}

// The first lint in a process loads every plugin, which can be slow.
const TIMEOUT = 30_000

test.each([
  ['export const a = Math.random()', 'no-restricted-properties'],
  ['export const a = Math.exp(1)', 'no-restricted-properties'],
  ['const { random } = Math\nexport const a = random()', 'no-restricted-syntax'],
  ['const M = Math\nexport const a = M.random()', 'no-restricted-syntax'],
  ['export const a = 2 ** 3', 'no-restricted-syntax'],
  ['export const a = (1.5).toLocaleString()', 'no-restricted-syntax'],
  ["export const a = 'a'.localeCompare('b')", 'no-restricted-syntax'],
  ['export const a = new Date()', 'no-restricted-globals'],
  ['export const a = new Intl.NumberFormat()', 'no-restricted-globals'],
  ['export const a = process.hrtime()', 'no-restricted-globals'],
  ['export const a = performance.now()', 'no-restricted-globals'],
  ['export const a = document.title', 'no-restricted-globals'],
  ["export { drivers } from '../data/drivers'", 'no-restricted-imports'],
])('the engine cannot use: %s', async (code, rule) => {
  expect(await rulesBroken(code)).toContain(rule)
}, TIMEOUT)

test('the engine can use Math.min, Math.max and Math.imul', async () => {
  expect(await rulesBroken('export const a = Math.min(1, Math.max(2, Math.imul(3, 4)))\n')).toEqual([])
}, TIMEOUT)
