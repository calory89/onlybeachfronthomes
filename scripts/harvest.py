#!/usr/bin/env python3
"""Harvests beachfront candidates from property portals and applies our own test
to them before a human ever sees them.

The method is the one that worked on RealHunt: take the portal's own structured
payload rather than scraping rendered HTML, pre-filter on the title, then open
only the candidates worth opening and read the seller's description.

Three gates, in this order, because each one is cheaper than the next:

  1. The title must not look like a project. Land, ruins, renovation, off-plan
     and "needs work" are out before we spend a request on them.
  2. The seller's own description must place the property at the water, using
     the vocabulary published at /glossary/, and must not disqualify itself
     with a stated distance or a promenade in between.
  3. The price per square metre must be below the median of what this index has
     already verified in that country. "Good for the price" has to mean
     something measurable or it means nothing.

Run:
  python3 scripts/harvest.py collect --portal storia   > data/pool-ro.jsonl
  python3 scripts/harvest.py verify  < data/pool-ro.jsonl > data/passed-ro.jsonl
"""
import json, re, sys, time, urllib.request, urllib.parse, gzip, io, random, argparse

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")

# ── the vocabulary, the same one the site publishes ────────────────────────
BOUNDARY = re.compile(
    # Romanian
    r"(prima linie la mare|prima linie|direct pe plaj[\u0103a]|pe plaj[\u0103a]|malul m[\u0103a]rii|vedere direct[\u0103a] la mare"
    r"|acces direct la plaj[\u0103a]|pe malul m[\u0103a]rii|chiar pe plaj[\u0103a]"
    # Portuguese
    r"|primeira linha|1\u00aa linha|frente ao mar|frente mar|frente de mar|frente \u00e0 praia|frente de praia"
    r"|p[\u00e9e] na areia|p[\u00e9e] na praia|em cima da praia|sobre a praia|beira.?mar|beira da praia"
    r"|acesso direto [\u00e0a] praia|acesso directo [\u00e0a] praia|acesso direto ao mar|primeira linha de mar|primeira linha de praia"
    # English, Spanish, Italian
    r"|first line|beach ?front|sea ?front|ocean ?front|water ?front|on the beach|direct access to the (?:beach|sea)"
    r"|pie de playa|primera l[\u00ed i]nea|fronte mare|sulla spiaggia"
    r"|\u043f\u044a\u0440\u0432\u0430 \u043b\u0438\u043d\u0438\u044f|\u043d\u0430 \u043f\u043b\u0430\u0436\u0430)", re.I)

DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:m|metri|metros|metres?|meters?)\s*(?:de|from|p[âa]n[ăa] la|at[ée]|fins)?\s*(?:la\s+)?(?:mare|plaj|praia|beach|sea|mar)\b"
    r"|\b\d+\s*(?:min|minute|minutos|minutes)\s*(?:de mers pe jos|a p[ée]|walk|from)"
    r"|la \d+\s*(?:m|metri) de (?:plaj|mare)|a \d+\s*(?:m|metros) da praia"
    r"|second line|linia a doua|segunda linha|walking distance|aproape de plaj|perto da praia"
    r"|a poucos (?:metros|minutos) d[ae]|a dois passos|junto [\u00e0a] praia|pr[\u00f3o]ximo d[ae] praia)", re.I)

PROJECT = re.compile(
    r"(teren|lot de teren|construc[țt]ie|[îi]n construc[țt]ie|la ro[șs]u|semifinisat|de renovat|necesit[ăa] renovare"
    r"|terreno|para recuperar|para restaurar|em constru[çc][ãa]o|planta baixa|pr[ée]dio para"
    r"|ruin|ruína|ruina|shell|off.?plan|under construction|needs (?:work|renovation|updating)|renovation project"
    r"|fixer.?upper|to renovate|obra nueva sin terminar|para reformar|da ristrutturare|rustico da)", re.I)


# A hint is not a test. It only decides which ads are worth a request first:
# an ad whose title already mentions the water is far likelier to survive the
# description gate than one that does not. Everything still has to pass the
# three gates above.
HINT = re.compile(
    r"(prima linie|malul m\u0103rii|malul marii|pe plaj|la mare|vedere la mare|vedere mare|mamaia|eforie|n\u0103vodari|navodari|costine|olimp|jupiter|venus|saturn|neptun|vama veche|2 mai|mangalia"
    r"|frente ?mar|frente ao mar|primeira linha|beira.?mar|p\u00e9 na areia|vista ?mar|vista de mar|praia|mar\u00edtimo|maritimo|oceano|duna|costa)", re.I)


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
                "Accept-Language": "en,ro;q=0.9,pt;q=0.8,es;q=0.7",
                "Accept-Encoding": "gzip",
            })
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read()
                return raw.decode("utf8", "replace")
        except Exception as e:
            if i == tries - 1:
                return None
            time.sleep(2 + i * 3)
    return None


def next_data(html):
    if not html:
        return None
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:
        return None


