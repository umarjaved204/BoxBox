# Tyre calibration

Estimates how fast tyres wear in real dry races, to check the hand-picked values in `src/data/tyres.json`.
It also measures the real circuits in the game. It runs by hand on a computer. The game, the site and CI never run it.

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
.venv\Scripts\python circuits.py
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

## Results

**No value passed the rule, so the game keeps its hand-picked values.** Fitted on 14,759 laps from 2023 and 2024, and tested on 7,234 laps from 2025, all up to today's cliffs. Two runs gave identical numbers.

| Value | Today | Fitted, fuel at 0.030 | 95% range | ± | Limit | Fitted, fuel at 0.025 to 0.035 | Result |
|---|---|---|---|---|---|---|---|
| Medium offset (s) | 0.500 | 0.444 | 0.195 to 0.664 | 0.235 | 0.150 | 0.644 to 0.245 | Keep: too uncertain |
| Hard offset (s) | 0.800 | 0.445 | 0.181 to 0.671 | 0.245 | 0.150 | 0.607 to 0.282 | Keep: too uncertain |
| Soft wear (s per lap) | 0.090 | 0.107 | 0.076 to 0.135 | 0.030 | 0.010 | 0.115 to 0.099 | Keep: too uncertain |
| Medium wear (s per lap) | 0.055 | 0.057 | 0.047 to 0.066 | 0.009 | 0.010 | 0.053 to 0.061 | Keep: order not clear |
| Hard wear (s per lap) | 0.035 | 0.054 | 0.045 to 0.062 | 0.008 | 0.010 | 0.045 to 0.062 | Keep: order not clear |

Fitted from [OpenF1](https://openf1.org/) data, which is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). That licence applies to the data, not to the code. The lap filter above and the fit are changes made here.

- **Order.** The wear order held in 76.0% of resamples with fuel at 0.030, 94.8% at 0.025 and 42.2% at 0.035. The rule needs 95% in all three. The data cannot say that mediums wear faster than hards.
- **2025.** Average error in seconds per lap, for information, because no mix was left to test:

| Fuel (s per kg) | Today's values | All five fitted values | No wear |
|---|---|---|---|
| 0.030 | 0.476 | 0.481 | 0.564 |
| 0.025 | 0.481 | 0.482 | 0.546 |
| 0.035 | 0.501 | 0.502 | 0.602 |

- **Cliffs.** Real laps past today's cliffs show no sudden loss. They were 0.1 to 1.0 s faster than the fitted straight line, where the game adds time. This does not show that cliffs do not exist, because teams mostly keep going on tyres that still work.
- **Tracks.** Wear in single races was 0.3 to 1.5 times the fit for the middle 80% of races. This is a rough guide for track wear factors, and part of the spread is noise.

## Limits

- Soft, medium and hard are labels. The real rubber behind them changes from race to race.
- Drivers look after their tyres, so real wear is understated.
- Fuel load is not in the data. It is assumed to fall evenly from 110 kg to zero. It falls lap for lap as tyres age, so a wrong guess moves every wear value.
- The track usually gets faster during a race. That also hides some wear.

## Circuits in the game

From `circuits.py`. Lap time is the quickest driver's typical clean lap, without fuel. A stop is the two pit laps compared with that driver's normal laps, under green flags. Wear is a multiple of the game's own tyre values.

| Race | Laps | Lap time | Stop | Stops measured | Wear |
|---|---|---|---|---|---|
| Singapore 2023 | 63 | 95.8 s | 28.7 s | 3 | 0.72 |
| Singapore 2024 | 62 | 95.1 s | 29.8 s | 22 | 1.22 |
| Singapore 2025 | 62 | 94.5 s | 23.5 s | 21 | 1.13 |
| **Singapore in the game** | 62 | 95 s | 23.5 s | | 1.1 |
| Bahrain 2023 | 57 | 95.8 s | 25.4 s | 39 | 1.91 |
| Bahrain 2024 | 57 | 94.0 s | 24.8 s | 33 | 2.23 |
| Bahrain 2025 | 57 | 95.7 s | 22.4 s | 18 | 2.03 |
| **Bahrain in the game** | 57 | 96 s | 25 s | | 2 |
| Spa 2024 | 44 | 105.6 s | 19.1 s | 22 | 1.80 |
| **Spa in the game** | 44 | 106 s | 19 s | | 1.8 |
| Silverstone 2023 | 53 | 90.5 s | 19.7 s | 10 | 0.67 |
| **Silverstone in the game** | 52 | 91 s | 19.5 s | | 0.7 |
| Monza 2023 | 52 | 84.4 s | 25.8 s | 19 | 2.13 |
| Monza 2024 | 53 | 81.7 s | 26.4 s | 26 | 1.50 |
| Monza 2025 | 53 | 80.8 s | 25.8 s | 17 | 0.41 |
| **Monza in the game** | 53 | 82 s | 26 s | | 1.5 |
| Miami 2023 | 58 | 90.1 s | 20.9 s | 19 | 0.79 |
| Miami 2024 | 58 | 90.4 s | 20.8 s | 8 | 0.75 |
| **Miami in the game** | 57 | 90 s | 21 s | | 0.8 |
| Suzuka 2023 | 54 | 95.9 s | 23.3 s | 27 | 2.69 |
| Suzuka 2024 | 53 | 94.5 s | 23.0 s | 31 | 2.08 |
| Suzuka 2025 | 53 | 90.9 s | 24.1 s | 18 | 0.89 |
| **Suzuka in the game** | 53 | 94 s | 23.5 s | | 2.1 |
| Melbourne 2023 | 59 | 80.2 s | 21.1 s | 2 | 0.35 |
| Melbourne 2024 | 58 | 79.7 s | 21.2 s | 27 | 1.32 |
| **Melbourne in the game** | 58 | 80 s | 21 s | | 0.8 |
| Austin 2023 | 56 | 99.7 s | 21.4 s | 35 | 1.44 |
| Austin 2024 | 56 | 97.4 s | 22.5 s | 20 | 0.97 |
| Austin 2025 | 56 | 97.6 s | 21.3 s | 18 | 0.79 |
| **Austin in the game** | 56 | 98 s | 21.5 s | | 1 |
| Jeddah 2023 | 51 | 91.6 s | 20.9 s | 7 | 0.58 |
| Jeddah 2024 | 50 | 91.2 s | 22.5 s | 5 | 0.22 |
| Jeddah 2025 | 50 | 91.6 s | 21.2 s | 16 | 0.98 |
| **Jeddah in the game** | 50 | 92 s | 21 s | | 0.6 |
| Abu Dhabi 2023 | 59 | 87.6 s | 22.6 s | 32 | 1.54 |
| Abu Dhabi 2024 | 58 | 86.8 s | 23.1 s | 20 | 1.25 |
| Abu Dhabi 2025 | 58 | 86.7 s | 23.2 s | 22 | 1.50 |
| **Abu Dhabi in the game** | 58 | 87 s | 23 s | | 1.5 |

Seasons that are not listed were wet. OpenF1 counts a lap after the finish in some races, so the game uses the usual race distance. Measured from [OpenF1](https://openf1.org/) data, which is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). That licence applies to the data, not to the code. The values in the game are rounded.

Lap time includes some tyre wear, so it is a little slow for a new tyre. Wear has the same limits as the fit above, and a single race is noisy.
