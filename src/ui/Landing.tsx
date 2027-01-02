import { useState, type ReactNode } from 'react'
import { defaultTrack, tracks } from '../data/tracks'
import { COMPOUND_PENALTY, createRace, step } from '../engine/step'
import type { Compound } from '../engine/types'
import { raceConfig } from './App'
import { GapChart } from './GapChart'
import { Hero } from './Hero'
import { primaryLink, secondaryLink } from './links'
import { PREDICTION_RUNS } from './raceRunner'
import { trackFacts } from './track'
import { TyreBadge } from './TyreBadge'

/** In this race, boxing on lap 16 undercuts Haddix and lap 17 is too late (tests/undercut.test.ts). */
const example = { config: raceConfig(297, defaultTrack), rival: 10, lap: 16 }
const { track, tyres, drivers } = example.config

const lapCounts = tracks.map(({ track }) => track.laps)

const compounds: { compound: Compound; name: string; use: string }[] = [
  { compound: 'soft', name: 'Soft', use: 'Fastest when new, but wears out first.' },
  { compound: 'medium', name: 'Medium', use: 'Between soft and hard.' },
  { compound: 'hard', name: 'Hard', use: 'Slowest of the three when new, but lasts longest.' },
  { compound: 'intermediate', name: 'Intermediate', use: 'Best on a damp track.' },
  { compound: 'wet', name: 'Wet', use: 'Best on a wet track.' },
]

function exampleRace() {
  let state = createRace(example.config)
  const history = [state]
  while (state.lap < track.laps) {
    const boxes = state.lap + 1 === example.lap
    state = step(state, boxes ? [{ lap: example.lap, type: 'pit', compound: 'hard' }] : [])
    history.push(state)
  }
  return history
}

