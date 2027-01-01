import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const bannedGlobals = new Set([
  'Date',
  'Intl',
  'globalThis',
  ...Object.keys(globals.browser),
  ...Object.keys(globals.node),
])

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // The engine must be deterministic: no browser or Node APIs, clock, locale or built-in randomness.
    files: ['src/engine/**'],
    rules: {
      'no-restricted-globals': ['error', ...bannedGlobals],
      // Other Math functions and ** can differ between JavaScript engines, which would break replays.
      'no-restricted-properties': ['error', { object: 'Math', allowProperties: ['min', 'max', 'imul'] }],
      'no-restricted-syntax': [
        'error',
        'ImportExpression',
        'BinaryExpression[operator="**"]',
        'AssignmentExpression[operator="**="]',
        {
          selector: ':not(MemberExpression) > Identifier[name="Math"]',
          message: 'Use Math.min, Math.max or Math.imul directly, so the Math rule can check it.',
        },
        {
          selector: 'MemberExpression[property.name=/^(toLocale|localeCompare)/]',
          message: 'Locale results can differ between computers.',
        },
      ],
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)|/\\.\\./', message: 'The engine may only import its own files.' }] },
      ],
    },
  },
)
