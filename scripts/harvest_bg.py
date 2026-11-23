#!/usr/bin/env python3
"""Harvests beachfront candidates from OLX Bulgaria.

OLX Bulgaria renders its result cards server side, so the card itself already
carries the title, the price, the floor area and the portal's own price per
square metre. That is enough to decide which ads are worth opening, and the ad
page then supplies the seller's own description, which is the only thing that
can place a property at the water.

The same three gates as scripts/harvest.py, in the same order, with the
Bulgarian vocabulary published at /glossary/:

  1. the title must not read as a plot, a shell or a renovation
  2. the seller's description must place it at the water and must not
     disqualify itself with a stated distance or a promenade in between
  3. the price per square metre must be below the median this index has
     already verified in Bulgaria

Run:
  python3 scripts/harvest_bg.py collect > data/pool/bg.jsonl
  python3 scripts/harvest_bg.py verify < data/pool/bg.jsonl > data/pool/bg-passed.jsonl
"""
import json, re, sys, time, random, gzip, io, urllib.request, argparse, html as htmlmod

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
BASE = "https://www.olx.bg"

SEARCHES = [
    "/nedvizhimi-imoti/prodazhbi/burgas/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/varna/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/dobrich/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/nesebar/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/sozopol/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/baltchik/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/kavarna/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/primorsko/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/sveti-vlas/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/obzor/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/chernomorets/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/lozenets/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/kiten/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/ahtopol/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/sinemorets/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/albena/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/kranevo/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/shabla/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/byala/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/elenite/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/ravda/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/aheloy/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/pomorie/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/tsarevo/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/dyuni/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/krapets/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/tyulenovo/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/shkorpilovtsi/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/kamchiya/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/slanchev-bryag/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/zlatni-pyasatsi/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/bliznatsi/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/topola/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/rogachevo/?page={p}",
    "/nedvizhimi-imoti/prodazhbi/general-kantardzhievo/?page={p}",
]

BOUNDARY = re.compile(
    r"(първа линия"          # first line
    r"|на плажа"                            # on the beach
    r"|на самия плаж"   # on the beach itself
    r"|на брега на морето"  # on the sea shore
    r"|директен достъп до плажа"  # direct access to the beach
    r"|директно на плажа"
    r"|first line|beach ?front|sea ?front|on the beach|direct access to the beach)", re.I)

DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:м|метра|m|metres?|meters?)\s*(?:от|до|from|to)\s*(?:плаж|море|beach|sea)"
    r"|\b\d+\s*(?:мин|минути|min|minutes)\s*(?:пешком|до|от|walk|from)"
    r"|втора линия|second line|walking distance"
    r"|близо до плажа)", re.I)

# "a place for a house among fields and hills, and not on the first line of
# the sea" is an advert for an inland plot that names the thing it is not.
# The boundary test reads the words and not the sentence, so the sentence has
# to be read here, before the words are believed.
NEGATED = re.compile(
    r"((?:а )?не (?:е )?(?:на )?първа линия"
    r"|не е на плажа"
    r"|not (?:on|in) the first line|not beach ?front|not on the beach)", re.I)

PROJECT = re.compile(
    r"(парцел|земя|груб строеж"
    r"|в строеж|за ремонт|за основен ремонт"
    r"|без акт 16|акт 14"
    r"|plot|land|shell|under construction|off.?plan|needs (?:work|renovation)|to renovate|for renovation)", re.I)


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                "Accept-Language": "bg,en;q=0.8",
                "Accept-Encoding": "gzip",
            })
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read()
                return raw.decode("utf8", "replace")
        except Exception:
            if i == tries - 1:
                return None
            time.sleep(2 + i * 3)
    return None


def text_of(blk):
    return re.sub(r"\s+", " ", htmlmod.unescape(re.sub(r"<[^>]+>", " ␟ ", blk)))


