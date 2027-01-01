import { useEffect, useSyncExternalStore } from 'react'
import { App } from './App'
import { Landing } from './Landing'

/** The race has its own address, and a link with a seed goes straight to it. */
export function isRace({ search, hash }: Pick<Location, 'search' | 'hash'>): boolean {
  return hash === '#race' || new URLSearchParams(search).has('seed')
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function Site() {
  const race = useSyncExternalStore(subscribe, () => isRace(window.location))

  useEffect(() => {
    // The browser looks for the linked section before React has drawn it.
    if (race) window.scrollTo(0, 0)
    else document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [race])

  return race ? <App search={window.location.search} /> : <Landing />
}
