#!/usr/bin/env python3
"""The property portals that let you search the seller's own words.

Otodom in Poland and Storia in Romania are the same group's property portals,
and they share one habit no other portal here has: they filter on the words in
the description. So this does not crawl towns. It asks for the phrases that
make a beachfront claim, in the portal's own language, and reads what comes
back.

OLX Poland proved why that matters: 1,218 adverts off 29 coastal towns produced
two that place the property at the water. On Otodom the same question returned
245 adverts and 74 of them survived every gate.

Everything the index needs is in each page's own __NEXT_DATA__ JSON, including
the coordinates and the portal's own construction_status, so nothing is
geocoded, no town name has to be matched, and "can it be lived in" is answered
by the portal rather than by adjectives.

The gates are the ones in scripts/harvest_olx.py, each portal's vocabulary and
all, because a claim is a claim whichever portal it was typed into.

The file is still called harvest_otodom.py because two sessions are writing to
this repository at once and a rename is the one change that collides with
everything.

Usage:
  harvest_otodom.py collect --portal ro > pool/ro.jsonl
  harvest_otodom.py verify  --portal ro --all < pool/ro.jsonl > pool/ro-read.jsonl
"""
import argparse, html, json, random, re, sys, time, urllib.parse

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from harvest_olx import (COUNTRIES, get, INLAND_WATER, SEA, NEGATED, FOR_RENT,
                         PORTFOLIO, SALES_DESK, FRACTION, SUBJECT_CHARS, stated_per_metre, rough_eur, boundary_hit, clean_desc,
                         sentence_bounds, not_a_home_subject)

PORTALS = {
    "pl": {
        "cc": "pl", "portal": "otodom.pl", "base": "https://www.otodom.pl",
        "results": "/pl/wyniki/sprzedaz/{kind}/cala-polska",
        "ad": "/pl/oferta/", "lang": "pl,en;q=0.8", "currency": "PLN",
        "kinds": ["mieszkanie", "dom"],
        # The two provinces with an open Baltic coast. Warminsko-mazurskie
        # touches the Vistula Lagoon but is a lake district, and its "first
        # line" adverts are lakeside, which is not what this index publishes.
        "region_level": ("voivodeship", "province"),
        "regions": {"zachodniopomorskie", "pomorskie"},
        # What a Polish seller writes when the building is on the front row.
        "phrases": [
            "pierwsza linia brzegowa",
            "w pierwszej linii",
            "pierwsza linia morza",
            "przy samej plaży",
            "bezpośrednio przy plaży",
            "bezpośrednio nad morzem",
            "nad samym morzem",
            "wejście na plażę",
            "wyjście na plażę",
            "z widokiem na morze pierwsza linia",
            "pierwsza linia zabudowy",
            "tuż przy plaży",
            "nad samą plażą",
            "linia brzegowa",
            "bezpośrednim dostępem do plaży",
            "apartament na wydmie",
        ],
    },
    "pt": {
        "cc": "pt", "portal": "imovirtual.com", "base": "https://www.imovirtual.com",
        "results": "/pt/resultados/comprar/{kind}/todo-o-pais",
        "ad": "/pt/anuncio/", "lang": "pt,en;q=0.8", "currency": "EUR",
        "kinds": ["apartamento", "moradia"],
        # Imovirtual labels the level above the council "district". Every
        # district with an Atlantic coast is here, and so are the two island
        # regions, which the portal also labels district.
        "region_level": ("district", "region", "province"),
        "regions": {"viana do castelo", "braga", "porto", "aveiro", "coimbra",
                    "leiria", "lisboa", "setubal", "beja", "faro",
                    "ilha da madeira", "madeira", "acores", "ilha de sao miguel",
                    "ilha terceira", "ilha do faial", "ilha do pico"},
        "phrases": [
            "primeira linha de mar",
            "primeira linha de praia",
            "em primeira linha",
            "frente ao mar",
            "em frente a praia",
            "pe na areia",
            "acesso direto a praia",
            "sobre a praia",
            "primeira linha",
            "beira mar",
            "primeira linha de costa",
            "mesmo em frente ao mar",
            "frente total ao mar",
            "com acesso direto à praia",
            "a dois passos da areia",
            "primeira linha de praia com piscina",
        ],
    },
    "ro": {
        "cc": "ro", "portal": "storia.ro", "base": "https://www.storia.ro",
        "results": "/ro/rezultate/vanzare/{kind}/toata-romania",
        "ad": "/ro/oferta/", "lang": "ro,en;q=0.8", "currency": "EUR",
        "kinds": ["apartament", "casa"],
        # The two counties with a Black Sea coast. Storia labels them "county".
        "region_level": ("county", "region"),
        "regions": {"constanta", "tulcea"},
        "phrases": [
            "prima linie la mare",
            "prima linie mare",
            "direct pe plaja",
            "direct pe plajă",
            "acces direct la plaja",
            "acces direct la plajă",
            "chiar pe plaja",
            "pe plaja",
            "vedere panoramica la mare prima linie",
            "primul rand la mare",
            "pe malul marii",
            "la malul mării",
            "prima linie la plaja",
            "acces direct pe plaja",
            "vedere frontala la mare prima linie",
            "apartament pe nisip",
        ],
    },
}


