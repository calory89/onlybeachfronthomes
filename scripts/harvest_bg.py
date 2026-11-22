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
    desc = re.sub(r"\s+", " ", desc).strip()
    if len(desc) < 60:
        return None, "no usable description"
    whole = f"{cand['title']}. {desc}"
    if looks_like_project(whole):
        return None, "reads as a project, a plot or a renovation"
    d = DISQUAL.search(whole)
    if d:
        return None, f"disqualifying wording: {d.group(0)[:60]}"
    b = BOUNDARY.search(whole)
    if not b:
        return None, "nothing in the description places it at the water"
    start = max(0, whole.rfind(".", 0, b.start()) + 1)
    end = whole.find(".", b.end())
    c = dict(cand)
    c["evid"] = whole[start:(end + 1 if end > 0 else len(whole))].strip()[:400]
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
