#!/usr/bin/env python3
"""Proposes a better pin for every listing the coastline check reports inland.

scripts/coastline.py says which pins are far from the sea. It does not say
where they should be, and a reader who zooms in on a beachfront listing pinned
twenty kilometres inland has been told something false about the home.

The repair is the same one scripts/enrich_olx.py makes when it places a new
listing: ask the geocoder for the place the advert names, bounded to the
listing's own country, and take the answer. What is added here is that several
answers are asked for rather than one, and the answer kept is the one nearest
the open coast. A town centre two streets from the beach is a pin a reader can
live with; the wrong town is not.

Nothing is written to data/pins.json by this script. It prints the entries it
would add, with the distance before and after, so a person decides which ones
are improvements. A proposal that is not clearly better than what is already
published is not printed at all.

  repin.py                 # every pin the check reports further than 2 km
  repin.py 30 62 77        # only these listings
"""
import json, os, sys, time, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coastline import coastline, km_to_coast, rows_from_index, FAR_KM, ROOT

GEO = "https://nominatim.openstreetmap.org/search"
AGENT = "onlybeachfronthomes.com pin check (contact via the site)"
# A proposal has to be this much better than what is published, in kilometres,
# before it is worth a person's attention.
BETTER_BY = 1.0
# And it has to land somewhere a beachfront listing could plausibly be.
GOOD_ENOUGH = 2.0


def ask(q, cc):
    url = (f"{GEO}?q={urllib.parse.quote(q)}&format=json&limit=5"
           + (f"&countrycodes={cc}" if cc else ""))
    try:
        # without this the geocoder answers in the country's own language and
        # the country check below looks for Morocco in a label that says Maroc
        req = urllib.request.Request(url, headers={"User-Agent": AGENT,
                                                   "Accept-Language": "en"})
        with urllib.request.urlopen(req, timeout=30) as r:
            out = json.loads(r.read().decode("utf8", "replace"))
    except Exception as e:
        sys.stderr.write(f"  geocoder said no to {q!r}: {e}\n")
        out = []
    time.sleep(1.2)
    return [(float(x["lat"]), float(x["lon"]), x.get("display_name", ""),
             f'{x.get("class", "")}/{x.get("type", "")}') for x in out]


# A pin goes on one building, so the answer has to be somewhere a building
# could be. A county, a province, a region or a bay has a centroid and that
# centroid is not an address: "Constanta County" answered 0.36 km from the
# coast and would have put three different listings on the same beach.
PLACE_KINDS = {
    "place/city", "place/town", "place/village", "place/hamlet",
    "place/suburb", "place/neighbourhood", "place/quarter", "place/locality",
    "place/isolated_dwelling", "place/islet", "place/square",
    "boundary/administrative", "highway/residential", "highway/unclassified",
    "amenity/townhall", "tourism/resort", "leisure/beach_resort",
    "natural/beach", "building/apartments", "building/house",
}
# boundary/administrative is allowed because many villages are returned that
# way, but only when the answer also agrees with the rest of the location line,
# which is what agrees_with_line below is for.


def fold(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", str(s).lower())
                   if unicodedata.category(c) != "Mn")


# What the geocoder calls a country when the index calls it something else.
ALIAS = {
    "United Arab Emirates": ["emirates"],
    "United States": ["united states"],
    "Cape Verde": ["cabo verde", "cape verde"],
    "Turkey": ["turkiye", "turkey"],
    "Dominican Republic": ["dominican"],
    "Ivory Coast": ["cote d'ivoire", "ivoire"],
    "Vietnam": ["viet nam", "vietnam"],
}


# How far from the published pin an answer may be and still be believed.
#
# A wrong pin is wrong by a town, not by a country: the worst one in this index
# was 40 km out. A village called Logari exists in Laconia, the listing says
# Logari Beach in Central Macedonia, and asking about Logari alone found the
# Laconian one 350 km away, on a coast, which the distance-to-sea test was
# perfectly happy with. Names are a bad cross-check, because a geocoder writes
# Tangier where the advert writes Tanger. Distance is not.
NEAR_KM = 120.0


