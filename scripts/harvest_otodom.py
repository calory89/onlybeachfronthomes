#!/usr/bin/env python3
"""Otodom, the Polish property portal, searched by what the seller wrote.

OLX Poland turned out to carry almost no first-line stock: 1,218 adverts off
29 coastal towns produced two that place the property at the water. The stock
is on Otodom, which is the same group's property portal, and Otodom does
something no other portal here does: it filters on the words in the
description. So this does not crawl towns at all. It asks for the phrases that
make a beachfront claim, in Polish, and reads what comes back.

Everything the index needs is in the page's own __NEXT_DATA__ JSON, including
the coordinates, so nothing is geocoded and no town name has to be matched.

The gates are the ones in scripts/harvest_olx.py, Polish vocabulary and all,
because a claim is a claim whichever portal it was typed into.

Usage:
  harvest_otodom.py collect > pool/otodom.jsonl
  harvest_otodom.py verify --all < pool/otodom.jsonl > pool/otodom-read.jsonl
"""
import argparse, json, random, re, sys, time, urllib.parse

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from harvest_olx import (COUNTRIES, get, INLAND_WATER, SEA, NEGATED,
                         SUBJECT_CHARS, clean_desc, sentence_bounds)

BASE = "https://www.otodom.pl"
LANG = "pl,en;q=0.8"

# What a Polish seller writes when the building is on the front row. Each is
# sent to Otodom's own description filter, so the portal does the reading.
PHRASES = [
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
]

KINDS = ["mieszkanie", "dom"]

# The two provinces with an open Baltic coast. Warmińsko-mazurskie touches the
# Vistula Lagoon but is a lake district, and its "first line" adverts are
# lakeside, which is not what this index publishes.
COAST = {"zachodniopomorskie", "pomorskie"}


def next_data(html):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html or "", re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except ValueError:
        return None


def search(phrase, kind, page):
    q = urllib.parse.quote(phrase)
    url = f"{BASE}/pl/wyniki/sprzedaz/{kind}/cala-polska?description={q}&page={page}"
    j = next_data(get(url, LANG))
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


def card(item, phrase):
    p = place(item)
    price = (item.get("totalPrice") or {}).get("value")
    ppm = (item.get("pricePerSquareMeter") or {}).get("value")
    town = p.get("city_or_village") or p.get("city") or p.get("county") or ""
    img = (item.get("images") or [{}])[0].get("large") if item.get("images") else None
    return {
        "portal": "otodom.pl", "country": "Poland", "flag": "\U0001F1F5\U0001F1F1",
        "id": str(item.get("id")), "title": item.get("title") or "",
        "url": f"{BASE}/pl/oferta/{item.get('slug')}",
        "price": int(price) if price else None,
        "currency": (item.get("totalPrice") or {}).get("currency") or "PLN",
        "area": item.get("areaInSquareMeters"),
        "ppm": ppm,
        "rooms": item.get("roomsNumber"),
        "loc": ", ".join(x for x in [town, p.get("province") or p.get("voivodeship")] if x),
        "town": town, "province": p.get("voivodeship") or p.get("province") or "",
        "img": img,
        "private": bool(item.get("isPrivateOwner")),
        "agency": ((item.get("agency") or {}).get("name") or ""),
        "found_by": phrase,
    }


def collect(pages):
    seen, out = set(), []
    for phrase in PHRASES:
        for kind in KINDS:
            for page in range(1, pages + 1):
                items = search(phrase, kind, page)
                time.sleep(1.2 + random.random())
                if not items:
                    break
                fresh = 0
                for it in items:
                    c = card(it, phrase)
                    if not c["id"] or c["id"] in seen:
                        continue
                    seen.add(c["id"])
                    if c["province"] not in COAST:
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
    txt = re.sub(r"&nbsp;?", " ", txt)
    return clean_desc(re.sub(r"\s+", " ", txt).strip()), ad


def verify(cand):
    c = COUNTRIES["pl"]
    j = next_data(get(cand["url"], LANG))
    if not j:
        return None, "page would not load"
    desc, ad = ad_description(j)
    verify.last_desc = desc
    if len(desc) < 60:
        return None, "no usable description"

    title = cand["title"] or ""
    whole = f"{title}. {desc}"
    nh = c["not_a_home"].search(title[:SUBJECT_CHARS])
    if nh:
        return None, f"not somewhere to live: {nh.group(0)[:40]}"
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
    b = c["boundary"].search(whole)
    if not b:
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
    out["lat"], out["lon"] = co.get("latitude"), co.get("longitude")
    # The gallery, minus the floor plans: a drawing of the rooms is not a
    # photograph of the home, and the first image becomes the listing's.
    out["photos"] = [i["url"] for i in (ad.get("images") or [])
                     if i.get("url") and str(i.get("isFloorPlan")) != "True"][:12]
    ch = ad.get("characteristics") or []
    out["params"] = {x.get("key"): (x.get("localizedValue") or x.get("value"))
                     for x in ch if isinstance(x, dict) and x.get("key")}
    owner = (ad.get("owner") or {}).get("name") or ""
    out["seller"] = owner if (owner and not cand.get("private")) else "Private seller"
    return out, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["collect", "verify"])
    ap.add_argument("--pages", type=int, default=4)
    ap.add_argument("--all", action="store_true",
                    help="write every candidate, passed or not, with the description "
                         "that was read and the reason")
    a = ap.parse_args()

    if a.cmd == "collect":
        rows = collect(a.pages)
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        sys.stderr.write(f"collected {len(rows)} coastal cards on Otodom\n")
        return

    ok, held, reasons = 0, 0, {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        verify.last_desc = ""
        res, why = verify(row)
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
    sys.stderr.write(f"Otodom: {ok} verified, {held} held back\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:5d}  {k}\n")


if __name__ == "__main__":
    main()
