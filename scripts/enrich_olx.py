#!/usr/bin/env python3
"""Second pass over the candidates that survived scripts/harvest_olx.py.

The card gives a price, an area and a town. The advert itself gives the
gallery, the declared parameters and the seller, which is what a listing page
needs, and OLX publishes no coordinates in any country, so the pin is geocoded
from the town the advert names.

Two things here are worth knowing before trusting the output:

The geocoder is bounded to each country's own coast. Unbounded, it will happily
answer with a town of the same name 200 km inland: Bulgaria has a Byala on the
Danube plain as well as one on the sea, Poland has more than one Mielno, and
Romania has a Costinesti in Vaslui. A pin outside the box is not a beachfront
pin, so the candidate is held back rather than published next to a wrong map.

An agency is credited by name. A private seller is not: this index has no
business republishing a named individual, so it says "Private seller" instead.
"""
import argparse, json, random, re, sys, time, unicodedata
import urllib.parse, urllib.request

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from harvest_olx import COUNTRIES, get, text_of

GEO = "https://nominatim.openstreetmap.org/search"
AGENT = "onlybeachfronthomes.com listing geocoder (contact via the site)"

CYR = {"а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ж": "zh",
       "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n",
       "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f",
       "х": "h", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sht", "ъ": "a",
       "ь": "", "ю": "yu", "я": "ya"}

# Towns the English-speaking world already has its own name for.
EXONYM = {
    "Слънчев бряг": "Sunny Beach", "Златни пясъци": "Golden Sands",
    "Несебър": "Nessebar", "Св. Влас": "Sveti Vlas", "Свети Влас": "Sveti Vlas",
    "Бяла": "Byala", "Дюни": "Duni", "Слънчев ден": "Sunny Day",
    "Св. Константин и Елена": "Saints Constantine and Helena",
    "Gdańsk": "Gdansk", "Świnoujście": "Swinoujscie", "Kołobrzeg": "Kolobrzeg",
    "Łeba": "Leba", "Władysławowo": "Wladyslawowo", "Międzyzdroje": "Miedzyzdroje",
    "Jastrzębia Góra": "Jastrzebia Gora", "Dziwnów": "Dziwnow",
    "Mrzeżyno": "Mrzezyno", "Dźwirzyno": "Dzwirzyno", "Jarosławiec": "Jaroslawiec",
    "Constanța": "Constanta", "Năvodari": "Navodari", "Costinești": "Costinesti",
    "Mangalia": "Mangalia", "Agigea": "Agigea", "Eforie Nord": "Eforie Nord",
}

# How each country's adverts label a seller who is a person rather than a firm
PRIVATE = {
    "bg": ("Потребител", "Частно лице", "Бизнес"),
    "pl": ("Osoba prywatna", "Firma", "Użytkownik"),
    "ro": ("Persoană fizică", "Persoana fizica", "Companie", "Utilizator"),
}

# The portal's own answer to "can it be lived in", and the answers that mean no
CONDITION_KEYS = ("Състояние на сградата", "Stan", "Stare", "Stan wykończenia")
UNFINISHED = re.compile(
    r"(строеж|акт 14"
    r"|do remontu|stan surowy|stan deweloperski|do wykończenia"
    r"|nefinisat|semifinisat|structură|in construc)", re.I)


def translit(s):
    """Cyrillic to Latin, word by word, so a digraph does not come out
    shouting: Ш is one letter in Cyrillic and two in Latin, and the naive rule
    gives both of them the capital."""
    latin = "".join(CYR.get(c.lower(), c.lower()) for c in s)
    return " ".join(w[:1].upper() + w[1:] if w else w for w in latin.split(" "))


def ascii_fold(s):
    return "".join(c for c in unicodedata.normalize("NFD", s)
                   if unicodedata.category(c) != "Mn")


def latin(town):
    """The name the index publishes: the exonym where one exists, the
    transliteration for Cyrillic, otherwise the town's own spelling."""
    t = town.strip()
    if t in EXONYM:
        return EXONYM[t]
    if any("Ѐ" <= c <= "ӿ" for c in t):
        return translit(t)
    return t


