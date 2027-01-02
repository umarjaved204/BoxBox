import type { ToPredictionWorker } from './messages'
import { predict } from './prediction'

self.onmessage = (event: MessageEvent<ToPredictionWorker>) => {
  predict(event.data, (message) => self.postMessage(message))
}
