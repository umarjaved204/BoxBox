"""Fit tyre wear on 2023 and 2024, test it on 2025, and apply the rule in RULE.md."""

import json
from pathlib import Path

import numpy as np

from laps import load

NAMES = ("medium offset", "hard offset", "soft wear", "medium wear", "hard wear")
LIMITS = np.array([0.15, 0.15, 0.010, 0.010, 0.010])  # the rule in RULE.md
CONFIDENCE = 0.95
FUEL_KG = 110
FUEL_EFFECTS = (0.030, 0.025, 0.035)  # seconds per kg; the first is the main fit
RESAMPLES = 2000
SEED = 1

TYRES = json.loads((Path(__file__).parents[2] / "src/data/tyres.json").read_text(encoding="utf-8"))
SLICKS = [TYRES[name] for name in ("soft", "medium", "hard")]
CLIFFS = np.array([tyre["cliff"] for tyre in SLICKS])
TODAY = np.array([tyre["offset"]["dry"] for tyre in SLICKS[1:]] + [tyre["linear"] for tyre in SLICKS])


def columns(race, fuel_effect):
    """One row per lap: the five tyre terms, and the lap time without fuel."""
    driver, lap, time, compound, age = (
        np.array([row[key] for row in race["laps"]]) for key in ("driver", "lap", "time", "compound", "age")
    )
    terms = np.column_stack([compound == 1, compound == 2, *(age * (compound == c) for c in range(3))]).astype(float)
    fuel = fuel_effect * FUEL_KG * (race["distance"] - lap) / race["distance"]
    return driver, compound, age, terms, time - fuel


def race_sums(race, fuel_effect):
    """Least-squares sums for one race, up to today's cliffs. Centring each driver removes their pace."""
    driver, compound, age, terms, time = columns(race, fuel_effect)
    table = np.column_stack([terms, time])[age <= CLIFFS[compound]]
    driver = driver[age <= CLIFFS[compound]]
    for one in np.unique(driver):
        table[driver == one] -= table[driver == one].mean(axis=0)
    return table.T @ table, len(table)


def solve(sums, use=slice(None)):
    values = np.zeros(5)
    picked = np.arange(5)[use]
    values[picked] = np.linalg.solve(sums[np.ix_(picked, picked)], sums[picked, 5])
    return values


def squared_error(sums, values):
    weights = np.append(-values, 1)
    return weights @ sums @ weights


def resample(sums, rng):
    """Random sets of whole races, because laps from one race are not independent."""
    picks = rng.integers(len(sums), size=(RESAMPLES, len(sums)))
    return sums[picks].sum(axis=1)


def in_order(values):
    """Softer tyres are faster when new and wear faster: one answer for offsets, one for wear."""
    medium, hard, *wear = np.moveaxis(values, -1, 0)
    return (0 < medium) & (medium < hard), (wear[0] > wear[1]) & (wear[1] > wear[2]) & (wear[2] > 0)


def judge(races, fuel_effect, final=None):
    """Fit, then apply the rule for one fuel effect. `final` is (replace, values): a fixed mix to test instead."""
    rng = np.random.default_rng(SEED)
    train, test = (
        [race_sums(race, fuel_effect) for race in races if (race["year"] == 2025) == is_test] for is_test in (False, True)
    )
    train_sums, test_sums = (np.array([sums for sums, _ in part]) for part in (train, test))
    fitted = solve(train_sums.sum(axis=0))
    no_wear = solve(train_sums.sum(axis=0), slice(2))
    draws = np.array([solve(sums) for sums in resample(train_sums, rng)])
    low, high = np.quantile(draws, [(1 - CONFIDENCE) / 2, (1 + CONFIDENCE) / 2], axis=0)

    replace = (high - low) / 2 <= LIMITS if final is None else final[0].copy()
    # Order is checked on the set that would go in the game, fitted and hand-picked values together.
    order = in_order(np.where(replace, draws, TODAY))
    for group, ordered in zip((slice(0, 2), slice(2, 5)), order):
        if ordered.mean() < CONFIDENCE:
            replace[group] = False

    chosen = np.where(replace, fitted if final is None else final[1], TODAY)
    test_draws = resample(test_sums, rng)
    wins = {
        name: np.mean([squared_error(sums, chosen) < squared_error(sums, other) for sums in test_draws])
        for name, other in (("today", TODAY), ("no wear", no_wear))
    }
    if min(wins.values()) < CONFIDENCE:
        replace[:] = False
    laps = sum(count for _, count in test)
    errors = {
        name: float(np.sqrt(max(0, squared_error(test_sums.sum(axis=0), values)) / laps))
        for name, values in (("fitted", fitted), ("chosen", chosen), ("today", TODAY), ("no wear", no_wear))
    }
    return {"fitted": fitted, "low": low, "high": high, "replace": replace, "wins": wins,
            "order": [ordered.mean() for ordered in order], "errors": errors,
            "train_laps": sum(count for _, count in train), "test_laps": laps}