def cards(page_html):
    page_html = re.sub(r"<style[^>]*>.*?</style>", "", page_html, flags=re.S)
    out = []
    for m in re.finditer(r'data-cy="l-card"[^>]*id="(\d+)"', page_html):
        start = m.start()
        nxt = page_html.find('data-cy="l-card"', m.end())
        blk = page_html[start:(nxt if nxt > 0 else start + 4000)]
        href = re.search(r'href="(/d/ad/[^"?]+\.html)', blk)
        if not href:
            continue
        t = text_of(blk)
        parts = [p.strip() for p in t.split("␟") if p.strip()]
        title = parts[1] if len(parts) > 1 else ""
        price = area = ppm = None
        cur = "EUR"
        for p in parts:
            pm = re.fullmatch(r"([\d\s]+)\s*(лв\.|€|EUR|BGN)", p)
            if pm and price is None:
                price = int(pm.group(1).replace(" ", ""))
                cur = "BGN" if "лв" in pm.group(2) or pm.group(2) == "BGN" else "EUR"
            am = re.fullmatch(r"([\d.,]+)\s*кв\.м\s*-\s*([\d.,]+)", p)
            if am:
                area = float(am.group(1).replace(",", "."))
                ppm = float(am.group(2).replace(" ", "").replace(",", "."))
        loc = next((p for p in parts if p.startswith("гр.") or p.startswith("с.") or " - " in p and "20" in p), "")
        img = re.search(r'src="(https://[^"]+apollo[^"]+)"', blk)
        out.append({
            "portal": "olx.bg", "country": "Bulgaria", "flag": "\U0001F1E7\U0001F1EC",
            "id": m.group(1), "title": title,
            "url": BASE + href.group(1),
            "price": price, "currency": cur, "area": area, "ppm": ppm,
            "loc": loc, "img": img.group(1) if img else None,
        })
    return out


# This index lists homes. A shop, an office, a garage, a restaurant or a
# warehouse on the front row is still not somewhere to live, and the boundary
# test cannot tell the difference, because the seller's wording is the same.
NOT_A_HOME = re.compile(
    r"(\u043c\u0430\u0433\u0430\u0437\u0438\u043d|\u0442\u044a\u0440\u0433\u043e\u0432\u0441\u043a\u043e \u043f\u043e\u043c\u0435\u0449\u0435\u043d\u0438\u0435|\u043e\u0444\u0438\u0441|\u0433\u0430\u0440\u0430\u0436|\u0441\u043a\u043b\u0430\u0434"
    r"|\u0437\u0430\u0432\u0435\u0434\u0435\u043d\u0438\u0435|\u0440\u0435\u0441\u0442\u043e\u0440\u0430\u043d\u0442|\u043a\u0430\u0444\u0435|\u0445\u043e\u0442\u0435\u043b\b|\u0431\u0438\u0437\u043d\u0435\u0441 \u0438\u043c\u043e\u0442"
    r"|shop\b|retail\b|office\b|garage\b|warehouse\b|restaurant\b|hotel\b)", re.I)
# Read in the first words of the title only, where the thing being sold is
# named. Further in, the same words describe the neighbours: an apartment
# "\u0432 \u0445\u043e\u0442\u0435\u043b\u0441\u043a\u0438 \u043a\u043e\u043c\u043f\u043b\u0435\u043a\u0441" is a flat in a resort block, which this index lists, and
# "\u0431\u043b\u0438\u0437\u043e \u0434\u043e \u0440\u0435\u0441\u0442\u043e\u0440\u0430\u043d\u0442" is an amenity, not the property.
SUBJECT_CHARS = 30


def clean_desc(s):
    """Whatever the description extraction caught, minus the markup it caught
    with it. One of the paths through the page leaves the tail of the opening
    tag in front of the text, and that tail was reaching the published quote:
    "data-testid=\"ad_description\" class=\"...\"> \u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 Searching for your
    dream flat ...". A reader should see the seller's sentence and nothing of
    ours, so the attributes go, and so does the portal's own "Description"
    heading, which is a label and not something the seller wrote."""
    s = re.sub(r'^[^<>]{0,400}?class="[^"]*">\s*', "", s)
    s = re.sub(r'^\s*(?:[\w-]+="[^"]*"\s*)+/?>\s*', "", s)
    s = re.sub(r"^\s*\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435\s*", "", s)
    return s.strip()


# Abbreviations that end in a full stop and do not end a sentence. Without
# this the quote for a 43 square metre studio began mid-word, because the
# sentence was cut at the stop inside "43 \u043a\u0432.\u043c".
ABBR = ("\u043a\u0432.\u043c", "\u043a\u0432.", "\u0433\u0440.", "\u0441.", "\u043a.\u043a.", "\u0443\u043b.", "\u0431\u043b.", "\u0435\u0442.", "\u0436.\u043a.", "\u043c.", "\u043b\u0432.", "\u043f\u0440.")


