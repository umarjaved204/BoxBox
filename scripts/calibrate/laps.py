"""Turn downloaded races into the laps that can show tyre wear, and count the rest by reason."""

from collections import Counter
from datetime import datetime
from statistics import median

from download import fetch, races

SLICKS = ("SOFT", "MEDIUM", "HARD")
TRAFFIC_GAP = 2.0  # seconds to the car ahead on the road, lapped or not
SLOW = 1.05  # times the driver's median clean lap


def seconds(date):
    return datetime.fromisoformat(date).timestamp()


def flag_periods(messages):
    """Times when any part of the track was under a yellow or red flag or a safety car."""
    periods, open_since = [], {}
    for message in sorted(messages, key=lambda m: m["date"]):
        time, flag, text = seconds(message["date"]), message["flag"], message["message"] or ""
        if message["category"] == "SafetyCar" and "DEPLOYED" in text:
            open_since.setdefault("track", time)
        elif message["category"] != "Flag" or message["scope"] == "Driver":
            continue
        elif flag in ("YELLOW", "DOUBLE YELLOW", "RED"):
            open_since.setdefault(message["sector"] or "track", time)
        elif flag in ("CLEAR", "GREEN"):
            # A message for the whole track also clears every sector.
            closed = [message["sector"]] if message["sector"] else list(open_since)
            periods += [(open_since.pop(key), time) for key in closed if key in open_since]
    return periods + [(time, float("inf")) for time in open_since.values()]


def is_wet(laps, stints, weather):
    if any(stint["compound"] in ("INTERMEDIATE", "WET") for stint in stints):
        return True
    starts = [seconds(lap["date_start"]) for lap in laps if lap["date_start"]]
    return any(row["rainfall"] and min(starts) <= seconds(row["date"]) <= max(starts) for row in weather)


def place_stints(laps, stints):
    """The stint for each (driver, lap), with "first" as its real first lap.

    OpenF1 starts stints a lap or two early in some races, but its pit-out laps are right. So those set
    where stints begin. A driver whose stints and pit-out laps do not pair up gets no stints.
    """
    placed = {}
    for driver in {lap["driver_number"] for lap in laps}:
        numbers = sorted(lap["lap_number"] for lap in laps if lap["driver_number"] == driver)
        outs = {lap["lap_number"] for lap in laps if lap["driver_number"] == driver and lap["is_pit_out_lap"]}
        firsts = [1, *sorted(outs - {1})]
        own = sorted((s for s in stints if s["driver_number"] == driver), key=lambda s: s["stint_number"])
        if len(own) != len(firsts) or any(
            s["lap_start"] is None or not 0 <= first - s["lap_start"] <= 2 for s, first in zip(own[1:], firsts[1:])
        ):
            continue
        for number in numbers:
            index = sum(first <= number for first in firsts) - 1
            placed[driver, number] = {**own[index], "first": firsts[index]}
    return placed


def clean_laps(laps, stints, messages):
    """Return (kept laps, Counter of every lap by the first reason that dropped it)."""
    by_lap = {(lap["driver_number"], lap["lap_number"]): lap for lap in laps}
    stint_of = place_stints(laps, stints)
    start = {key: seconds(lap["date_start"]) for key, lap in by_lap.items() if lap["date_start"]}

    def end_of(key):
        following = (key[0], key[1] + 1)
        return start[following] if following in start else start[key] + by_lap[key]["lap_duration"]

    timed = [key for key in start if by_lap[key]["lap_duration"]]
    crossings = sorted({*start.values(), *(end_of(key) for key in timed)})
    gap = {b: b - a for a, b in zip(crossings, crossings[1:])}
    periods = flag_periods(messages)

    def reason(key):
        driver, number = key
        following = by_lap.get((driver, number + 1))
        stint = stint_of.get(key)
        if number == 1:
            return "first lap"
        if key not in start or not by_lap[key]["lap_duration"]:
            return "no time"
        if stint is None or stint["compound"] not in SLICKS or stint["tyre_age_at_start"] is None:
            return "unknown tyre"
        if by_lap[key]["is_pit_out_lap"]:
            return "out of the pits"
        if following and following["is_pit_out_lap"]:
            return "into the pits"
        if any(begin < end_of(key) and start[key] < finish for begin, finish in periods):
            return "flag or safety car"
        if min(gap.get(start[key], 99), gap.get(end_of(key), 99)) < TRAFFIC_GAP:
            return "close behind a car"
        return None

    counts, kept = Counter(), []
    for key in by_lap:
        why = reason(key)
        if why:
            counts[why] += 1
            continue
        stint = stint_of[key]
        kept.append({
            "driver": key[0],
            "lap": key[1],
            "time": by_lap[key]["lap_duration"],
            "compound": SLICKS.index(stint["compound"]),
            # Laps already on the tyre when this lap starts, as in the engine.
            "age": stint["tyre_age_at_start"] + key[1] - stint["first"],
        })

    times = {}
    for lap in kept:
        times.setdefault(lap["driver"], []).append(lap["time"])
    limit = {driver: SLOW * median(values) for driver, values in times.items()}
    quick = [lap for lap in kept if lap["time"] <= limit[lap["driver"]]]
    counts["very slow"] = len(kept) - len(quick)
    counts["kept"] = len(quick)
    return quick, counts


def load():
    """Every dry race as {year, name, distance, laps}, and the lap counts for each season."""
    dry, counts = [], {}
    for race in races():
        season = counts.setdefault(race["year"], Counter())
        key = race["session_key"]
        laps = fetch("laps", session_key=key)
        stints = fetch("stints", session_key=key)
        if race["is_cancelled"] or not laps or not stints:
            season["races without data"] += 1
            continue
        if is_wet(laps, stints, fetch("weather", session_key=key)):
            season["wet races"] += 1
            continue
        kept, reasons = clean_laps(laps, stints, fetch("race_control", session_key=key))
        season["dry races"] += 1
        season.update(reasons)
        distance = max(lap["lap_number"] for lap in laps)
        dry.append({"year": race["year"], "name": race["circuit_short_name"], "distance": distance, "laps": kept})
    return dry, counts


if __name__ == "__main__":
    for year, reasons in load()[1].items():
        print(year, dict(reasons.most_common()))
