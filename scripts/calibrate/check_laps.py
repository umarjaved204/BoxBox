"""Self-check for the lap filter, on a small made-up race."""

from datetime import datetime, timedelta, timezone

from laps import clean_laps, flag_periods, is_wet

START = datetime(2024, 1, 1, tzinfo=timezone.utc)


def at(time):
    return (START + timedelta(seconds=time)).isoformat()


def drive(driver, first, times, out=()):
    rows, clock = [], first
    for number, time in enumerate(times, 1):
        rows.append({"driver_number": driver, "lap_number": number, "date_start": at(clock),
                     "lap_duration": time, "is_pit_out_lap": number in out})
        clock += time
    return rows


def stint(driver, first, last, compound, age=0):
    return {"driver_number": driver, "lap_start": first, "lap_end": last, "compound": compound, "tyre_age_at_start": age,
            "stint_number": first}


def message(time, category, flag, scope, sector=None, text=""):
    return {"date": at(time), "category": category, "flag": flag, "scope": scope, "sector": sector, "message": text}


# The second stint is listed a lap early, as in some real races. Car 3 has a stint but no pit-out lap for it,
# and car 4 has one listed far from its pit-out lap.
# Car 1 stops at the end of lap 4 and is slow on lap 9. Car 2 is 1 s behind it until that stop.
laps = drive(1, 0, [90, 90, 90, 95, 105, 90, 90, 90, 99, 90], out=[5]) + drive(2, 1, [90] * 10) + drive(3, 50, [90] * 10)
laps += drive(4, 40, [90] * 10, out=[8])
stints = [stint(1, 1, 3, "SOFT", 3), stint(1, 4, 10, "HARD"), stint(2, 1, 10, "MEDIUM"),
          stint(3, 1, 5, "SOFT"), stint(3, 6, 10, "HARD"),
          stint(4, 1, 1, "SOFT"), stint(4, 2, 10, "HARD")]
yellow = [message(600, "Flag", "YELLOW", "Sector", 4), message(605, "Flag", "CLEAR", "Sector", 4)]
kept, counts = clean_laps(laps, stints, yellow)

assert [lap["lap"] for lap in kept if lap["driver"] == 1] == [2, 3, 6, 8, 10], kept
assert [lap["lap"] for lap in kept if lap["driver"] == 2] == [5, 6, 8, 9, 10], kept
assert [lap["age"] for lap in kept if lap["driver"] == 1] == [4, 5, 1, 3, 5], kept
assert [lap["compound"] for lap in kept if lap["driver"] == 1] == [0, 0, 2, 2, 2], kept
assert counts["unknown tyre"] == 18 and counts["very slow"] == 1 and sum(counts.values()) == len(laps), counts

safety_car = [
    message(10, "SafetyCar", None, None, text="SAFETY CAR DEPLOYED"),
    message(20, "Flag", "YELLOW", "Sector", 2),
    message(30, "Flag", "CLEAR", "Track"),
    message(40, "Flag", "RED", "Track"),
]
base = START.timestamp()
assert sorted((a - base, b - base) for a, b in flag_periods(safety_car)) == [(10, 30), (20, 30), (40, float("inf"))]

assert not is_wet(laps, stints, [{"date": at(-500), "rainfall": 1}])
assert is_wet(laps, stints, [{"date": at(300), "rainfall": 1}])
assert is_wet(laps, [stint(1, 1, 4, "INTERMEDIATE")], [])
print("Lap filter: ok")
