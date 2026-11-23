#!/usr/bin/env python3
"""How far each listing's pin is from the sea, measured on a real coastline.

Every listing here claims the sea is in front of it, and until now the only
evidence was the seller's words. The pin was never checked against anything.
It should be: a pin is published on a map, a reader will zoom in on it, and a
beachfront claim with a pin eight kilometres inland is the kind of thing that
costs an index its reputation in one screenshot.

The coastline is Natural Earth's 1:10m physical coastline, public domain,
cached under data/. Distance is measured to the nearest coastline *segment*,
not to the nearest vertex: the vertices are a kilometre or two apart in places
and a vertex-only measurement reports a beach as inland.

Natural Earth draws the open sea's edge. It does not draw lagoons, estuaries
or the inside of a bay, so a listing on one can read as further out than it is;
the number is a sanity check and not a survey, and the threshold is set wide
enough to say so.

  coastline.py check data/additions-w2.json      # one additions file
  coastline.py index                             # every listing the site has;
                                                 # also writes data/coast_km.json
"""
import json, math, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "ne_10m_coastline.json")
URL = ("https://raw.githubusercontent.com/martynafford/natural-earth-geojson/"
       "master/10m/physical/ne_10m_coastline.json")
# A pin further than this from the open coast is reported. Two kilometres is
# deliberately generous: it clears a lagoon, a river mouth and the far side of
# a bay, and still catches a pin that is simply in the wrong town.
FAR_KM = 2.0


def coastline():
    if not os.path.exists(CACHE):
        sys.stderr.write("fetching the Natural Earth coastline once\n")
        req = urllib.request.Request(URL, headers={
            "User-Agent": "onlybeachfronthomes.com coastline check"})
        with urllib.request.urlopen(req, timeout=120) as r, open(CACHE, "wb") as f:
            f.write(r.read())
    j = json.load(open(CACHE, encoding="utf8"))
    segs = []
    for f in j["features"]:
        g = f.get("geometry") or {}
        cs = g.get("coordinates") or []
        if g.get("type") == "LineString":
            cs = [cs]
        for line in cs:
            prev = None
            for lon, lat in line:
                if prev:
                    segs.append((prev[0], prev[1], lat, lon))
                prev = (lat, lon)
    return segs


def km_to_coast(lat, lon, segs):
    """Kilometres from a pin to the nearest coastline segment.

    Flat-earth arithmetic on purpose: within half a degree of the pin the error
    is metres, and the alternative is 60,000 haversines per listing."""
    kx = 111.32 * math.cos(math.radians(lat))
    ky = 111.32
    best = float("inf")
    for a, b, c, e in segs:
        if (abs(a - lat) > 0.5 and abs(c - lat) > 0.5):
            continue
        if (abs(b - lon) > 0.9 and abs(e - lon) > 0.9):
            continue
        x1, y1 = (b - lon) * kx, (a - lat) * ky
        x2, y2 = (e - lon) * kx, (c - lat) * ky
        dx, dy = x2 - x1, y2 - y1
        t = 0.0 if (dx == 0 and dy == 0) else max(0.0, min(1.0, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy)))
        d = math.hypot(x1 + t * dx, y1 + t * dy)
        if d < best:
            best = d
    return best


def rows_from(path):
    out = []
    for r in json.load(open(path, encoding="utf8")):
        if r.get("lat") is not None and r.get("lon") is not None:
            out.append((r.get("id"), r.get("name") or "", r.get("loc") or "", r["lat"], r["lon"]))
    return out


def rows_from_index():
    """Every listing the site publishes, with the pin the map uses.

    The pin the map uses is not always the one in src/coords.json: data/pins.json
    corrects the ones that were wrong, and scripts/build.mjs applies it on every
    build. Measuring the uncorrected file reports a pin as inland hours after it
    was moved to the beach, which is worse than not measuring at all, because it
    hides the pins that really are wrong behind the ones that are not."""
    coords = json.load(open(os.path.join(ROOT, "src", "coords.json"), encoding="utf8"))["byId"]
    pins_path = os.path.join(ROOT, "data", "pins.json")
    if os.path.exists(pins_path):
        pins = json.load(open(pins_path, encoding="utf8"))
        for k, v in pins.items():
            if v.get("lat") is not None and v.get("lon") is not None:
                coords[str(k)] = {"lat": v["lat"], "lon": v["lon"]}
        sys.stderr.write(f"{len(pins)} pin(s) corrected by data/pins.json\n")
    # src/data.js is a JavaScript file with one JSON array in it, and the array
    # is what this needs. Reading it with a regular expression over the record
    # shape used to work and then quietly stopped when a field moved, which
    # left every listing in the report nameless and the report unreadable.
    names = {}
    src = open(os.path.join(ROOT, "src", "data.js"), encoding="utf8").read()
    at = src.find("const INVENTORY = [")
    if at > -1:
        start = src.index("[", at)
        depth, end = 0, None
        for i in range(start, len(src)):
            if src[i] == "[":
                depth += 1
            elif src[i] == "]":
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        if end:
            for r in json.loads(src[start:end]):
                names[str(r.get("id"))] = (r.get("name", ""), r.get("country", ""))
    for f in sorted(os.listdir(os.path.join(ROOT, "data"))):
        if f.startswith("additions") and f.endswith(".json"):
            for r in json.load(open(os.path.join(ROOT, "data", f), encoding="utf8")):
                names[str(r["id"])] = (r.get("name", ""), r.get("country", ""))
    out = []
    for k, v in coords.items():
        if v.get("lat") is None:
            continue
        n, c = names.get(k, ("", ""))
        out.append((k, n, c, v["lat"], v["lon"]))
    return out


def main():
    what = sys.argv[1] if len(sys.argv) > 1 else "index"
    segs = coastline()
    sys.stderr.write(f"{len(segs):,} coastline segments\n")
    rows = rows_from_index() if what == "index" else rows_from(sys.argv[2])
    far = []
    measured = {}
    for id_, name, where, lat, lon in rows:
        d = km_to_coast(lat, lon, segs)
        measured[str(id_)] = None if d > 1e6 else round(d, 2)
        if d > FAR_KM:
            far.append((d, id_, name, where))
    if what == "index":
        # read by the build: the listing page only shows the satellite picture
        # when the pin is near the coast, so a misplaced pin is not put on show
        with open(os.path.join(ROOT, "data", "coast_km.json"), "w") as f:
            json.dump(measured, f, indent=0, sort_keys=True)
    print(f"{len(rows)} pins measured, {len(far)} further than {FAR_KM} km from the coast")
    for d, id_, name, where in sorted(far, reverse=True):
        d = "no coast within reach" if d > 1e6 else f"{d:7.2f} km"
        print(f"  {d}  {id_:>5}  {name[:46]:46} {where[:34]}")
    return 1 if far else 0


if __name__ == "__main__":
    sys.exit(main())
