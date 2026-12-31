# Decisions

Newest last. When a choice changes, add an entry that names the one it replaces.

## 1. The name is BoxBox
"Box, box" is the radio call to pit. The tagline is "unofficial race strategy sandbox". Teams, drivers and the track are fictional, and there are no official logos.

## 2. Everything runs in the browser
The budget is $0 and nothing needs a server. The cost is no accounts and no shared races.

## 3. The race advances one lap at a time
Strategy calls are made per lap, so finer steps would add work without adding choices. The cost is that on-track battles are approximate.

## 4. Random numbers are keyed, not drawn in sequence
With a sequential generator, one extra draw changes every later one, so a new pit call would reshuffle the whole race. Keying by seed, lap, car and purpose keeps unrelated luck unchanged and makes comparisons fair.

## 5. Rewind replays from the grid
At most 50 steps for 20 cars should be fast enough, and replay has to exist anyway. Add snapshots only if measurements show a problem.

## 6. Rivals follow rules and react after a rewind
Undercuts mean little if rivals ignore them. Fixed rules are easy to test and need no log entries, because the engine can recalculate them. After a rewind, rivals respond to the new situation instead of repeating their old stops.

## 7. Predictions use different seeds from the live race
Reusing the race seed would reveal the exact safety cars to come. Each run gets its own seed, and state never stores a future outcome.

## 8. Two compounds are required, with a 30 s penalty
The rule forces at least one stop. A time penalty keeps the car in the results, which is easier to understand and compare than a disqualification.

## 9. A safety car starts on the lap after its trigger
The player sees it before making the first call it affects. The cost is that a stop on the trigger lap always pays the full pit loss.

## 10. The player controls one of 20 cars on one track
One car keeps the decisions focused. The track is stored as JSON, so more can be added without engine changes.

## 11. Predictions get their own worker
Long runs cannot block the live race, and cancelling is simply terminating the worker.