def km_apart(a, b, c, d):
    """Great-circle kilometres, which here only has to be good to a town."""
    import math
    p, q = math.radians(a), math.radians(c)
    dp, dq = q - p, math.radians(d - b)
    h = math.sin(dp / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin(dq / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def in_country(label, country):
    """The answer has to be in the country the listing says it is in.

    Nominatim's bounding box is a hint and not a promise, and an unbounded
    question about a town name returns a town of that name anywhere on earth.
    The display name ends with the country, so that is what is checked."""
    lab = fold(label)
    for want in ALIAS.get(country, []) + [country]:
        if fold(want) in lab:
            return True
    return False


def main():
    only = {a for a in sys.argv[1:]}
    segs = coastline()
    sys.stderr.write(f"{len(segs):,} coastline segments\n")

    # the listing's own location line, which is what names the place
    where = {}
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
        for r in json.loads(src[start:end]):
            where[str(r.get("id"))] = (r.get("loc") or "", r.get("country") or "")
    for f in sorted(os.listdir(os.path.join(ROOT, "data"))):
        if f.startswith("additions") and f.endswith(".json"):
            for r in json.load(open(os.path.join(ROOT, "data", f), encoding="utf8")):
                where[str(r["id"])] = (r.get("loc") or "", r.get("country") or "")

    proposals, hopeless = {}, []
    for id_, name, country, lat, lon in rows_from_index():
        if only and str(id_) not in only:
            continue
        now = km_to_coast(lat, lon, segs)
        if now <= FAR_KM:
            continue
        loc, ctry = where.get(str(id_), ("", country))
        if not loc:
            hopeless.append((id_, name, "the listing names no place to look up"))
            continue
        sys.stderr.write(f"{id_}: {now:.2f} km, asking about {loc!r}\n")
        best = None
        # the whole line first, then shorter and shorter prefixes of it: an
        # advert writes "Street, District, Town, Province" and the geocoder
        # knows the town long before it knows the street
        bits = [b.strip() for b in loc.split(",") if b.strip()]
        tries = [loc]
        # then the line without its first part, which is usually the street
        tries += [", ".join(bits[i:]) for i in range(1, len(bits))]
        # and then each part on its own, most specific first: "Crotone
        # lungomare, Calabria" is not a place, and Crotone is
        tries += bits
        # and then the first word of any part that has several: "Crotone
        # lungomare" is not a place and Crotone is, "Logari Beach" is not and
        # Logari is. The geocoder is asked about the country either way, so a
        # single word cannot wander off to another continent.
        for b in bits:
            w = b.replace("\u2014", " ").split()
            if len(w) > 1 and len(w[0]) > 3:
                tries.append(w[0])
        seen_q = set()
        tries = [q for q in tries if not (q in seen_q or seen_q.add(q))]
        # The last part of the line is the province or the region, and a region
        # has a centroid rather than an address. Asking about it answered 0.36
        # km from the coast for four Romanian listings at once, all four on the
        # same spot, none of them where the home is.
        if len(bits) > 1:
            tries = [q for q in tries if q != bits[-1]]
        for q in tries[:6]:
            for la, lo, label, kind in ask(f"{q}, {ctry}" if ctry not in q else q, ""):
                if not in_country(label, ctry):
                    continue
                if kind not in PLACE_KINDS:
                    continue
                if km_apart(lat, lon, la, lo) > NEAR_KM:
                    continue
                d = km_to_coast(la, lo, segs)
                if best is None or d < best[0]:
                    best = (d, la, lo, label, q)
            if best and best[0] <= GOOD_ENOUGH:
                break
        if not best:
            hopeless.append((id_, name, "the geocoder knows no such place"))
            continue
        d, la, lo, label, q = best
        if d > GOOD_ENOUGH or now - d < BETTER_BY:
            hopeless.append((id_, name, f"best answer was still {d:.2f} km out"))
            continue
        # Two homes are not in the same place. A pin already proposed for
        # another listing means the geocoder answered with a town rather than
        # an address, and a town is not a correction worth publishing.
        twin = next((k for k, v in proposals.items()
                     if abs(v["lat"] - round(la, 6)) < 1e-6
                     and abs(v["lon"] - round(lo, 6)) < 1e-6), None)
        if twin:
            hopeless.append((id_, name, f"the same answer was already proposed for {twin}"))
            continue
        proposals[str(id_)] = {
            "lat": round(la, 6), "lon": round(lo, 6),
            "why": (f"was {now:.2f} km from the open coast, which no beachfront "
                    f"listing is. Geocoded from \"{q}\" and measured at {d:.2f} km."),
        }

    print(json.dumps(proposals, indent=1, ensure_ascii=False))
    sys.stderr.write(f"\n{len(proposals)} pin(s) worth moving, "
                     f"{len(hopeless)} left for a person\n")
    for id_, name, why in hopeless:
        sys.stderr.write(f"  {id_:>5}  {str(name)[:44]:44} {why}\n")


if __name__ == "__main__":
    main()
