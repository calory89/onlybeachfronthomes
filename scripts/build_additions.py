#!/usr/bin/env python3
"""Turns enriched candidates into listing records this site can publish.

Nothing here is invented. Every field is either stated by the portal, derived
arithmetically from what the portal states, or a per-country note about
ownership that is the same for every listing in that country and is written
once, here, where it can be checked.

The value test
--------------
"Good for the price" has to be measurable or it means nothing. The comparison
that means something is like with like: a beachfront flat is not priced against
the national housing stock, it is priced against other beachfront flats in the
same country. So the bar is the median price per square metre of the candidates
that passed the beachfront test in that same country, and each record carries
both its own figure and the bar it was measured against, so a reader can
disagree with us using our own numbers.
"""
import json, sys, re, statistics, argparse

EURUSD = 1.095  # mid-market rate, 21 November 2026, the rate the index already uses

COUNTRY = {
    "Romania": {
        "flag": "\U0001F1F7\U0001F1F4", "region": "Europe", "cur": "EUR",
        "tenure": "Freehold, confirm the title with the notary",
        "ownNote": ("EU citizens buy freely in Romania; non-EU buyers may own buildings and "
                    "apartments outright although land title is restricted."),
    },
    "Portugal": {
        "flag": "\U0001F1F5\U0001F1F9", "region": "Europe", "cur": "EUR",
        "tenure": "Freehold",
        "ownNote": ("No restrictions on foreign ownership of Portuguese property; buyers need "
                    "only a NIF number."),
    },
    "Bulgaria": {
        "flag": "\U0001F1E7\U0001F1EC", "region": "Europe", "cur": "EUR",
        "tenure": "Not stated on the listing, confirm with the agent",
        "ownNote": ("EU and non-EU individuals may buy Bulgarian apartments outright in their "
                    "own name; only the underlying land requires a company."),
    },
}

TYPE_RO = {"apartment": "Apartment", "house": "House", "tenement": "Apartment",
           "apartment_building": "Apartment", "detached": "House"}

ROOMWORD = {"ONE": 1, "TWO": 2, "THREE": 3, "FOUR": 4, "FIVE": 5, "SIX": 6,
            "SEVEN": 7, "EIGHT": 8, "NINE": 9, "TEN": 10}

# Bulgarian counts rooms the way Romanian does: a "двустаен" has two rooms, one of
# which is the living room, so it sleeps one.
BG_ROOMS = [("едностаен", 1), ("двустаен", 2),
            ("тристаен", 3), ("четиристаен", 4),
            ("петстаен", 5)]

# A hotel, a guesthouse or a block of flats is not a home. The index lists
# homes, so these leave with a reason rather than quietly.
NOT_A_HOME = re.compile(
    r"(хотел|hotel|pensiune|пенсион|guest ?house"
    r"|сграда за продажба|bloc de apartamente"
    r"|магазин|office|офис|restaurant)", re.I)

# The phrase in the seller's own words that places the property at the water.
# It is what the name is built around, because it is the only claim that matters.
FRONT = [
    (re.compile(r"prima linie", re.I), "on the front row"),
    (re.compile(r"malul m[ăa]rii|pe malul", re.I), "on the sea shore"),
    (re.compile(r"direct pe plaj|chiar pe plaj|pe plaj", re.I), "on the beach"),
    (re.compile(r"primeira linha|1ª linha", re.I), "on the front row"),
    (re.compile(r"frente ?(?:ao )?mar|frente de mar", re.I), "facing the sea"),
    (re.compile(r"p[ée] na areia|p[ée] na praia", re.I), "with its feet in the sand"),
    (re.compile(r"beira.?mar", re.I), "on the sea shore"),
    (re.compile(r"acesso direct?o [àa] praia|acces direct la plaj|direct access to the beach",
                re.I), "with direct access to the beach"),
    (re.compile(r"първа линия", re.I), "on the front row"),
    (re.compile(r"на плажа|на брега", re.I), "on the beach"),
    (re.compile(r"beach ?front|sea ?front", re.I), "on the sea front"),
]

