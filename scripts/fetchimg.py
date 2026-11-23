#!/usr/bin/env python3
"""Downloads the photo for every listing in data/additions*.json that does not
have one in public/img yet, and writes the three variants the pages ask for.

This exists because a listing is worth nothing here without a real photograph
from the seller's own page, and because the photo has to be in the repository
for Cloudflare to serve it. The build skips any addition whose image is not
present, so this running late is safe: the listing simply appears on the next
build instead of breaking this one.

A placeholder is the way fake inventory gets into an index, so anything that
is not real image bytes of a sensible size is refused and reported.
"""
import glob, json, os, sys, io, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADD = os.path.join(ROOT, "data", "additions*.json")
IMG = os.path.join(ROOT, "public", "img")
COORDS = os.path.join(ROOT, "src", "coords.json")
UA = "OnlyBeachfrontHomesBot/1.0 (+https://onlybeachfronthomes.com/methodology/)"
MIN_BYTES = 8000
MIN_SIDE = 400
WIDE = 1200
SMALL = 480


def fetch(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": UA,
        "Accept": "image/avif,image/webp,image/jpeg,image/png,*/*",
        "Referer": url,
    })
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read()


def refresh_photo(listing_url, already=()):
    """A fresh image address, read off the listing page.

    Several portals sign their image addresses with a token that expires, so a
    photo address collected an hour ago answers 404 while the advert itself is
    perfectly alive with twelve photographs on it. Rather than drop the listing
    or re-run the harvest, the page is read again and the first image on it is
    taken. The page's own og:image is preferred, because that is the picture
    the portal itself puts forward.
    """
    if not listing_url:
        return []
    # Only called when every stored address has failed, so this is never a
    # second request for a listing that already has its photograph.
    try:
        req = urllib.request.Request(listing_url, headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en,pt;q=0.8,ro;q=0.7,pl;q=0.6,bg;q=0.5",
        })
        with urllib.request.urlopen(req, timeout=45) as r:
            html = r.read().decode("utf8", "replace")
    except Exception:
        return []
    import re as _re
    # A tracking endpoint on an image host is still a tracking endpoint, and
    # one of them answers 200 with five bytes.
    NOT_A_PHOTO = _re.compile(r"(laquesis|/tracking|/pixel|data\.olxcdn|/beacon)", _re.I)
    LOOKS_LIKE = _re.compile(r"(/v1/files/|/image|\.(?:jpe?g|png|webp|avif)(?:\?|$))", _re.I)
    out = []
    for m in _re.finditer(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', html):
        out.append(m.group(1))
    for m in _re.finditer(r'"(https://[a-z0-9.-]*(?:apollo|olxcdn|imgbb|cloudfront|akamaized)'
                          r'[^"\s]+?)"', html):
        out.append(m.group(1))
    seen, keep = set(already), []
    for u in out:
        if u in seen or NOT_A_PHOTO.search(u) or not LOOKS_LIKE.search(u):
            continue
        seen.add(u)
        keep.append(u)
    return keep[:6]


def merge_coords(adds):
    """An addition carries its own coordinates, and src/coords.json stays the one
    place the map and the checks read them from. Merged here rather than in the
    build, because the build must not write to a source file."""
    if not os.path.exists(COORDS):
        return
    c = json.load(open(COORDS, encoding="utf8"))
    c.setdefault("byId", {})
    added = 0
    for a in adds:
        lat, lon = a.get("lat"), a.get("lon")
        if lat is None or lon is None:
            continue
        key = str(a.get("id"))
        if c["byId"].get(key) == {"lat": lat, "lon": lon}:
            continue
        c["byId"][key] = {"lat": lat, "lon": lon}
        added += 1
    if added:
        json.dump(c, open(COORDS, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
        print(f"coordinates: {added} written into src/coords.json")


def additions():
    """Every data/additions*.json, in name order. Rounds of harvesting write
    their own file rather than all rewriting one, so there is more than one."""
    rows = []
    for f in sorted(glob.glob(ADD)):
        part = json.load(open(f, encoding="utf8"))
        rows += part
        print(f"{os.path.basename(f)}: {len(part)} listing(s)")
    return rows


def main():
    files = sorted(glob.glob(ADD))
    if not files:
        print("no data/additions*.json, nothing to fetch")
        return 0
    from PIL import Image
    adds = additions()
    os.makedirs(IMG, exist_ok=True)
    wrote, skipped, failed = 0, 0, []

    for a in adds:
        name = a.get("img", "")
        if not name.startswith("img/") or not name.endswith(".webp"):
            failed.append(f"{a.get('id')}: img must look like img/<name>.webp, got {name!r}")
            continue
        stem = name[len("img/"):-len(".webp")]
        full = os.path.join(IMG, stem + ".webp")
        if os.path.exists(full):
            skipped += 1
            continue
        # The first photograph in the gallery is the listing's, and the rest of
        # the gallery is the fallback: a portal expires one image at a time,
        # and a listing with eleven good photographs should not be held back
        # because the first of them has gone.
        tries = [u for u in [a.get("photo_url")]
                 + list(a.get("photo_alts") or []) + list(a.get("gal") or []) if u]
        if not tries:
            failed.append(f"{a.get('id')}: no photo_url and no image in public/img")
            continue
        # Each address is downloaded AND opened before it is accepted. A
        # download that succeeds is not a photograph: one portal answered a
        # five-byte tracking response with a 200, and taking the first address
        # that did not raise meant giving up on a listing that had eleven good
        # photographs after it.
        def good(u):
            raw = fetch(u)
            if len(raw) < MIN_BYTES:
                raise ValueError(f"returned {len(raw)} bytes, too small to be a photograph")
            im = Image.open(io.BytesIO(raw))
            im.load()
            if min(im.size) < MIN_SIDE:
                raise ValueError(f"is {im.size[0]}x{im.size[1]}, too small")
            return im

        im, url, why = None, None, ""
        for u in tries[:6] + refresh_photo(a.get("url"), tries):
            try:
                im, url = good(u), u
                break
            except Exception as e:
                why = f"{u}: {e}"
        if im is None:
            failed.append(f"{a.get('id')}: {why}")
            continue
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")

        wide = im if im.width <= WIDE else im.resize(
            (WIDE, round(im.height * WIDE / im.width)), Image.LANCZOS)
        small = wide if wide.width <= SMALL else wide.resize(
            (SMALL, round(wide.height * SMALL / wide.width)), Image.LANCZOS)

        wide.save(full, "WEBP", quality=82, method=6)
        small.save(os.path.join(IMG, stem + "@480.webp"), "WEBP", quality=80, method=6)
        small.save(os.path.join(IMG, stem + "@480.avif"), "AVIF", quality=62)
        print(f"{a.get('id')}: {stem} from {url} "
              f"({im.size[0]}x{im.size[1]} -> {wide.size[0]}x{wide.size[1]}, "
              f"{os.path.getsize(full) // 1024} KB)")
        wrote += 1

    merge_coords(adds)

    print(f"photos: {wrote} written, {skipped} already here, {len(failed)} refused")
    for f in failed:
        print("  refused " + f)
    # A refusal is not a failure of this run. The build holds a photoless
    # addition back and names it on every build, and scripts/check.mjs refuses
    # the build outright if a published page points at an image that is not
    # there, so the signal already exists in two places. Exiting non-zero here
    # only turned the workflow red on every run and buried the one case worth
    # looking at: nothing fetched at all when something was waiting.
    if failed and not wrote:
        print(f"nothing could be fetched for {len(failed)} listing(s); "
              f"the portal may have changed or the addresses may all have expired")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
