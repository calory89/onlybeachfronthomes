#!/usr/bin/env python3
"""Second pass over the OLX Bulgaria candidates that survived the three gates.

OLX Bulgaria publishes no coordinates, so the pin has to be geocoded from the
town the ad itself names. It does publish the gallery, the declared parameters
(rooms, floor, build year, construction type) and the seller, which is what a
listing page needs.
"""
import json, re, sys, time, random, html as htmlmod, urllib.parse, urllib.request
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from harvest_bg import get, text_of

TOWN = re.compile(r"^(?:гр\.|с\.|к\.к\.)\s*([^\-,]+)")
# a small transliteration, enough to ask a geocoder in Latin script
CYR = {"а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ж":"zh",
 "з":"z","и":"i","й":"y","к":"k","л":"l","м":"m","н":"n",
 "о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f",
 "х":"h","ц":"ts","ч":"ch","ш":"sh","щ":"sht","ъ":"a","ь":"",
 "ю":"yu","я":"ya"}


def translit(s):
    out = []
    for c in s:
        low = c.lower()
        t = CYR.get(low, c)
        out.append(t.upper() if c.isupper() and t else t)
    return "".join(out)


def geocode(town, cache):
    key = town.strip()
    if key in cache:
        return cache[key]
    q = urllib.parse.quote(f"{translit(key)}, Bulgaria")
    url = f"https://nominatim.openstreetmap.org/search?q={q}&format=json&limit=1"
    # Nominatim asks for a descriptive agent and one request a second, so it
    # gets both rather than the browser agent the portals get.
    req = urllib.request.Request(url, headers={
        "User-Agent": "onlybeachfronthomes.com listing geocoder (contact via the site)"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read().decode("utf8", "replace")
    except Exception:
        body = "[]"
    time.sleep(1.2)
    try:
        js = json.loads(body)
        hit = (float(js[0]["lat"]), float(js[0]["lon"])) if js else (None, None)
    except Exception:
        hit = (None, None)
    # A failure is not an answer: caching it would condemn every later ad in
    # the same town on the strength of one rate-limited request.
    if hit[0] is not None:
        cache[key] = hit
    return hit


def enrich(row, cache):
    h = get(row["url"])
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

    m = TOWN.match(row.get("loc") or "")
    town = m.group(1).strip() if m else ""
    out["town"] = town
    out["town_latin"] = translit(town)
    lat, lon = geocode(town, cache) if town else (None, None)
    out["lat"], out["lon"] = lat, lon
    if lat is None:
        return None, "could not place the town on a map"

    # An agency gets credited by name. A private seller does not: the index has
    # no business republishing a named individual, so it says so instead.
    trader = re.search(r'data-testid="trader-title"[^>]*>(.{0,400})', h, re.S)
    name = ""
    if trader:
        parts = [p.strip() for p in text_of(trader.group(1)).split("\u241f") if p.strip()]
        name = next((p for p in parts if 2 < len(p) < 60), "")
    generic = ("\u041f\u043e\u0442\u0440\u0435\u0431\u0438\u0442\u0435\u043b",
               "\u0427\u0430\u0441\u0442\u043d\u043e \u043b\u0438\u0446\u0435",
               "\u0411\u0438\u0437\u043d\u0435\u0441")
    out["seller"] = "Private seller" if (not name or name in generic) else name

    # the portal's own answer to the question we screen on: can it be lived in
    cond = params.get("\u0421\u044a\u0441\u0442\u043e\u044f\u043d\u0438\u0435 \u043d\u0430 \u0441\u0433\u0440\u0430\u0434\u0430\u0442\u0430", "")
    out["condition"] = cond
    low = cond.lower()
    if "\u0441\u0442\u0440\u043e\u0435\u0436" in low or "\u0430\u043a\u0442 14" in low:
        return None, f"building condition is {cond}, not finished"
    return out, None


def main():
    cache, ok, held = {}, 0, 0
    reasons = {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        res, why = enrich(json.loads(line), cache)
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