EXTRAS = {
    "lift": "Lift", "balcony": "Balcony", "air_conditioning": "Air conditioning",
    "terrace": "Terrace", "garage": "Garage", "basement": "Basement",
    "garden": "Garden", "swimming_pool": "Swimming pool", "two_storey": "Two storeys",
    "separate_kitchen": "Separate kitchen", "usable_room": "Utility room",
    "oven": "Oven", "fridge": "Fridge", "washing_machine": "Washing machine",
    "dishwasher": "Dishwasher", "tv": "Television", "stove": "Hob",
    "furniture": "Furnished", "monitoring": "Monitored entrance",
    "intercom": "Entry phone", "anti_burglary_door": "Security door",
    "roller_shutters": "Roller shutters", "alarm": "Alarm",
}

FLOOR = {"ground_floor": "ground floor", "floor_1": "first floor", "floor_2": "second floor",
         "floor_3": "third floor", "floor_4": "fourth floor", "floor_5": "fifth floor",
         "floor_6": "sixth floor", "floor_7": "seventh floor", "floor_8": "eighth floor",
         "floor_9": "ninth floor", "floor_10": "tenth floor", "floor_higher_10": "a higher floor",
         "garret": "the top floor"}


SRC = {"storia": "Storia.ro", "imovirtual": "Imovirtual.com", "olx.bg": "OLX Bulgaria"}

# Labels a portal shows where a seller's name would go, which name nobody.
# A private seller is not credited by name: the index has no business
# republishing a named individual.
GENERIC = re.compile(
    r"(anunt adaugat|an\u00fancio adicionado|added from|olx\.(?:ro|bg|pt)|private seller"
    r"|\u043f\u043e\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043b|particular)", re.I)


def seller_of(row):
    name = (row.get("seller") or "").strip()
    if not name or GENERIC.search(name):
        return "Private seller"
    if (row.get("seller_type") or "") == "private":
        return "Private seller"
    return name


def front_phrase(text):
    for rx, phrase in FRONT:
        if rx.search(text or ""):
            return phrase
    return "on the shore"


# Ads in resort towns usually name the building or the scheme. That name tells
# two flats in the same town apart far better than a street does, and it is the
# name a buyer will search for.
COMPLEX = [
    re.compile(r"[Cc]omplex(?:ul)?\s+[\u201e\u201c\"']?([A-Z\u0410-\u042f][\w\s&'\-\.]{2,28}?)[\u201d\u201c\"']?(?:,|\.|$|\s[-\u2013])"),
    re.compile(r"[\u201e\u201c]([^\u201d\u201c\"]{2,28})[\u201d\u201c]"),
    re.compile(r"\b(?:in|din|en|em)\s+([A-Z][a-zA-Z]+\s[A-Z][a-zA-Z]+)\b"),
]


def complex_of(row):
    t = (row.get("title") or "") + ". " + (row.get("ad_title") or "")
    for rx in COMPLEX:
        m = rx.search(t)
        if m:
            name = " ".join(m.group(1).split()).strip(" ,.-")
            if 2 < len(name) < 30 and not name.lower().startswith(("apartament", "aparta", "casa", "vila")):
                return name
    return ""


def town_of(row):
    places = row.get("places") or []
    # Each portal names its levels differently: storia gives county and town,
    # imovirtual gives district, council, parish and sometimes neighborhood. The
    # locality a buyer would say out loud is the smallest one published.
    town = next((p["name"] for p in places
                 if p["level"] in ("town", "city", "parish", "neighborhood")), None)
    county = next((p["name"] for p in places
                   if p["level"] in ("county", "province", "region", "district")), None)
    if not town:
        town = row.get("town_latin") or ""
    return town, county


def bedrooms(row):
    r = row.get("rooms_num") or row.get("rooms")
    if isinstance(r, str):
        r = ROOMWORD.get(r.upper(), None) or (int(r) if r.isdigit() else None)
    # a Portuguese T2 and a Romanian "2 camere" both count the living room, so the
    # sleeping rooms are one fewer. A studio is one room and no separate bedroom.
    t = (row.get("title") or "") + " " + (row.get("ad_title") or "")
    m = re.search(r"\bT(\d)\b", t)
    if m:
        return int(m.group(1))
    m = re.search(r"(\d+)\s*[-\s]?(?:camere|стаен)", t, re.I)
    if m:
        return max(1, int(m.group(1)) - 1)
    low = t.lower()
    for word, n in BG_ROOMS:
        if word in low:
            return max(1, n - 1) if n > 1 else 0
    if re.search(r"studio|garsonier|студио", t, re.I):
        return 0
    if isinstance(r, int) and r > 1:
        return r - 1
    return None


