#!/usr/bin/env python3
"""Reads every URL the live site publishes and reports what is wrong with it.

A build that passes its own checks can still serve a broken page, because the
checks run against the files and the visitor runs against the server. So this
asks the server, for every URL in the sitemaps: what status, what title, what
description, what canonical, and does every image and internal link it names
resolve.
"""
import concurrent.futures as cf
import gzip, io, json, re, sys, urllib.parse, urllib.request, collections

BASE = "https://onlybeachfronthomes.com"
UA = "OnlyBeachfrontHomesAudit/1.0 (+https://onlybeachfronthomes.com/methodology/)"


def get(url, timeout=40):
    try:
        req = urllib.request.Request(url, headers={
            "User-Agent": UA, "Accept": "*/*", "Accept-Encoding": "gzip"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            if r.headers.get("Content-Encoding") == "gzip":
                raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read()
            return r.status, raw, dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, b"", {}
    except Exception as e:
        return 0, str(e).encode(), {}


def sitemap_urls():
    seen, out = set(), []
    todo = [BASE + "/sitemap.xml"]
    while todo:
        sm = todo.pop()
        st, body, _ = get(sm)
        if st != 200:
            sys.stderr.write(f"sitemap {sm} -> {st}\n")
            continue
        text = body.decode("utf8", "replace")
        locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", text)
        if "<sitemapindex" in text:
            todo += [l for l in locs if l not in seen]
            seen.update(locs)
        else:
            out += locs
    return sorted(set(out))


HEAD = re.compile(r"<head[^>]*>(.*?)</head>", re.S | re.I)
TITLE = re.compile(r"<title[^>]*>(.*?)</title>", re.S | re.I)
DESC = re.compile(r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']', re.S | re.I)
CANON = re.compile(r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)', re.I)
IMG = re.compile(r'<img[^>]+src=["\']([^"\']+)', re.I)
SRCSET = re.compile(r'srcset=["\']([^"\']+)', re.I)
LINK = re.compile(r'<a[^>]+href=["\']([^"\']+)', re.I)
ALT = re.compile(r"<img(?![^>]*\balt=)[^>]*>", re.I)
H1 = re.compile(r"<h1[\s>]", re.I)


def probe(url):
    st, body, hdr = get(url)
    row = {"url": url, "status": st, "bytes": len(body)}
    if st != 200 or not body:
        return row
    html = body.decode("utf8", "replace")
    # Card markup inside a <script> is a template, not markup. Reading image
    # and link attributes out of it finds ${esc(p.img)} and reports a 404.
    html_nojs = re.sub(r"<script[\s\S]*?</script>", "", html)
    head = (HEAD.search(html) or [None, ""])[1] if HEAD.search(html) else ""
    t = TITLE.search(head or html)
    d = DESC.search(head or html)
    c = CANON.search(head or html)
    row["title"] = re.sub(r"\s+", " ", t.group(1)).strip() if t else ""
    row["desc"] = re.sub(r"\s+", " ", d.group(1)).strip() if d else ""
    row["canon"] = c.group(1) if c else ""
    row["h1"] = len(H1.findall(html_nojs))
    row["noalt"] = len(ALT.findall(html_nojs))
    imgs = set(IMG.findall(html_nojs))
    for s in SRCSET.findall(html_nojs):
        for part in s.split(","):
            u = part.strip().split(" ")[0]
            if u:
                imgs.add(u)
    row["imgs"] = sorted(u for u in imgs if not u.startswith("data:"))
    # /cdn-cgi/ is Cloudflare's own, including the obfuscated mail links it
    # rewrites our mailto: into. They answer a browser, not a crawler.
    row["links"] = sorted({l.split("#")[0] for l in LINK.findall(html_nojs)
                           if l.startswith("/") and not l.startswith("//")
                           and not l.startswith("/cdn-cgi/")})
    return row


def main():
    urls = sitemap_urls()
    sys.stderr.write(f"{len(urls)} URLs in the sitemaps\n")
    rows = []
    with cf.ThreadPoolExecutor(8) as ex:
        for i, row in enumerate(ex.map(probe, urls), 1):
            rows.append(row)
            if i % 100 == 0:
                sys.stderr.write(f"  {i}/{len(urls)}\n")
    json.dump(rows, open("/root/obh/audit/pages.json", "w"), ensure_ascii=False)

    # every asset and internal link any page names, checked once
    assets, links = set(), set()
    for r in rows:
        for u in r.get("imgs", []):
            assets.add(urllib.parse.urljoin(r["url"], u))
        for l in r.get("links", []):
            links.add(BASE + l)
    sys.stderr.write(f"{len(assets)} distinct assets, {len(links)} distinct internal links\n")

    def head_only(u):
        st, _, _ = get(u, 25)
        return u, st

    bad_assets, bad_links = [], []
    with cf.ThreadPoolExecutor(8) as ex:
        for u, st in ex.map(head_only, sorted(assets)):
            if st != 200:
                bad_assets.append((u, st))
        for u, st in ex.map(head_only, sorted(links)):
            if st != 200:
                bad_links.append((u, st))

    titles = collections.Counter(r.get("title", "") for r in rows if r["status"] == 200)
    descs = collections.Counter(r.get("desc", "") for r in rows if r["status"] == 200)
    report = {
        "urls": len(rows),
        "not_200": [(r["url"], r["status"]) for r in rows if r["status"] != 200],
        "no_title": [r["url"] for r in rows if r["status"] == 200 and not r.get("title")],
        "no_desc": [r["url"] for r in rows if r["status"] == 200 and not r.get("desc")],
        "dup_titles": [[t, n] for t, n in titles.items() if n > 1 and t],
        "dup_descs": [[d[:70], n] for d, n in descs.items() if n > 1 and d],
        "no_canon": [r["url"] for r in rows if r["status"] == 200 and not r.get("canon")],
        "canon_mismatch": [(r["url"], r["canon"]) for r in rows if r["status"] == 200
                           and r.get("canon") and r["canon"].rstrip("/") != r["url"].rstrip("/")],
        "h1_not_one": [(r["url"], r.get("h1")) for r in rows if r["status"] == 200 and r.get("h1") != 1],
        "img_no_alt": [(r["url"], r.get("noalt")) for r in rows if r.get("noalt")],
        "bad_assets": bad_assets,
        "bad_links": bad_links,
    }
    json.dump(report, open("/root/obh/audit/report.json", "w"), ensure_ascii=False, indent=1)
    for k, v in report.items():
        if isinstance(v, list):
            sys.stderr.write(f"{k}: {len(v)}\n")


if __name__ == "__main__":
    main()