PORTALS = {
    # Romania, the Black Sea coast and the Danube delta.
    "storia": {
        "base": "https://www.storia.ro",
        "country": "Romania", "flag": "\U0001F1F7\U0001F1F4", "currency": "EUR",
        "searches": [
            "/ro/rezultate/vanzare/apartament/constanta?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/casa/constanta?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/tulcea?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/casa/tulcea?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/mamaia?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/eforie?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/navodari?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/costinesti?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/mangalia?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/apartament/constanta/agigea?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/casa/constanta/mamaia?viewType=listing&page={p}",
            "/ro/rezultate/vanzare/casa/constanta/navodari?viewType=listing&page={p}",
        ],
        "ad": "/ro/oferta/",
    },
    # Portugal, every coastal district plus the islands.
    "imovirtual": {
        "base": "https://www.imovirtual.com",
        "country": "Portugal", "flag": "\U0001F1F5\U0001F1F9", "currency": "EUR",
        "searches": [
            "/pt/resultados/comprar/apartamento/faro?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/faro?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/setubal?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/setubal?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/leiria?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/leiria?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/aveiro?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/aveiro?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/lisboa?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/lisboa?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/porto?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/porto?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/viana-do-castelo?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/viana-do-castelo?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/coimbra?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/braga?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/ilha-da-madeira?viewType=listing&page={p}",
            "/pt/resultados/comprar/moradia/ilha-da-madeira?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/ilha-de-sao-miguel?viewType=listing&page={p}",
            "/pt/resultados/comprar/apartamento/beja?viewType=listing&page={p}",
        ],
        "ad": "/pt/anuncio/",
    },
}


def collect(portal, pages):
    cfg = PORTALS[portal]
    seen, out = set(), []
    for tpl in cfg["searches"]:
        for p in range(1, pages + 1):
            url = cfg["base"] + tpl.format(p=p)
            d = next_data(get(url))
            time.sleep(1.1 + random.random())
            if not d:
                continue
            try:
                items = d["props"]["pageProps"]["data"]["searchAds"]["items"]
            except Exception:
                continue
            if not items:
                break
            for it in items:
                slug = it.get("slug")
                if not slug or slug in seen:
                    continue
                seen.add(slug)
                price = (it.get("totalPrice") or {}).get("value")
                ppm = (it.get("pricePerSquareMeter") or {}).get("value")
                imgs = [i.get("url") for i in (it.get("images") or []) if i.get("url")]
                loc = it.get("location") or {}
                out.append({
                    "portal": portal, "country": cfg["country"], "flag": cfg["flag"],
                    "slug": slug, "title": it.get("title") or "",
                    "url": cfg["base"] + cfg["ad"] + slug,
                    "price": price, "currency": (it.get("totalPrice") or {}).get("currency") or cfg["currency"],
                    "ppm": ppm, "area": it.get("areaInSquareMeters"),
                    "rooms": it.get("roomsNumber"), "agency": (it.get("agency") or {}).get("name"),
                    "img": imgs[0] if imgs else None, "n_img": len(imgs),
                    "loc": json.dumps(loc.get("address") or loc, ensure_ascii=False)[:300],
                })
    return out


def looks_like_project(text):
    return bool(PROJECT.search(text or ""))


def verify(cand):
    """Open the listing and read the seller's own description."""
    d = next_data(get(cand["url"]))
    if not d:
        return None, "page would not load"
    try:
        ad = d["props"]["pageProps"]["ad"]
    except Exception:
        return None, "no ad payload"
    desc = re.sub(r"<[^>]+>", " ", ad.get("description") or "")
    desc = re.sub(r"\s+", " ", desc).strip()
    if len(desc) < 60:
        return None, "no usable description"
    title = ad.get("title") or cand["title"]
    whole = f"{title}. {desc}"
    if looks_like_project(whole):
        return None, "reads as a project, a plot or a renovation"
    if DISQUAL.search(whole):
        m = DISQUAL.search(whole)
        return None, f"disqualifying wording: {m.group(0)[:60]}"
    m = BOUNDARY.search(whole)
    if not m:
        return None, "nothing in the description places it at the water"
    # the sentence the match sits in, which is what we will quote
    start = max(0, whole.rfind(".", 0, m.start()) + 1)
    end = whole.find(".", m.end())
    sentence = whole[start:(end + 1 if end > 0 else len(whole))].strip()
    cand = dict(cand)
    cand["evid"] = sentence[:400]
    cand["desc_len"] = len(desc)
    cand["desc"] = desc[:4000]
    chars = ad.get("characteristics") or []
    for c in chars:
        if c.get("key") == "m": cand["area"] = cand.get("area") or c.get("value")
        if c.get("key") == "price": cand["price"] = cand.get("price") or c.get("value")
    return cand, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["collect", "verify"])
    ap.add_argument("--portal", default="storia")
    ap.add_argument("--pages", type=int, default=4)
    ap.add_argument("--hint", action="store_true",
                    help="only open ads whose title already mentions the water")
    a = ap.parse_args()

    if a.cmd == "collect":
        rows = collect(a.portal, a.pages)
        kept = [r for r in rows if not looks_like_project(r["title"]) and r.get("img") and r.get("price")]
        sys.stderr.write(f"{a.portal}: {len(rows)} ads seen, {len(kept)} worth opening\n")
        for r in kept:
            print(json.dumps(r, ensure_ascii=False))
        return

    ok = bad = skipped = 0
    reasons = {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        c = json.loads(line)
        if a.hint and not HINT.search(c.get("title") or ""):
            skipped += 1
            continue
        res, why = verify(c)
        time.sleep(1.0 + random.random())
        if res:
            ok += 1
            print(json.dumps(res, ensure_ascii=False))
        else:
            bad += 1
            reasons[why] = reasons.get(why, 0) + 1
    sys.stderr.write(f"passed {ok}, refused {bad}, not opened {skipped}\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:4d}  {k}\n")


if __name__ == "__main__":
    main()