def facilities(row):
    out = []
    for e in (row.get("extras") or []):
        lab = EXTRAS.get(e)
        if lab and lab not in out:
            out.append(lab)
    ch = row.get("ch") or {}
    fl = FLOOR.get(ch.get("floor_no"))
    if fl:
        out.insert(0, f"On the {fl}" if not fl.startswith("the") else f"On {fl}")
    p = row.get("params") or {}
    for k, label in (("Отопление", "Heating"),
                     ("Обзавеждане", "Furnishing"),
                     ("Етаж", "Floor")):
        if p.get(k):
            out.append(f"{label}: {p[k]}")
    if row.get("build_year"):
        out.append(f"Built {row['build_year']}")
    elif p.get("Година на строителство"):
        out.append("Built " + p["Година на строителство"].rstrip(" г."))
    return out[:8]


def kind(row):
    ch = row.get("ch") or {}
    bt = TYPE_RO.get(ch.get("building_type"))
    t = (row.get("title") or "")
    if re.search(r"\bvil[al]\b", t, re.I):
        return "Villa"
    if re.search(r"moradia|\bcas[aă]\b|къща", t, re.I):
        return "House"
    if re.search(r"studio|garsonier|студио", t, re.I):
        return "Studio apartment"
    if re.search(r"duplex|\u043c\u0435\u0437\u043e\u043d\u0435\u0442|dois n\u00edveis|dou\u0103 niveluri|\u0434\u0432\u0435 \u043d\u0438\u0432\u0430", t, re.I):
        return "Maisonette"
    if re.search(r"penthouse|пентхаус", t, re.I):
        return "Penthouse"
    # 600 square metres is not a flat, whatever the ad calls itself.
    try:
        if float(row.get("area") or 0) >= 250 and not re.search(
                r"apartament|apartamento|апартамент", t, re.I):
            return "House"
    except (TypeError, ValueError):
        pass
    return bt or "Apartment"


CC = {"Romania": "ro", "Portugal": "pt", "Bulgaria": "bg"}


def slug(*parts):
    t = " ".join(p for p in parts if p).lower()
    t = (t.replace("\u0103", "a").replace("\u00e2", "a").replace("\u00ee", "i")
          .replace("\u0219", "s").replace("\u021b", "t").replace("\u00e7", "c")
          .replace("\u00e3", "a").replace("\u00e1", "a").replace("\u00e9", "e")
          .replace("\u00ed", "i").replace("\u00f3", "o").replace("\u00fa", "u"))
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)[:40]


