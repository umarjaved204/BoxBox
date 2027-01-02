# Tyre calibration

Estimates how fast tyres wear in real dry races, to check the hand-picked values in `src/data/tyres.json`.
It runs by hand on a computer. The game, the site and CI never run it.

## Data, credit and licence

The race data comes from [OpenF1](https://openf1.org/), a free and unofficial API. OpenF1 licenses its data under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). That licence applies to the OpenF1 data, not to the code in this repository.

No downloaded data is in the repository. It stays in `.cache`, which Git ignores. The script sends at most one request every 2.1 seconds, because OpenF1 allows 30 a minute, and never downloads a file twice.

## How to run it

Python 3.12, from this folder, in PowerShell:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python download.py
.venv\Scripts\python laps.py
.venv\Scripts\python check_laps.py
.venv\Scripts\python check_fit.py
.venv\Scripts\python fit.py
```

The first download takes 10 to 15 minutes. `laps.py` counts the laps kept and dropped, and the two `check_` files test the scripts on made-up races.

The limits for using a fitted value are in [RULE.md](RULE.md). They were written before the fit was run.

## Which laps count

Dry Grands Prix from 2023, 2024 and 2025, without sprints. A race is left out if anyone used a rain tyre, or if rain was measured between its first and last lap.

These laps are dropped:

- the first lap
- laps into and out of the pits
- laps with any yellow flag, red flag or safety car on the track
- laps that start or end less than 2 seconds behind another car, lapped or not
- laps more than 5% slower than the driver's median clean lap
- laps with no time or no reliable tyre

| Season | Dry races used | Laps kept | Close to a car | Flag or safety car | Pit laps | Other |
|---|---|---|---|---|---|---|
| 2023 | 18 | 7,625 | 8,815 | 1,433 | 1,300 | 517 |
| 2024 | 20 | 9,096 | 9,977 | 1,016 | 1,239 | 620 |
| 2025 | 20 | 8,804 | 10,972 | 1,466 | 1,259 | 571 |

## Checks on the data, before any fit

- **Stint starts are wrong in six races.** Melbourne, Montreal and Monaco can list stints one lap early: Melbourne and Montreal 2023, Melbourne and Monaco 2024, Monaco and Montreal 2025. That would put the wrong tyre and age on some laps.
- **Pit-out laps are right.** In 22 dry races, including those six, they match the pit stops from [Jolpica](https://github.com/jolpica/jolpica-f1) on every lap. So the script starts each stint at the pit-out lap, and takes only the compound and starting age from OpenF1's stint list.
- **Stints that cannot be matched are dropped.** This removes 9 of 1,156 driver races.
- **Compounds look right in the two races checked.** In Canada 2023 all 20 drivers match the table published by PitPass. In Austria 2023 four differ, but OpenF1's share of laps (54.55% hard, 45.31% medium) matches the figures from Pirelli, and the PitPass version would not. Two stints in all the races have an unknown compound and are not used.
- **Starting ages are not always right.** In those two races, a few sets listed as new by OpenF1 are listed as used by PitPass. Their real age is probably a few laps higher.
- **Flags look complete.** Every flag that is never cleared starts in the last minute of the race or later. In four races the whole field was slow for one lap after a restart, or behind a safety car, without a flag. The other filters drop all of those laps.
- **2023 Imola is missing** because the race was cancelled.