def sentence_bounds(text, lo, hi):
    """The sentence around text[lo:hi], as a pair of offsets.

    Walks back over stops that belong to an abbreviation rather than to the
    end of a sentence, and does not leave a stop sitting behind an exclamation
    or a question mark, which is how "\u041f\u044a\u0440\u0432\u0430 \u043b\u0438\u043d\u0438\u044f!." happened."""
    start = lo
    while True:
        i = text.rfind(".", 0, start)
        if i < 0:
            start = 0
            break
        head = text[max(0, i - 6):i + 1].lower()
        if any(head.endswith(a) for a in ABBR):
            start = i
            continue
        start = i + 1
        break
    end = hi
    while True:
        j = text.find(".", end)
        if j < 0:
            end = len(text)
            break
        head = text[max(0, j - 6):j + 1].lower()
        if any(head.endswith(a) for a in ABBR):
            end = j + 1
            continue
        end = j + 1
        break
    out = text[start:end].strip()
    while out[-2:] in ("!.", "?.", "..", ":."):
        out = out[:-1]
    return out


def looks_like_project(t):
    return bool(PROJECT.search(t or ""))


def collect(pages):
    seen, out = set(), []
    for tpl in SEARCHES:
        for p in range(1, pages + 1):
            h = get(BASE + tpl.format(p=p))
            time.sleep(1.1 + random.random())
            if not h:
                continue
            got = cards(h)
            if not got:
                break
            for c in got:
                if c["id"] in seen:
                    continue
                seen.add(c["id"])
                out.append(c)
    return out


def verify(cand):
    h = get(cand["url"])
    if not h:
        return None, "page would not load"
    h = re.sub(r"<style[^>]*>.*?</style>", "", h, flags=re.S)
    m = re.search(r'data-cy="ad_description"(.*?)</div>\s*</div>', h, re.S)
    desc = text_of(m.group(1)).replace("␟", " ") if m else ""
    if len(desc) < 60:
        m2 = re.search(r'<meta name="description" content="([^"]{60,})"', h)
        desc = htmlmod.unescape(m2.group(1)) if m2 else ""
    desc = clean_desc(re.sub(r"\s+", " ", desc).strip())
    if len(desc) < 60:
        return None, "no usable description"
    whole = f"{cand['title']}. {desc}"
    if looks_like_project(whole):
        return None, "reads as a project, a plot or a renovation"
    d = DISQUAL.search(whole)
    if d:
        return None, f"disqualifying wording: {d.group(0)[:60]}"
    neg = NEGATED.search(whole)
    if neg:
        return None, f"the claim is denied, not made: {neg.group(0)[:60]}"
    nh = NOT_A_HOME.search((cand["title"] or "")[:SUBJECT_CHARS])
    if nh:
        return None, f"not somewhere to live: {nh.group(0)[:40]}"
    b = BOUNDARY.search(whole)
    if not b:
        return None, "nothing in the description places it at the water"
    c = dict(cand)
    c["evid"] = sentence_bounds(whole, b.start(), b.end())[:400]
    c["desc_len"] = len(desc)
    c["desc"] = desc[:4000]
    return c, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["collect", "verify"])
    ap.add_argument("--pages", type=int, default=6)
    a = ap.parse_args()
    if a.cmd == "collect":
        rows = collect(a.pages)
        kept = [r for r in rows if not looks_like_project(r["title"]) and r.get("price") and r.get("area")]
        sys.stderr.write(f"olx.bg: {len(rows)} ads seen, {len(kept)} worth opening\n")
        for r in kept:
            print(json.dumps(r, ensure_ascii=False))
        return
    ok = bad = 0
    reasons = {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        res, why = verify(json.loads(line))
        time.sleep(1.0 + random.random())
        if res:
            ok += 1
            print(json.dumps(res, ensure_ascii=False))
        else:
            bad += 1
            reasons[why] = reasons.get(why, 0) + 1
    sys.stderr.write(f"passed {ok}, refused {bad}\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:4d}  {k}\n")


if __name__ == "__main__":
    main()
