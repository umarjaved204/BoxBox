import type { ToRaceWorker } from './messages'
import { handleMessage, type LiveRace } from './race'

let race: LiveRace | undefined

self.onmessage = (event: MessageEvent<ToRaceWorker>) => {
  const result = handleMessage(race, event.data)
  race = result.race
  self.postMessage(result.reply)
}
