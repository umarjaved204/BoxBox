import { useRef, useState, type SubmitEvent } from 'react'
import { tracks } from '../data/tracks'
import type { Track } from '../engine/types'
import { parseSeed, SEED_RULE } from './seed'
import { trackFacts } from './track'

interface Props {
  /** The track of the race on screen, which the choice starts on. */
  current: Track
  onOpen: () => void
  /** Without a seed, the race gets a random one. */
  onStart: (track: Track, seed?: number) => void
}

export function NewRaceDialog({ current, onOpen, onStart }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [track, setTrack] = useState(current)
  const [text, setText] = useState('')
  const [invalid, setInvalid] = useState(false)

  function open() {
    setTrack(current)
    setText('')
    setInvalid(false)
    onOpen()
    dialog.current?.showModal()
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const typed = text.trim()
    const seed = parseSeed(typed)
    if (typed !== '' && seed === undefined) {
      setInvalid(true)
      return
    }
    dialog.current?.close()
    onStart(track, seed)
  }

  return (
    <>
      <button type="button" className="rounded border border-line px-4 py-2 font-semibold hover:bg-line" onClick={open}>
        New race
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="new-race-title"
        className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-panel p-4 text-ink backdrop:bg-black/70"
      >
        <form onSubmit={submit} className="space-y-4">
          <h2 id="new-race-title" className="font-display text-xl uppercase">
            New race
          </h2>
          <p className="text-sm text-muted">This ends the current race, and you will lose it.</p>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm">Track</legend>
            {tracks.map((option) => (
              <label
                key={option.track.id}
                className="flex cursor-pointer items-start gap-3 rounded border border-line px-3 py-2 has-checked:border-ink has-checked:bg-line has-focus-visible:outline-2"
              >
                <input
                  type="radio"
                  name="track"
                  className="mt-1 accent-accent outline-none"
                  checked={option.track.id === track.id}
                  onChange={() => setTrack(option.track)}
                />
                <span>
                  <span className="block font-semibold">{option.track.name}</span>
                  <span className="block text-sm text-muted">{trackFacts(option.track)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="new-race-seed" className="text-sm">
              Seed (leave empty for a random one)
            </label>
            <input
              id="new-race-seed"
              className="mt-1 w-full rounded border border-muted bg-page px-3 py-2 font-mono"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
              aria-invalid={invalid}
              aria-describedby={invalid ? 'new-race-problem' : undefined}
            />
            {invalid && (
              <p id="new-race-problem" role="alert" className="mt-1 text-sm text-alert">
                {SEED_RULE}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded border border-line px-4 py-2" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button type="submit" className="rounded bg-accent px-4 py-2 font-semibold text-white">
              Start race
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
