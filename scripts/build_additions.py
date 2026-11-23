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
import json, sys, re, os, glob, statistics, argparse, datetime

EURUSD = 1.095  # mid-market rate, 21 November 2026, the rate the index already uses

# A listing's price is the seller's, in the seller's currency, and the dollar
# figure beside it is ours. Each rate says where it came from and when, and
# every record that uses one says so in its note, because a conversion is the
# one number on a listing page that nobody else can check later.
RATES = {
    "EUR": EURUSD,
    # 1 USD = 4.0613 PLN, Narodowy Bank Polski table A, 20 November 2026
    "PLN": 0.2462,
    # European Central Bank reference rates, 20 November 2026: EUR/USD 1.0990
    # and EUR/RON 5.3493, so one leu is 1.0990 / 5.3493 dollars. Storia quotes
    # a few Romanian adverts in lei rather than euro.
    "RON": 0.2054,
}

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
    "Poland": {
        "flag": "\U0001F1F5\U0001F1F1", "region": "Europe", "cur": "PLN",
        "tenure": "Freehold, confirm the title and any perpetual usufruct with the notary",
        "ownNote": ("Citizens of the European Economic Area and Switzerland buy freely in "
                    "Poland. Everyone else needs a permit from the Minister of the Interior "
                    "for land or a house, but a separate flat bought to live in is exempt "
                    "under the 1994 Act on the ownership of accommodations, except in the "
                    "border area. Confirm your own case with a Polish notary."),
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
    r"(хотел|hotel|pensiune|пенсион|pensjonat|guest ?house"
    r"|сграда за продажба|bloc de apartamente"
    r"|магазин|office|офис|restaurant|lokal użytkow|hala\b)", re.I)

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
    (re.compile(r"pierwsz\w* lini\w* brzegow|w pierwszej linii", re.I), "on the front row"),
    (re.compile(r"przy samej plaż|bezpośrednio (?:przy|nad) plaż", re.I), "right at the beach"),
    (re.compile(r"nad samym morzem", re.I), "right on the sea"),
    (re.compile(r"wejście na plaż|z wyjściem na plaż", re.I), "with its own way onto the beach"),
    (re.compile(r"beach ?front|sea ?front", re.I), "on the sea front"),
]

# The same name in Spanish. The index publishes a Spanish page for every
# listing, and until now the Spanish page carried the English name: "2-bedroom
# apartment facing the sea, Vagos" under a heading that said "Por que esta
# cuenta como primera linea". The name is built from parts, so the Spanish one
# is built from the same parts rather than translated afterwards.
FRONT_ES = {
    "on the front row": "en primera línea",
    "on the sea shore": "en la orilla del mar",
    "on the beach": "en la playa",
    "facing the sea": "frente al mar",
    "with its feet in the sand": "con los pies en la arena",
    "with direct access to the beach": "con acceso directo a la playa",
    "right at the beach": "junto a la playa",
    "right on the sea": "justo sobre el mar",
    "with its own way onto the beach": "con salida propia a la playa",
    "on the sea front": "en primera línea de mar",
    "on the shore": "en la orilla",
}

KIND_ES = {
    "Villa": "Villa", "House": "Casa", "Studio apartment": "Estudio",
    "Maisonette": "Dúplex", "Penthouse": "Ático", "Apartment": "Apartamento",
    "Residence": "Residencia", "Land": "Terreno",
}


