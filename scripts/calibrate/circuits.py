"""Measure lap time, stop cost and tyre wear at the real circuits in the game. Prints them, changes nothing."""

from collections import defaultdict
from statistics import median

from download import fetch, races
from fit import FUEL_EFFECTS, FUEL_KG, TODAY, track_factors
from laps import clean_laps, flag_periods, is_wet, seconds

CIRCUITS = (
    "Yas Marina Circuit", "Austin", "Sakhir", "Jeddah", "Melbourne", "Miami", "Monza", "Silverstone", "Singapore",
    "Spa-Francorchamps", "Suzuka",
)
NEARBY = 8  # laps either side of a stop that give the driver's normal lap time


def stop_costs(laps, messages, kept):
    """Seconds each green-flag stop cost: the laps into and out of the pits, against the driver's normal laps."""
    by_lap = {(lap["driver_number"], lap["lap_number"]): lap for lap in laps}
    periods = flag_periods(messages)
    costs = []
    for (driver, number), lap in by_lap.items():
        before = by_lap.get((driver, number - 1))
        if not lap["is_pit_out_lap"] or number < 3 or not before:
            continue
        normal = [row["time"] for row in kept if row["driver"] == driver and abs(row["lap"] - number) <= NEARBY]
        if len(normal) < 2 or not before["lap_duration"] or not lap["lap_duration"]:
            continue
        start, end = seconds(before["date_start"]), seconds(lap["date_start"]) + lap["lap_duration"]
        if not any(begin < end and start < finish for begin, finish in periods):
            costs.append(before["lap_duration"] + lap["lap_duration"] - 2 * median(normal))
    return costs


for circuit in CIRCUITS:
    for race in (race for race in races() if race["circuit_short_name"] == circuit):
        laps, stints, messages, weather = (
            fetch(name, session_key=race["session_key"]) for name in ("laps", "stints", "race_control", "weather")
        )
        if is_wet(laps, stints, weather):
            print(circuit, race["year"], "wet, not used")
            continue
        kept, _ = clean_laps(laps, stints, messages)
        distance = max(lap["lap_number"] for lap in laps)
        times = defaultdict(list)
        for row in kept:
            fuel = FUEL_EFFECTS[0] * FUEL_KG * (distance - row["lap"]) / distance
            times[row["driver"]].append(row["time"] - fuel)
        pace = min(median(values) for values in times.values() if len(values) >= 5)
        costs = stop_costs(laps, messages, kept)
        wear = track_factors([{"distance": distance, "laps": kept}], TODAY)[0]
        print(f"{circuit} {race['year']}: {distance} laps, {pace:.1f} s a lap without fuel for the quickest driver,"
              f" {median(costs):.1f} s per stop ({len(costs)} stops), wear {wear:.2f} times the game's")
