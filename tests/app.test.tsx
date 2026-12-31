import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from '../src/ui/App'

test('the app shows its name and says it is unofficial', () => {
  const html = renderToString(<App />)
  expect(html).toContain('BoxBox')
  expect(html).toContain('Unofficial')
})
