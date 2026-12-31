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
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
      'no-restricted-syntax': ['error', 'ImportExpression'],
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\./)|/\\.\\./', message: 'The engine may only import its own files.' }] },
      ],
    },
  },
)