def decide(races):
    """Apply the whole rule. Returns the results for each fuel effect, and which values to replace."""
    results = [judge(races, effect) for effect in FUEL_EFFECTS]
    replace = np.all([result["replace"] for result in results], axis=0)
    if replace.any():
        final = [judge(races, effect, (replace, results[0]["fitted"])) for effect in FUEL_EFFECTS]
        if not all(np.array_equal(result["replace"], replace) for result in final):
            replace = np.zeros(5, dtype=bool)
    return results, replace


def track_factors(races, values):
    """How fast tyres wore in each race, as a multiple of the fitted wear."""
    wear = np.append([0, 0], values[2:])
    offsets = np.append(values[:2], [0, 0, 0])
    factors = []
    for race in races:
        sums, _ = race_sums(race, FUEL_EFFECTS[0])
        if (spread := wear @ sums[:5, :5] @ wear) > 0:
            factors.append(wear @ (sums[:5, 5] - sums[:5, :5] @ offsets) / spread)
    return np.array(factors)


def past_cliff(races, values):
    """Laps past today's cliffs: (compound, laps past, seconds lost beyond the fitted straight line, race)."""
    rows = []
    for number, race in enumerate(races):
        driver, compound, age, terms, time = columns(race, FUEL_EFFECTS[0])
        left = time - terms @ values
        past = age - CLIFFS[compound]
        for one in np.unique(driver):
            before = (driver == one) & (past <= 0)
            after = (driver == one) & (past > 0)
            if before.any():
                extra = left[after] - left[before].mean()
                rows += zip(compound[after], past[after], extra, [number] * after.sum())
    return np.array(rows).reshape(-1, 4)


def report(races):
    results, final = decide(races)
    main = results[0]
    print(f"Laps up to today's cliffs: {main['train_laps']} to fit, {main['test_laps']} to test\n")
    for effect, result in zip(FUEL_EFFECTS, results):
        print(f"Fuel at {effect} s per kg")
        for i, name in enumerate(NAMES):
            half = (result["high"][i] - result["low"][i]) / 2
            print(f"  {name:14} today {TODAY[i]:.3f}  fitted {result['fitted'][i]:.3f}"
                  f"  range {result['low'][i]:.3f} to {result['high'][i]:.3f}"
                  f"  (+/- {half:.3f}, limit {LIMITS[i]:.3f})  {'replace' if result['replace'][i] else 'keep'}")
        print("  order kept in resamples: offsets {:.1%}, wear {:.1%}".format(*result["order"]))
        print("  2025 error, s per lap:", {name: round(error, 4) for name, error in result["errors"].items()})
        if result["replace"].any():
            print("  2025 resamples won against:", {name: f"{share:.1%}" for name, share in result["wins"].items()})
        print()
    print("Replace:", [name for name, yes in zip(NAMES, final) if yes] or "nothing")

    factors = track_factors(races, main["fitted"])
    print("Wear in each race against the fit (10th, 50th, 90th percentile):", np.quantile(factors, [0.1, 0.5, 0.9]).round(2))

    extra = past_cliff(races, main["fitted"])
    print("\nPast today's cliffs, seconds lost beyond the straight line:")
    for c, name in enumerate(("soft", "medium", "hard")):
        for low, high in ((1, 5), (6, 10), (11, 99)):
            rows = extra[(extra[:, 0] == c) & (extra[:, 1] >= low) & (extra[:, 1] <= high)]
            if len(rows):
                print(f"  {name:6} {low:2} to {high:2} laps past: {len(rows):5} laps, {len(np.unique(rows[:, 3])):2} races,"
                      f" measured {rows[:, 2].mean():+.2f}, today's cliff {np.mean(0.02 * rows[:, 1] ** 2):+.2f}")


if __name__ == "__main__":
    report(load()[0])