def name_es_of(k, bd, front, where):
    """Casa de 3 dormitorios en primera linea, Caminha."""
    noun = KIND_ES.get(k, k)
    if bd == 0:
        noun = "Estudio"
        beds = ""
    elif bd:
        beds = f"de {bd} dormitorio{'s' if bd != 1 else ''}"
    else:
        beds = ""
    out = " ".join(x for x in [noun, beds, FRONT_ES.get(front, front)] if x)
    return (out + ", " + where) if where else out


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
    r"(anunt adaugat|anúncio adicionado|added from|olx\.(?:ro|bg|pt)|private seller"
    r"|потребител|particular)", re.I)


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
    re.compile(r"[Cc]omplex(?:ul)?\s+[„“\"']?([A-ZА-Я][\w\s&'\-\.]{2,28}?)[”“\"']?(?:,|\.|$|\s[-–])"),
    re.compile(r"[„“]([^”“\"]{2,28})[”“]"),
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
    # Polish counts the living room as a room too: "2 pokoje" sleeps one.
    m = re.search(r"(\d+)\s*[-\s]?pok(?:oj|\b)", t, re.I)
    if m:
        return max(1, int(m.group(1)) - 1)
    for word, k in (("jednopokojow", 1), ("dwupokojow", 2), ("trzypokojow", 3),
                    ("czteropokojow", 4), ("pięciopokojow", 5)):
        if word in t.lower():
            return max(1, k - 1) if k > 1 else 0
    low = t.lower()
    for word, n in BG_ROOMS:
        if word in low:
            return max(1, n - 1) if n > 1 else 0
    if re.search(r"studio|garsonier|студио|kawalerk", t, re.I):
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
    if re.search(r"\bvil[al]\b|\bwill[aei]\b", t, re.I):
        return "Villa"
    # "Casa del Mar" is the name of an apartment complex in Mamaia and it made
    # a flat there a House. A Romance article or preposition after the word
    # means it is part of a proper name, not the kind of building for sale.
    if re.search(r"moradia|\bcas[aă]\b(?!\s+(?:del|de|di|della|das|dos|do|da)\b)|къща|\bdom\b|domek", t, re.I):
        return "House"
    if re.search(r"studio|garsonier|студио|kawalerk", t, re.I):
        return "Studio apartment"
    if re.search(r"duplex|мезонет|dois níveis|două niveluri|две нива", t, re.I):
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


CC = {"Romania": "ro", "Portugal": "pt", "Bulgaria": "bg", "Poland": "pl"}


def slug(*parts):
    t = " ".join(p for p in parts if p).lower()
    # Letters that do not decompose into a Latin base plus an accent have to be
    # mapped by hand, or they vanish: Mrzeżyno became "mrze-yno" and
    # Władysławowo became "wadysawowo" the first time Poland was harvested.
    for a, b in (("ă", "a"), ("â", "a"), ("î", "i"), ("ș", "s"),
                 ("ț", "t"), ("ç", "c"), ("ã", "a"), ("á", "a"),
                 ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"),
                 ("ł", "l"), ("ż", "z"), ("ź", "z"), ("ś", "s"),
                 ("ń", "n"), ("ć", "c"), ("ą", "a"), ("ę", "e"),
                 ("đ", "d"), ("ø", "o"), ("ß", "ss"), ("ı", "i")):
        t = t.replace(a, b)
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)[:40]


# A seller's own sentence is what this index publishes, and eight of the 116
# Romanian descriptions read in November carried a mobile number or an email in
# the body. Quoting one sentence keeps those out by construction; this refuses
# the build if one ever gets through, because a published phone number is not
# the sort of mistake to find out about from the person whose number it is.
CONTACT = re.compile(r"(?:\+|00)\d[\d\s().-]{7,}\d|\b0[\d\s().-]{8,}\d\b"
                     r"|[\w.+-]+@[\w-]+\.[a-z]{2,}", re.I)


def quote_of(r):
    """The seller's sentence, in quotation marks, refused if it carries a way
    of contacting anybody."""
    ev = str(r.get("evid") or "").strip().strip("“”\"")
    # A sentence can begin in the middle of a number, because the sentence
    # before it ended in one: "350.000 € Apartamento T2 em frente à praia"
    # reads as a typo on a published page. Drop the fragment, keep the words.
    ev = re.sub(r"^[\d\s.,]{1,12}(?:€|\$|zł|lei|лв\.?|EUR|USD|PLN|RON)\s*", "", ev).strip()
    # Three ways a quote starts in the wrong place, all of them from the
    # sentence before it rather than from the seller's carelessness:
    # an HTML attribute that survived the text extraction, the word the portal
    # prints above every description, and the tail of a measurement -
    # "...кв.м на първа линия" cut after the м.
    ev = re.sub(r'^[^>]{0,160}?(?:data-testid|class)="[^"]*"[^>]{0,80}>\s*', "", ev)
    ev = re.sub(r"^(?:Описание|Description|Descri[cç][aã]o|Descriere|Opis)\b[\s:.-]*", "", ev)
    ev = re.sub(r"^(?:м|m|кв|mp|m2|м²)\b[\s.,]*", "", ev)
    ev = ev.strip()
    # An advert's sunshine and sparkle emoji belong to the advert, not to an
    # index of evidence. The flags on this site are set by the index itself.
    ev = re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u2B00-\u2BFF]", "", ev)
    ev = re.sub(r"\s+([.,;:!?])", r"\1", re.sub(r"\s{2,}", " ", ev)).strip(" .,;:-")
    hit = CONTACT.search(ev)
    if hit:
        sys.stderr.write(f"REFUSED: the quote for {r.get('id')} carries contact "
                         f"details: {hit.group(0)[:24]}\n")
        sys.exit(1)
    return "“" + ev + "”"


