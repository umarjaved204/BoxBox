import { useEffect } from 'react'
import type { Compound } from '../engine/types'

type Key = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'repeat' | 'target'>

const calls = new Map<string, Compound | undefined>([
  ['s', 'soft'],
  ['1', 'soft'],
  ['m', 'medium'],
  ['2', 'medium'],
  ['h', 'hard'],
  ['3', 'hard'],
  ['i', 'intermediate'],
  ['4', 'intermediate'],
  ['w', 'wet'],
  ['5', 'wet'],
  ['escape', undefined],
])

/** The pit call a key press makes, where no compound means stay out. Null if it makes none. */
export function callFromKey(event: Key): { compound?: Compound } | null {
  const key = event.key.toLowerCase() // Caps Lock gives S instead of s.
  if (!calls.has(key) || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return null
  if ((event.target as Element | null)?.closest?.('input:not([type="radio"], [type="range"]), select, textarea')) return null
  return { compound: calls.get(key) }
}

/** Makes pit calls from the keyboard, unless a dialog is open. */
export function useCallKeys(enabled: boolean, onCall: (compound?: Compound) => void) {
  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      const call = callFromKey(event)
      if (call && !document.querySelector('dialog[open]')) onCall(call.compound)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, onCall])
}
