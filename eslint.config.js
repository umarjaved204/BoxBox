import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // The engine must be deterministic: no browser APIs, clock or built-in randomness.
    files: ['src/engine/**'],
    rules: {
      'no-restricted-globals': ['error', 'Date', 'globalThis', ...Object.keys(globals.browser)],
      // Other Math functions and ** can differ between JavaScript engines, which would break replays.
      'no-restricted-properties': ['error', { object: 'Math', allowProperties: ['min', 'max', 'imul'] }],
      'no-restricted-syntax': [
        'error',
        'ImportExpression',
        'BinaryExpression[operator="**"]',
        'AssignmentExpression[operator="**="]',
      ],
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)|/\\.\\./', message: 'The engine may only import its own files.' }] },
      ],
    },
  },
)