def town_of(row, cc):
    """The town the advert itself names, out of the card's location line.

    OLX writes "Kolobrzeg - Odswiezono dnia 21 listopada 2026" in Poland,
    "Mamaia - Reactualizat la 21 noiembrie 2026" in Romania and
    "gr. Balchik - Obnoveno na 22 noemvri 2026" in Bulgaria: the town, a dash,
    and when the advert was last touched."""
    loc = (row.get("loc") or "").split(" - ")[0].strip()
    loc = re.sub(r"^(?:гр\.|с\.|к\.к\.)\s*", "", loc).strip()
    # "Varna, Tsentar" in Bulgaria and "Gdansk, Przymorze" in Poland: the
    # district is after the comma and the town is the part worth geocoding.
    loc = loc.split(",")[0].strip()
    return loc


def geocode(town, cc, cache):
    key = (cc, town)
    if key in cache:
        return cache[key]
    c = COUNTRIES[cc]
    lon0, lat0, lon1, lat1 = c["box"]
    q = urllib.parse.quote(f"{latin(town)}, {c['name']}")
    url = (f"{GEO}?q={q}&format=json&limit=1&countrycodes={cc}"
           f"&bounded=1&viewbox={lon0},{lat1},{lon1},{lat0}")
    try:
        with urllib.request.urlopen(
                urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=30) as r:
            body = r.read().decode("utf8", "replace")
    except Exception:
        body = "[]"
    time.sleep(1.2)
    try:
        js = json.loads(body)
        hit = (float(js[0]["lat"]), float(js[0]["lon"])) if js else (None, None)
    except Exception:
        hit = (None, None)
    # bounded=1 is a hint to Nominatim rather than a promise, so it is checked
    if hit[0] is not None and not (lat0 <= hit[0] <= lat1 and lon0 <= hit[1] <= lon1):
        hit = (None, None)
    # A failure is not an answer: caching it would condemn every later advert
    # in the same town on the strength of one rate-limited request.
    if hit[0] is not None:
        cache[key] = hit
    return hit


def enrich(row, cc, cache):
    c = COUNTRIES[cc]
    h = get(row["url"], c["lang"])
    if not h:
        return None, "page would not load on the second pass"
    h = re.sub(r"<style[^>]*>.*?</style>", "", h, flags=re.S)

    photos = list(dict.fromkeys(re.findall(
        r'src="(https://[a-z]+\.apollo\.olxcdn\.com[^"]+)"', h)))[:12]
    if not photos:
        return None, "no photograph on the listing"

    out = dict(row)
    out["photos"] = [p.split(";s=")[0] for p in photos]

    j = h.find('data-testid="ad-parameters-container"')
    params = {}
    if j > 0:
        txt = text_of(h[j:j + 2500])
        for part in [p.strip() for p in txt.split("␟") if ":" in p]:
            k, _, v = part.partition(":")
            params[k.strip()] = v.strip()
    out["params"] = params

    town = town_of(row, cc)
    out["town"] = town
    out["town_latin"] = latin(town)
    lat, lon = geocode(town, cc, cache) if town else (None, None)
    out["lat"], out["lon"] = lat, lon
    if lat is None:
        return None, f"could not place {town or 'the town'} on this country's coast"

    trader = re.search(r'data-testid="trader-title"[^>]*>(.{0,400})', h, re.S)
    name = ""
    if trader:
        parts = [p.strip() for p in text_of(trader.group(1)).split("␟") if p.strip()]
        name = next((p for p in parts if 2 < len(p) < 60), "")
    out["seller"] = "Private seller" if (not name or name in PRIVATE.get(cc, ())) else name

    cond = next((params[k] for k in CONDITION_KEYS if k in params), "")
    out["condition"] = cond
    if cond and UNFINISHED.search(cond):
        return None, f"the portal's own condition field says {cond}"
    return out, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--country", required=True, choices=sorted(COUNTRIES))
    a = ap.parse_args()
    cache, ok, held, reasons = {}, 0, 0, {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        res, why = enrich(json.loads(line), a.country, cache)
        time.sleep(0.8 + random.random())
        if not res:
            held += 1
            reasons[why] = reasons.get(why, 0) + 1
            continue
        ok += 1
        print(json.dumps(res, ensure_ascii=False))
    sys.stderr.write(f"enriched {ok}, held back {held}\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:4d}  {k}\n")


if __name__ == "__main__":
    main()