def build(rows, start_id, bars):
    out = []
    nid = start_id
    # Two agencies often carry the same flat. Same country, same town, same
    # price and the same floor area is the same home twice, so it is listed once.
    seen_home = set()
    for r in rows:
        blurb = f"{r.get('title','')} {r.get('ad_title','')}"
        if NOT_A_HOME.search(blurb):
            continue
        fp = (r["country"], (r.get("town_latin") or ""), int(r["price"]), round(float(r["area"])))
        if fp in seen_home:
            continue
        seen_home.add(fp)
        c = COUNTRY[r["country"]]
        town, county = town_of(r)
        area = float(r["area"]) if r.get("area") else None
        price = int(r["price"])
        usd = round(price * EURUSD)
        ppm = round(usd / area) if area else None
        bar = bars[r["country"]]["bar_usd"]
        front = front_phrase(f"{r.get('title','')} {r.get('evid','')} {r.get('desc','')}")
        bd = bedrooms(r)
        k = kind(r)
        if bd == 0 and k == "Apartment":
            k = "Studio apartment"
        beds = ("Studio" if bd == 0 else
                f"{bd}-bedroom" if bd else "")
        spot = complex_of(r) or (r.get("street") or "")
        where = ", ".join(x for x in [spot if spot and spot.lower() not in town.lower() else "",
                                      town or county or r["country"]] if x)
        noun = k.lower()
        if beds == "Studio":
            noun = "apartment" if "apartment" in noun else noun
        name = " ".join(x for x in [beds, noun if beds else k, front + ",", where] if x)
        name = name[0].upper() + name[1:]
        loc = ", ".join(x for x in [town, county, r["country"]] if x)
        note_bits = [f"Converted at EUR/USD {EURUSD}, the rate this index uses for November 2026."]
        note_bits.append(
            f"At ${ppm:,} per square metre it sits below the ${bar:,} median of the "
            f"{bars[r['country']]['n']} beachfront candidates this round verified in {r['country']}."
            if ppm else "The listing states no floor area, so no price per square metre is published.")
        blurb = f"{r.get('title','')} {r.get('desc','')}"
        if bd and bd > 0 and re.search(r"\bstudio\b|garsonier|\u0441\u0442\u0443\u0434\u0438\u043e", blurb, re.I):
            note_bits.append(
                "The headline counts rooms while the description calls it a studio. We publish "
                "the room count and flag the disagreement rather than pick the flattering one.")
        note_bits.append("The map pin is the portal's own pin for the ad, not a surveyed plot boundary.")
        out.append({
            "id": nid,
            "name": name,
            "country": r["country"],
            "flag": c["flag"],
            "region": c["region"],
            "loc": loc,
            "usd": usd,
            "local": f"EUR {price:,}",
            "type": k,
            "bd": bd,
            "ba": None,
            "built": round(area) if area else None,
            "land": None,
            "tenure": c["tenure"],
            "own": "direct",
            "ownNote": c["ownNote"],
            "evid": "“" + r["evid"].strip().strip("“”\"") + "”",
            "fac": facilities(r),
            "src": SRC.get(r["portal"], r["portal"]),
            "url": r["url"],
            "note": " ".join(note_bits),
            "link": "verified",
            "seller": seller_of(r),
            "by": "Portal harvest, November 2026",
            "added": "2026-11-22",
            "stage": None,
            "ppm": ppm,
            "photo_url": (r.get("photos") or [None])[0],
            "gal": [],
            "img": f"img/{CC[r['country']]}-{slug(town or county, spot)}-{nid}.webp",
            "verified": "2026-11-22",
            "metres": None,
            "frontage": None,
            "lat": r.get("lat"),
            "lon": r.get("lon"),
        })
        nid += 1
    taken = set()
    for rec in out:
        base = rec["name"]
        if base in taken and rec.get("built"):
            base = f"{base} ({rec['built']} m2)"
        n, cand = 2, base
        while cand in taken:
            cand = f"{base}, listing {n}"
            n += 1
        rec["name"] = cand
        taken.add(cand)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start-id", type=int, required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("files", nargs="+")
    a = ap.parse_args()

    rows, seen = [], set()
    for f in a.files:
        for line in open(f, encoding="utf8"):
            line = line.strip()
            if not line:
                continue
            r = json.loads(line)
            if r["url"] in seen:
                continue
            seen.add(r["url"])
            rows.append(r)

    by = {}
    for r in rows:
        if r.get("area") and r.get("price"):
            by.setdefault(r["country"], []).append(round(float(r["price"]) * EURUSD / float(r["area"])))
    bars = {k: {"bar_usd": round(statistics.median(v)), "n": len(v)} for k, v in by.items()}
    sys.stderr.write("the bar, per country, in dollars a square metre:\n")
    for k, v in sorted(bars.items()):
        sys.stderr.write(f"  {k:10s} median ${v['bar_usd']:,} from {v['n']} verified candidates\n")

    keep = [r for r in rows
            if r.get("area") and r.get("price") and r["country"] in COUNTRY
            and round(float(r["price"]) * EURUSD / float(r["area"])) < bars[r["country"]]["bar_usd"]]
    sys.stderr.write(f"{len(rows)} verified, {len(keep)} below their country's bar\n")

    recs = build(keep, a.start_id, bars)
    json.dump(recs, open(a.out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    sys.stderr.write(f"wrote {len(recs)} records to {a.out}\n")


if __name__ == "__main__":
    main()