def build(rows, start_id, bars, out_path=""):
    out = []
    nid = start_id
    # Two agencies often carry the same flat. Same country, same town, same
    # price and the same floor area is the same home twice, so it is listed once.
    # What the index already holds, so a re-advertised home is not published a
    # second time under a new id. An agency reposts a house that has not sold
    # and the new advert has a new address, so the URL alone does not catch it:
    # one Balchik house came back with a slightly different headline and the
    # same price and floor area, and only the duplicate-title check in the
    # build stopped it going live.
    seen_home = set()
    already = set()
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    mine = os.path.abspath(out_path) if out_path else ""
    for f in sorted(glob.glob(os.path.join(here, "data", "additions*.json"))
                    + [os.path.join(here, "data", x) for x in
                       ("held-back.json", "retired.json", "rejections.json", "above-the-bar.json")]):
        if os.path.abspath(f) == mine or not os.path.exists(f):
            continue
        try:
            for x in json.load(open(f, encoding="utf8")):
                if not isinstance(x, dict):
                    continue
                if isinstance(x.get("url"), str):
                    already.add(("url", x["url"].split("?")[0]))
                if x.get("country") and x.get("usd") and x.get("built"):
                    already.add(("home", x["country"], int(x["usd"]), round(float(x["built"]))))
        except Exception as e:
            sys.stderr.write(f"could not read {f}: {e}\n")
    if already:
        sys.stderr.write(f"the index already holds {len(already)} url(s) and price/area pairs\n")
    for r in rows:
        blurb = f"{r.get('title','')} {r.get('ad_title','')}"
        if NOT_A_HOME.search(blurb):
            continue
        fp = (r["country"], (r.get("town_latin") or ""), int(r["price"]), round(float(r["area"])))
        if ("url", str(r.get("url") or "").split("?")[0]) in already:
            sys.stderr.write(f"{r.get('id')}: this advert is already in the index\n")
            continue
        if fp in seen_home:
            continue
        seen_home.add(fp)
        c = COUNTRY[r["country"]]
        town, county = town_of(r)
        area = float(r["area"]) if r.get("area") else None
        price = int(r["price"])
        cur = (r.get("currency") or c["cur"]).upper()
        if cur not in RATES:
            sys.stderr.write(f"{r['url']}: no rate for {cur}, skipped\n")
            continue
        rate = RATES[cur]
        usd = round(price * rate)
        # The same home, re-advertised. An agency reposts what has not sold and
        # the new advert has a new address, so the URL does not catch it; the
        # price and the floor area do. One Balchik house came back this way and
        # only the duplicate-title check in the build stopped it going live.
        if area and ("home", r["country"], usd, round(area)) in already:
            sys.stderr.write(f"{r.get('id')}: the index already holds a {r['country']} listing "
                             f"at ${usd:,} of {round(area)} m2, so this is the same home again\n")
            continue
        ppm = round(usd / area) if area else None
        bar = bars[r["country"]]["bar_usd"]
        front = front_phrase(f"{r.get('title','')} {r.get('evid','')} {r.get('desc','')}")
        bd = bedrooms(r)
        # The advert's own two numbers can disagree: 212 square metres over two
        # rooms means one of them is wrong and we do not know which. The area is
        # the one the portal's own price per square metre agrees with, so the
        # area stays, the bedroom count goes, and the note says why. Eighty-five
        # square metres a room clears a genuinely open-plan penthouse.
        wide = bool(rooms_of(r) and area and area / rooms_of(r) > 85)
        if wide:
            bd = None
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
        # The country is deliberately not in this line. Every page that prints a
        # location adds the country after it, so writing it here produced
        # "Vagos, Aveiro, Portugal, Portugal" on 147 listings before anyone
        # noticed. The build trims the old ones; new ones do not need trimming.
        loc = ", ".join(x for x in [town, county] if x)
        note_bits = [f"Converted at {cur}/USD {rate}, the rate this index uses for November 2026."
                     if cur != "EUR" else
                     f"Converted at EUR/USD {rate}, the rate this index uses for November 2026."]
        note_bits.append(
            f"At ${ppm:,} per square metre it sits below the ${bar:,} median of the "
            f"{bars[r['country']]['n']} beachfront candidates this round verified in {r['country']}."
            if ppm else "The listing states no floor area, so no price per square metre is published.")
        blurb = f"{r.get('title','')} {r.get('desc','')}"
        if bd and bd > 0 and re.search(r"\bstudio\b|garsonier|студио", blurb, re.I):
            note_bits.append(
                "The headline counts rooms while the description calls it a studio. We publish "
                "the room count and flag the disagreement rather than pick the flattering one.")
        if wide:
            note_bits.append(
                f"The advert gives {round(area)} square metres and {rooms_of(r)} room(s). Those two "
                "figures do not sit together, and the area is the one the portal's own price per "
                "square metre agrees with, so this record publishes the area and no bedroom count.")
        note_bits.append("The map pin is the portal's own pin for the ad, not a surveyed plot boundary.")
        out.append({
            "id": nid,
            "name": name,
            "name_es": name_es_of(k, bd, front, where),
            "country": r["country"],
            "flag": c["flag"],
            "region": c["region"],
            "loc": loc,
            "usd": usd,
            "local": f"{cur} {price:,}",
            "type": k,
            "bd": bd,
            "ba": None,
            "built": round(area) if area else None,
            "land": None,
            "tenure": c["tenure"],
            "own": ("conditional" if r["country"] == "Poland"
                    and k in ("House", "Villa") else "direct"),
            "ownNote": c["ownNote"],
            "evid": quote_of(r),
            "fac": facilities(r),
            "src": SRC.get(r["portal"], r["portal"]),
            "url": r["url"],
            "note": " ".join(note_bits),
            "link": "verified",
            "seller": seller_of(r),
            "by": "Portal harvest, November 2026",
            # The day the record was made, not a date typed in once and left to
            # drift: every wave after the first inherited 22 November.
            "added": datetime.date.today().isoformat(),
            "stage": None,
            "ppm": ppm,
            "photo_url": (r.get("photos") or [None])[0],
            # The rest of the portal's gallery, for scripts/fetchimg.py to fall
            # back on. A portal expires one image at a time and a listing with
            # eleven good photographs should not be held back because the first
            # of them has gone. These are not published; "gal" is.
            "photo_alts": list(r.get("photos") or [])[1:6],
            "gal": [],
            "img": f"img/{CC[r['country']]}-{slug(town or county, spot)}-{nid}.webp",
            "verified": datetime.date.today().isoformat(),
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


def normalise(r):
    """Every portal describes a home in its own words, and this is the one
    place that knows which. A record arrives here as the portal wrote it and
    leaves in the shape the rest of this file reads: places, ch, rooms_num,
    build_year. Nothing is invented, only renamed."""
    if r.get("portal") in ("otodom.pl", "storia.ro", "imovirtual.com"):
        p = r.get("params") or {}
        # Both portals name the same characteristics with the same keys, so one
        # branch reads either. The county is taken from the card's own location
        # line rather than from the folded region name used for filtering,
        # because the line is what the portal actually printed.
        # Storia and Imovirtual leave the card's places empty, so the location
        # line the portal printed is what the record is built from: "Povoa de
        # Varzim, Porto" is a town and the thing above it.
        if r.get("portal") in ("storia.ro", "imovirtual.com") and not r.get("places"):
            bits = [x.strip() for x in str(r.get("loc") or "").split(",") if x.strip()]
            # Written out rather than continued over two lines: this file travels
            # to the repository through a transport that doubled the line
            # continuation and left main with a file Python would not parse.
            places = []
            if bits:
                places.append({"name": bits[0], "level": "town"})
            if len(bits) > 1:
                places.append({"name": bits[1],
                               "level": "district" if r.get("portal") == "imovirtual.com"
                               else "county"})
            r["places"] = places
        r.setdefault("places", [x for x in (
            {"name": r.get("town") or "", "level": "town"},
            {"name": (r.get("province") or "").capitalize(), "level": "province"},
        ) if x["name"]])
        r.setdefault("ch", {"floor_no": p.get("floor_no"),
                            "building_type": p.get("building_type")})
        r.setdefault("rooms_num", p.get("rooms_num") or r.get("rooms"))
        if p.get("build_year"):
            r.setdefault("build_year", p["build_year"])
        r.setdefault("town_latin", r.get("town") or "")
    return r


def rate_of(r):
    """The rate for the currency this advert quotes, or the country's usual one."""
    cur = (r.get("currency") or COUNTRY.get(r.get("country"), {}).get("cur") or "EUR").upper()
    return RATES.get(cur)


def rooms_of(r):
    """How many rooms the portal says the home has, counting the living room
    the way the Bulgarian market counts it: a 2-стаен is two rooms, one of
    which is the living room."""
    v = str((r.get("params") or {}).get("Тип апартамент", ""))
    m = re.match(r"\s*(\d+)", v)
    return int(m.group(1)) if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start-id", type=int, required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--bar-from", nargs="*", default=None,
                    help="the candidates the bar is measured from, when that is a "
                         "larger set than the ones being published. The bar is the "
                         "median of everything that passed the beachfront test in a "
                         "country, so measuring it against a hand-picked shortlist "
                         "would be measuring it against itself.")
    ap.add_argument("files", nargs="+")
    a = ap.parse_args()

    def read(paths):
        out, seen = [], set()
        for f in paths:
            for line in open(f, encoding="utf8"):
                line = line.strip()
                if not line:
                    continue
                r = normalise(json.loads(line))
                if r["url"] in seen:
                    continue
                seen.add(r["url"])
                out.append(r)
        return out

    rows = read(a.files)
    population = read(a.bar_from) if a.bar_from else rows

    by = {}
    skipped = []
    for r in population:
        if not (r.get("area") and r.get("price")):
            continue
        rate = rate_of(r)
        # A currency with no rate of its own used to bring the whole run down
        # here. It should only cost that one advert: a price nobody can convert
        # is a price this index cannot publish, so it is named and left out.
        if rate is None:
            skipped.append(f"{r.get('id')} ({r.get('currency')})")
            continue
        by.setdefault(r["country"], []).append(round(float(r["price"]) * rate / float(r["area"])))
    if skipped:
        sys.stderr.write(f"no exchange rate for {len(skipped)} advert(s), left out: {', '.join(skipped)}\n")
    bars = {k: {"bar_usd": round(statistics.median(v)), "n": len(v)} for k, v in by.items()}
    if a.bar_from:
        sys.stderr.write(f"the bar is measured against {len(population)} candidate(s), "
                         f"and {len(rows)} are being built\n")
    sys.stderr.write("the bar, per country, in dollars a square metre:\n")
    for k, v in sorted(bars.items()):
        sys.stderr.write(f"  {k:10s} median ${v['bar_usd']:,} from {v['n']} verified candidates\n")

    keep = [r for r in rows
            if r.get("area") and r.get("price") and r["country"] in COUNTRY
            and rate_of(r) and round(float(r["price"]) * rate_of(r) / float(r["area"])) < bars[r["country"]]["bar_usd"]]
    sys.stderr.write(f"{len(rows)} verified, {len(keep)} below their country's bar\n")


    recs = build(keep, a.start_id, bars, a.out)
    json.dump(recs, open(a.out, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    sys.stderr.write(f"wrote {len(recs)} records to {a.out}\n")


if __name__ == "__main__":
    main()
