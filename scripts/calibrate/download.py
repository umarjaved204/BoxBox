"""Download race data from OpenF1 into .cache. Files already there are not fetched again."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://api.openf1.org/v1"
CACHE = Path(__file__).parent / ".cache"
SEASONS = (2023, 2024, 2025)
ENDPOINTS = ("laps", "stints", "race_control", "weather")
SECONDS_BETWEEN_REQUESTS = 2.1  # the free limit is 30 a minute


def fetch(endpoint, **query):
    name = "-".join([endpoint, *(str(value) for value in query.values())])
    path = CACHE / f"{name}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))

    url = f"{API}/{endpoint}?{urllib.parse.urlencode(query)}"
    request = urllib.request.Request(url, headers={"User-Agent": "python-script"})
    for attempt in range(5):
        time.sleep(SECONDS_BETWEEN_REQUESTS * 2**attempt)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                rows = json.load(response)
            break
        except urllib.error.HTTPError as error:
            if error.code == 404:  # OpenF1 says 404 when it has no rows
                rows = []
                break
            if attempt == 4 or (error.code != 429 and error.code < 500):
                raise
        except (urllib.error.URLError, TimeoutError):
            if attempt == 4:
                raise

    CACHE.mkdir(exist_ok=True)
    part = path.with_suffix(".part")
    part.write_text(json.dumps(rows), encoding="utf-8")
    part.replace(path)  # a download that stops halfway never looks complete
    return rows


def races():
    """Every Grand Prix in the chosen seasons, without sprints."""
    return [race for year in SEASONS for race in fetch("sessions", year=year, session_name="Race")]


if __name__ == "__main__":
    for race in races():
        counts = {name: len(fetch(name, session_key=race["session_key"])) for name in ENDPOINTS}
        print(race["year"], race["circuit_short_name"], counts, flush=True)
