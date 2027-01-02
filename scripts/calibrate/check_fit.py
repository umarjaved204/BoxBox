"""Self-check for the fit: made-up laps from known tyre values must give those values back."""

import numpy as np

from fit import CLIFFS, FUEL_KG, TODAY, decide, judge


def make_races(values, noise, count=45, seed=3):
    rng = np.random.default_rng(seed)
    offsets, wear = np.append(0, values[:2]), values[2:]
    races = []
    for number in range(count):
        distance, laps = int(rng.integers(50, 75)), []
        for driver in range(20):
            pace, lap = rng.uniform(75, 100), 1
            while lap <= distance:
                compound = int(rng.integers(3))
                for age in range(int(rng.integers(8, CLIFFS[compound] + 1))):
                    if lap <= distance:
                        time = pace + offsets[compound] + wear[compound] * age + rng.normal(0, noise)
                        time += 0.03 * FUEL_KG * (distance - lap) / distance
                        laps.append({"driver": driver, "lap": lap, "time": time, "compound": compound, "age": age})
                        lap += 1
        races.append({"year": 2025 if number % 3 == 0 else 2024, "name": "made up", "distance": distance, "laps": laps})
    return races


other = np.array([0.35, 0.9, 0.12, 0.08, 0.05])

exact = judge(make_races(other, noise=0), 0.03)
assert np.allclose(exact["fitted"], other), exact["fitted"]

noisy = judge(make_races(other, noise=0.4), 0.03)
assert np.all(np.abs(noisy["fitted"] - other) < [0.05, 0.05, 0.005, 0.005, 0.005]), noisy["fitted"]
assert np.all(noisy["replace"]), noisy

# Nothing is replaced when today's values are already right, the data is too noisy, or the order is wrong.
assert not judge(make_races(TODAY, noise=0), 0.03)["replace"].any()
assert not judge(make_races(other, noise=40), 0.03)["replace"].any()
assert not judge(make_races(np.array([0.5, 0.8, 0.03, 0.06, 0.09]), noise=0.4), 0.03)["replace"][2:].any()

# A final mix is used when it beats today's values. Otherwise nothing changes, even if the one new value is right.
only_soft = np.array([False, False, True, False, False])
soft_differs = np.where(only_soft, other, TODAY)
assert judge(make_races(soft_differs, noise=0.4), 0.03, (only_soft, other))["replace"].tolist() == only_soft.tolist()
assert not judge(make_races(other, noise=0.4), 0.03, (only_soft, other))["replace"].any()
assert decide(make_races(other, noise=0.4))[1].all()

again = judge(make_races(other, noise=0.4), 0.03)
assert np.array_equal(noisy["low"], again["low"]) and np.array_equal(noisy["high"], again["high"])
print("Fit: ok")
