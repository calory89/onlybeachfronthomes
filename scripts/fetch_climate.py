"""Fill data/climate.json for the Beachfront Living Index (scripts/living.mjs).

Reads every listing id and pin (public/inventory.json after a build, src/coords.json),
skips the ids already measured, groups pins that fall in the same 0.1 degree cell so a
coast with twenty listings costs one request, and asks Open-Meteo for:
  - ERA5 daily temperature_2m_max and precipitation_sum, 2021-01-01 to 2025-12-31
  - marine hourly sea_surface_temperature for 2024 at the nearest sea cell
Open-Meteo's free tier has an hourly limit; on HTTP 429 the script saves what it has
and stops. Run it again an hour later and it carries on where it left off.

    python3 scripts/fetch_climate.py            # from the repository root
"""
import json, os, statistics as st, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "climate.json")
inv = json.load(open(os.path.join(ROOT, "public", "inventory.json")))
coords = json.load(open(os.path.join(ROOT, "src", "coords.json")))["byId"]
data = json.load(open(OUT)) if os.path.exists(OUT) else {"byId": {}}
by = data.setdefault("byId", {})


class Limit(Exception):
    pass


def get(url):
    for k in range(3):
        try:
            return json.loads(urllib.request.urlopen(url, timeout=60).read())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise Limit()
            time.sleep(3 + 5 * k)
        except Exception:
            time.sleep(3 + 5 * k)
    return None


def measure(lat, lon):
    r = {}
    d = get(f"https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lon}"
            "&start_date=2021-01-01&end_date=2025-12-31&daily=temperature_2m_max,precipitation_sum&timezone=UTC")
    if d and "daily" in d:
        t, tm, pr = d["daily"]["time"], d["daily"]["temperature_2m_max"], d["daily"]["precipitation_sum"]
        yrs = len(t) / 365.25
        good = [x for x in tm if x is not None]
        r["tmax"] = round(st.mean(good), 1)
        r["warm_days"] = round(sum(1 for x in good if x >= 24) / yrs)
        r["rain_days"] = round(sum(1 for x in pr if x is not None and x >= 1) / yrs)
        mon = {}
        for day, x in zip(t, tm):
            if x is not None:
                mon.setdefault(day[5:7], []).append(x)
        r["coldest_month_tmax"] = round(min(st.mean(v) for v in mon.values()), 1)
    m = get(f"https://marine-api.open-meteo.com/v1/marine?latitude={lat}&longitude={lon}"
            "&start_date=2024-01-01&end_date=2024-12-31&hourly=sea_surface_temperature&cell_selection=sea")
    if m and "hourly" in m:
        v = [x for x in m["hourly"].get("sea_surface_temperature", []) if x is not None]
        if len(v) > 1000:
            r["sst"] = round(st.mean(v), 1)
    return r


todo = {}
for p in inv:
    k = str(p["id"])
    c = coords.get(k)
    if not c or ("warm_days" in by.get(k, {}) and "sst" in by.get(k, {})):
        continue
    todo.setdefault((round(c["lat"], 1), round(c["lon"], 1)), []).append(k)

print(f"{len(todo)} cells to measure for {sum(len(v) for v in todo.values())} listings")
done = 0
try:
    for (lat, lon), ids in todo.items():
        r = measure(lat, lon)
        for k in ids:
            by[k] = {**by.get(k, {}), **r}
        done += 1
        time.sleep(0.3)
except Limit:
    print("Open-Meteo hourly limit reached; saved, run again in an hour")
data["fetched"] = time.strftime("%Y-%m-%d")
json.dump(data, open(OUT, "w"), separators=(",", ":"))
print(f"measured {done} of {len(todo)} cells")
sys.exit(0)