def next_data(html):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html or "", re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except ValueError:
        return None


def search(P, phrase, kind, page):
    q = urllib.parse.quote(phrase)
    url = P["base"] + P["results"].format(kind=kind) + f"?description={q}&page={page}"
    j = next_data(get(url, P["lang"]))
    if not j:
        return []
    data = (j.get("props", {}).get("pageProps", {}) or {}).get("data") or {}
    return ((data.get("searchAds") or {}).get("items")) or []


def place(item):
    locs = (((item.get("location") or {}).get("reverseGeocoding") or {}).get("locations")) or []
    out = {}
    for l in locs:
        out[l.get("locationLevel")] = l.get("name")
    return out


def region_of(P, p):
    """The province or county, lowercased and stripped of its accents, so one
    set of names works whether the portal writes Constanta or Constanța."""
    import unicodedata
    for key in P["region_level"]:
        v = p.get(key)
        if v:
            return "".join(c for c in unicodedata.normalize("NFD", v.lower())
                           if unicodedata.category(c) != "Mn")
    return ""


# Imovirtual answers roomsNumber with a word rather than a number, and a
# Portuguese T2 is counted the way the rest of this index counts rooms, so the
# word is turned back into the figure the advert means.
WORD_ROOMS = {"ONE": 1, "TWO": 2, "THREE": 3, "FOUR": 4, "FIVE": 5,
              "SIX": 6, "SEVEN": 7, "EIGHT": 8, "NINE": 9, "TEN": 10,
              "MORE": None}


def rooms_of(v):
    if isinstance(v, int):
        return v
    if isinstance(v, str):
        if v.isdigit():
            return int(v)
        return WORD_ROOMS.get(v.strip().upper())
    return None


def card(P, item, phrase):
    p = place(item)
    price = (item.get("totalPrice") or {}).get("value")
    ppm = (item.get("pricePerSquareMeter") or {}).get("value")
    # Each portal in this group labels the place differently: Otodom answers
    # town, Storia town or city, Imovirtual council and parish. The council is
    # preferred over the parish because a Portuguese parish is often a union of
    # three villages and reads as a list rather than as a place.
    town = (p.get("town") or p.get("city_or_village") or p.get("city")
            or p.get("council") or p.get("parish") or p.get("county") or "")
    c = COUNTRIES[P["cc"]]
    img = (item.get("images") or [{}])[0].get("url") if item.get("images") else None
    return {
        "portal": P["portal"], "country": c["name"], "flag": c["flag"],
        "id": str(item.get("id")), "title": item.get("title") or "",
        "url": P["base"] + P["ad"] + str(item.get("slug")),
        "price": int(price) if price else None,
        "currency": (item.get("totalPrice") or {}).get("currency") or P["currency"],
        "area": item.get("areaInSquareMeters"),
        "ppm": ppm,
        "rooms": rooms_of(item.get("roomsNumber")),
        "loc": ", ".join(x for x in [town, p.get("province") or p.get("voivodeship")
                                     or p.get("county") or p.get("district")] if x),
        "town": town, "region": region_of(P, p),
        "img": img,
        "private": bool(item.get("isPrivateOwner")),
        "agency": ((item.get("agency") or {}).get("name") or ""),
        # The portal's own answer to "which building is this". Two flats in one
        # tower are one listing's worth of news, and this is how they are told
        # apart without guessing a complex name out of a title.
        "development": item.get("developmentTitle") or "",
        "found_by": phrase,
    }


def collect(P, pages):
    seen, out = set(), []
    for phrase in P["phrases"]:
        for kind in P["kinds"]:
            for page in range(1, pages + 1):
                items = search(P, phrase, kind, page)
                time.sleep(1.2 + random.random())
                if not items:
                    break
                fresh = 0
                for it in items:
                    c = card(P, it, phrase)
                    if not c["id"] or c["id"] in seen:
                        continue
                    seen.add(c["id"])
                    if c["region"] not in P["regions"]:
                        continue
                    out.append(c)
                    fresh += 1
                sys.stderr.write(f"{phrase} / {kind} p{page}: {fresh} on the coast ({len(out)})\n")
                if len(items) < 20:
                    break
    return out