export function Landing() {
  const [history] = useState(exampleRace)
  const [rival, setRival] = useState(example.rival)

  return (
    <>
      <Hero />

      <main className="mx-auto max-w-5xl space-y-16 px-4 py-12">
        <section aria-labelledby="example-title" className="space-y-4">
          <h2 id="example-title" className="font-display text-4xl uppercase">
            One lap decides it
          </h2>
          <p className="max-w-prose text-muted">
            This is a full race from the simulator, at {track.name} with seed {example.config.seed}. You start just behind Noor Haddix and
            box on lap {example.lap}. Haddix stops a lap later and comes out behind you. Move along the chart to read
            any lap.
          </p>
          <GapChart config={example.config} history={history} rival={rival} onRival={setRival} />
          <p className="max-w-prose text-muted">
            Try it yourself: box for hards on lap {example.lap}. Then run it again and wait until lap{' '}
            {example.lap + 1}, which is too late.
          </p>
          <a href={`/?seed=${example.config.seed}#race`} className={secondaryLink}>
            Play this race
          </a>
        </section>

        <section aria-labelledby="tracks-title" className="space-y-4">
          <h2 id="tracks-title" className="font-display text-4xl uppercase">
            Pick a track
          </h2>
          <p className="max-w-prose text-muted">Each track has its own tyre wear, stop cost and weather.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tracks.map(({ track, about }) => (
              <li key={track.id} className="flex flex-col items-start rounded-lg border border-line bg-panel p-4">
                <h3 className="text-lg font-semibold">{track.name}</h3>
                <p className="mt-1">{about}</p>
                <p className="mt-1 mb-3 text-sm text-muted">{trackFacts(track)}</p>
                <a href={`/?track=${track.id}#race`} className="mt-auto underline underline-offset-4">
                  Race at {track.name}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-6 space-y-6">
          <h2 id="how-title" className="font-display text-4xl uppercase">
            How it works
          </h2>
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            <Topic title="Your job">
              You run one car in a {drivers.length}-car race over {Math.min(...lapCounts)} to {Math.max(...lapCounts)} laps, depending on
              the track. The car drives itself. You decide when it stops and which tyres it gets, and try to finish as
              high as you can.
            </Topic>
            <Topic title="Making a stop">
              Pick a tyre and the car boxes at the end of the next lap. You can change your mind until that lap starts.
              A stop costs {track.pitLoss} s at {track.name}, and there are no stops on the final lap.
            </Topic>
            <Topic title="Two compounds">
              Use at least two different compounds, or {COMPOUND_PENALTY} s is added to your time at the finish.
              Fitting an intermediate or wet tyre lifts this rule.
            </Topic>
            <Topic title="The undercut">
              If you are stuck behind a car, stop first. Your new tyres are faster than its old ones, so you can be
              ahead once it has stopped too. Stop too late and it stays in front.
            </Topic>
            <Topic title="Safety car">
              A retirement or an incident can bring out the safety car from the next lap. Nobody can pass, and a stop
              costs {track.safetyCarPitLoss} s instead of {track.pitLoss} s at {track.name}. Gaps hold on its first lap, then close up,
              so stop early. You can also call one yourself and see what it does to the race.
            </Topic>
            <Topic title="Rain">
              The forecast says when rain is expected and how likely it is. Rain can be late or miss, but it is never
              early. It makes the track damp, then maybe wet, and the track dries step by step once the rain stops. On
              the wrong tyres you lose many seconds a lap.
            </Topic>
            <Topic title="Retirements">
              Any car can break down, including yours. Pit calls never change who retires, or when.
            </Topic>
          </div>
          <dl className="grid gap-3 sm:grid-cols-3">
            {compounds.map(({ compound, name, use }) => (
              <div key={compound} className="rounded-lg border border-line bg-panel p-4">
                <dt className="flex items-center font-semibold">
                  <TyreBadge compound={compound} />
                  {name}
                </dt>
                <dd className="mt-2 text-sm text-muted">
                  {use} Wear speeds up after about {tyres[compound].cliff} laps.
                </dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            <Topic title="Rewind">
              Pick an earlier lap on the gap chart and go back to it, even after the finish. Your later calls are
              removed, and the luck stays the same: the same cars retire on the same laps, and the same rain falls.
              Rivals can answer your new calls differently.
            </Topic>
            <Topic title="Compare">
              After a rewind, your earlier run stays on the gap chart as a dotted line. A table shows both runs on the
              same lap: position, race time and stops.
            </Topic>
            <Topic title="Predictions">
              Predict finish plays the rest of the race {PREDICTION_RUNS.toLocaleString('en')} times with your call for
              the next lap, and shows where you finish. After that lap, your car pits like a rival, so a good plan of
              your own can beat it. Predict another call from the same lap to compare the two. It never knows what will
              really happen.
            </Topic>
            <Topic title="Seeds">
              The seed sets the luck in a race. The same seed and the same calls always give the same result, so you can
              replay a race and change one decision. Add <code className="font-mono text-ink">?seed=42</code> to the
              address to share one. The address also holds the track, such as{' '}
              <code className="font-mono text-ink">?track=spa&seed=42</code>.
            </Topic>
            <Topic title="Keys">
              Space plays or pauses. S, M, H, I and W call a stop for soft, medium, hard, intermediate or wet, and so
              do 1 to 5. Esc stays out.
            </Topic>
          </div>
          <a href="#race" className={primaryLink}>
            Start race
          </a>
        </section>
      </main>

      <footer className="border-t border-line px-4 py-6 text-center text-sm text-muted">
        <p>
          All teams and drivers are fictional. BoxBox is unofficial and not connected to any racing series, team, circuit
          or governing body.
        </p>
        <p className="mt-2">
          Lap times, stop costs and tyre wear at the real circuits are based on data from{' '}
          <a href="https://openf1.org/" className="underline underline-offset-4">
            OpenF1
          </a>
          , licensed under{' '}
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" className="underline underline-offset-4">
            CC BY-NC-SA 4.0
          </a>
          .
        </p>
      </footer>
    </>
  )
}

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  )
}
