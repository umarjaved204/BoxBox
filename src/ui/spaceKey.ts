import { useEffect } from 'react'

type Key = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'target'>

/** True if this is a plain Space press that the focused element has no use for. */
export function isPlayKey({ key, ctrlKey, altKey, metaKey, target }: Key): boolean {
  if (key !== ' ' || ctrlKey || altKey || metaKey) return false
  // Space does nothing on a selected radio button or a slider, so it still plays after using one.
  const usesSpace = 'button, a, summary, select, textarea, input:not([type="radio"], [type="range"])'
  return !(target as Element | null)?.closest?.(usesSpace)
}

/** Calls `toggle` when Space is pressed, unless a dialog is open. */
export function useSpaceKey(enabled: boolean, toggle: () => void) {
  useEffect(() => {
    if (!enabled) return
    function onKeyDown(event: KeyboardEvent) {
      if (!isPlayKey(event) || document.querySelector('dialog[open]')) return
      event.preventDefault() // Stops the page scrolling, also while the key is held down.
      if (!event.repeat) toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled, toggle])
}