def ad_description(j):
    """The seller's own text, out of the advert page's JSON."""
    ad = ((j.get("props") or {}).get("pageProps") or {}).get("ad") or {}
    txt = ad.get("description") or ""
    txt = re.sub(r"<br\s*/?>", " ", txt)
    txt = re.sub(r"<[^>]+>", " ", txt)
    # The portal stores the description with its HTML entities intact, and a
    # quote that reads "localiza&ccedil;&atilde;o" on a published page is worse
    # than no quote at all.
    txt = html.unescape(txt)
    txt = re.sub(r"&nbsp;?", " ", txt)
    return clean_desc(re.sub(r"\s+", " ", txt).strip()), ad


def verify(P, cand, saved=None):
    """Read the advert and apply every gate.

    With `saved` the advert is not fetched: the description that was already
    read is used instead. That is what the rescreen command is for. A gate is
    fixed every time a finalist is read by hand, and re-reading a thousand
    advert pages to find out what the fix changed is both slow and rude to the
    portal, when the words that decide it are already on disk."""
    c = COUNTRIES[P["cc"]]
    if saved is not None:
        desc, ad = saved, {"characteristics": [
            {"key": k, "value": v} for k, v in (cand.get("params") or {}).items()]}
    else:
        j = next_data(get(cand["url"], P["lang"]))
        if not j:
            return None, "page would not load"
        desc, ad = ad_description(j)
    verify.last_desc = desc
    if len(desc) < 60:
        return None, "no usable description"

    title = cand["title"] or ""
    whole = f"{title}. {desc}"
    nh = not_a_home_subject(title, c)
    if nh:
        return None, f"not somewhere to live: {nh.group(0)[:40]}"
    # A portal's for-sale results carry the occasional rental, and a month's
    # rent read as a price puts a 900 euro flat at the top of the index.
    fr = FOR_RENT.search(title)
    if fr:
        return None, f"this one is to rent, not to buy: {fr.group(0)[:30]}"
    # Read in the title and in the opening of the description, which is where
    # an advert says how many homes it is selling.
    pf = PORTFOLIO.search(f"{title}. {desc[:300]}")
    if pf:
        return None, f"more than one home in one advert: {pf.group(0)[:30]}"
    sd = SALES_DESK.search(whole)
    if sd:
        return None, f"a sales desk, not one home: {sd.group(0)[:40]}"
    fx = FRACTION.search(whole)
    if fx:
        return None, f"the price buys a share, not the home: {fx.group(0)[:30]}"
    # The advert's own arithmetic against the portal's price field, both in
    # roughly the same currency so that lei and euro are not read as the same
    # number.
    said = stated_per_metre(whole)
    if said and cand.get("price") and cand.get("area"):
        per, cur = said
        theirs = rough_eur(per * float(cand["area"]), cur or P["currency"])
        field = rough_eur(float(cand["price"]), cand.get("currency") or P["currency"])
        if theirs and field and (theirs / field > 1.6 or field / theirs > 1.6):
            return None, (f"the advert says {per:,.0f} {cur or P['currency']} a square "
                          f"metre, which on {cand['area']} m2 is about {theirs:,.0f} euro, "
                          f"and the portal's price field is about {field:,.0f}")
    # A price has to be a price. Anything under this per square metre is a
    # deposit, a monthly figure, a typo or a plot of farmland with a number
    # attached, and none of those belong next to a home.
    if cand.get("price") and cand.get("area"):
        per = float(cand["price"]) / float(cand["area"])
        if per < 250:
            return None, f"{per:.0f} a square metre is not a sale price"
        if float(cand["area"]) > 1500:
            return None, f'{cand["area"]} square metres is not one home'
    if not c["dwelling"].search(title) and c["subject_plot"].search(title):
        return None, "the thing for sale is land, not a home"
    pr = c["project"].search(whole)
    if pr:
        return None, f"a shell or a renovation: {pr.group(0)[:40]}"
    d = c["disqual"].search(whole)
    if d:
        return None, f"disqualifying wording: {d.group(0)[:60]}"
    n = NEGATED.search(whole)
    if n:
        return None, f"the claim is denied, not made: {n.group(0)[:60]}"
    b = boundary_hit(whole, c["boundary"])
    if not b:
        if c["boundary"].search(whole):
            return None, "the only thing at the water is an amenity, not the home"
        return None, "nothing in the description places it at the water"
    around = whole[max(0, b.start() - 90):b.end() + 90]
    if INLAND_WATER.search(around) and not SEA.search(around):
        return None, f"the front row is on fresh water: {INLAND_WATER.search(around).group(0)[:30]}"

    # The portal's own answer to the question the index asks last: can it be
    # lived in now. "Nowa inwestycja, oddanie w tym roku" is a building with a
    # handover date, and the description never has to say so. construction_status
    # is Otodom's own field and settles it without reading any adjectives.
    ch0 = {x.get("key"): (x.get("value") or x.get("localizedValue"))
           for x in (ad.get("characteristics") or []) if isinstance(x, dict) and x.get("key")}
    status = (ch0.get("construction_status") or "").lower()
    if status and status != "ready_to_use":
        return None, f"the portal's own construction status is {status}"

    out = dict(cand)
    out["evid"] = sentence_bounds(whole, b.start(), b.end())[:400]
    out["desc"] = desc[:4000]
    out["desc_len"] = len(desc)
    # Otodom publishes the pin, so nothing here is geocoded from a town name.
    co = (ad.get("location") or {}).get("coordinates") or {}
    if co.get("latitude") is not None or saved is None:
        out["lat"], out["lon"] = co.get("latitude"), co.get("longitude")
    # The advert page carries the same place tree as the search card, and it is
    # read again here because a card can arrive without one: the labels differ
    # by portal and a label this harvester did not know yet left the town blank
    # on every row of a whole country.
    if not out.get("town"):
        pp = place(ad)
        t = (pp.get("town") or pp.get("city_or_village") or pp.get("city")
             or pp.get("council") or pp.get("parish") or pp.get("county") or "")
        up = pp.get("province") or pp.get("voivodeship") or pp.get("county") or pp.get("district")
        if t:
            out["town"] = t
            out["loc"] = ", ".join(x for x in [t, up] if x)
            out["region"] = out.get("region") or region_of(P, pp)
    # The gallery, minus the floor plans: a drawing of the rooms is not a
    # photograph of the home, and the first image becomes the listing's.
    photos = [i["url"] for i in (ad.get("images") or [])
              if i.get("url") and str(i.get("isFloorPlan")) != "True"][:12]
    out["photos"] = photos or (cand.get("photos") if saved is not None else photos)
    ch = ad.get("characteristics") or []
    out["params"] = {x.get("key"): (x.get("localizedValue") or x.get("value"))
                     for x in ch if isinstance(x, dict) and x.get("key")}
    owner = (ad.get("owner") or {}).get("name") or ""
    out["seller"] = owner if (owner and not cand.get("private")) else "Private seller"
    return out, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["collect", "verify", "rescreen"])
    ap.add_argument("--portal", required=True, choices=sorted(PORTALS))
    ap.add_argument("--pages", type=int, default=4)
    ap.add_argument("--all", action="store_true",
                    help="write every candidate, passed or not, with the description "
                         "that was read and the reason")
    a = ap.parse_args()
    P = PORTALS[a.portal]

    if a.cmd == "collect":
        rows = collect(P, a.pages)
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        sys.stderr.write(f"collected {len(rows)} coastal cards on {P['portal']}\n")
        return

    if a.cmd == "rescreen":
        ok, held, reasons = 0, 0, {}
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            res, why = verify(P, row, saved=row.get("desc") or "")
            if not res:
                held += 1
                reasons[why.split(":")[0]] = reasons.get(why.split(":")[0], 0) + 1
                if a.all:
                    print(json.dumps({**row, "_pass": False, "_why": why},
                                     ensure_ascii=False), flush=True)
                continue
            ok += 1
            print(json.dumps({**res, "_pass": True} if a.all else res,
                             ensure_ascii=False), flush=True)
        sys.stderr.write(f"{P['portal']}: {ok} still pass, {held} no longer do\n")
        for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
            sys.stderr.write(f"  {v:5d}  {k}\n")
        return

    ok, held, reasons = 0, 0, {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        verify.last_desc = ""
        res, why = verify(P, row)
        time.sleep(1.0 + random.random())
        if not res:
            held += 1
            reasons[why.split(":")[0]] = reasons.get(why.split(":")[0], 0) + 1
            if a.all:
                print(json.dumps({**row, "_pass": False, "_why": why,
                                  "desc": (verify.last_desc or "")[:4000]},
                                 ensure_ascii=False), flush=True)
            continue
        ok += 1
        print(json.dumps({**res, "_pass": True} if a.all else res, ensure_ascii=False), flush=True)
    sys.stderr.write(f"{P['portal']}: {ok} verified, {held} held back\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:5d}  {k}\n")


if __name__ == "__main__":
    main()
