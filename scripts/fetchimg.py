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
        url = a.get("photo_url")
        if not url:
            failed.append(f"{a.get('id')}: no photo_url and no image in public/img")
            continue
        try:
            raw = fetch(url)
        except Exception as e:
            failed.append(f"{a.get('id')}: {url} did not download: {e}")
            continue
        if len(raw) < MIN_BYTES:
            failed.append(f"{a.get('id')}: {url} returned {len(raw)} bytes, too small to be a photograph")
            continue
        try:
            im = Image.open(io.BytesIO(raw))
            im.load()
        except Exception as e:
            failed.append(f"{a.get('id')}: {url} is not an image: {e}")
            continue
        if min(im.size) < MIN_SIDE:
            failed.append(f"{a.get('id')}: {url} is {im.size[0]}x{im.size[1]}, too small")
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
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
