#!/usr/bin/env python3
"""Second pass over the candidates that survived the three gates.

The search card carries a price and a floor area, which is enough to decide
which ads are worth opening. It is not enough to publish a listing. This pass
opens each survivor once more and takes everything the portal states itself:

  - the coordinates, so the map pin is the portal's own pin and not a guess
  - the town and county from the portal's reverse geocoding
  - the whole photo gallery
  - the declared characteristics: rooms, floor, build year, heating,
    construction status and ownership form
  - the agency's own name, so the listing can credit the seller

It also records construction_status, which is the portal's own answer to the
question we were asked to screen on: whether the place can be moved into.
Anything other than ready_to_use is held back, because an index that promises
"ready to move into" and then lists a shell is worth nothing.
"""
import json, sys, time, random, re
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from harvest import get, next_data

WANT = ("rooms_num", "floor_no", "construction_status", "building_ownership",
        "building_type", "heating", "market", "m", "price", "price_per_m",
        "terrain_area", "bathrooms_num", "build_year", "windows_type")


def enrich(row):
    d = next_data(get(row["url"]))
    if not d:
        return None, "page would not load on the second pass"
    try:
        ad = d["props"]["pageProps"]["ad"]
    except Exception:
        return None, "no ad payload on the second pass"

    out = dict(row)
    ch = {c.get("key"): c.get("value") for c in (ad.get("characteristics") or [])}
    out["ch"] = {k: ch[k] for k in WANT if k in ch}

    loc = ad.get("location") or {}
    co = loc.get("coordinates") or {}
    out["lat"] = co.get("latitude")
    out["lon"] = co.get("longitude")
    places = ((loc.get("reverseGeocoding") or {}).get("locations") or [])
    out["places"] = [{"level": p.get("locationLevel"), "name": p.get("name"),
                      "full": p.get("fullName")} for p in places]
    addr = loc.get("address") or {}
    st = (addr.get("street") or {})
    out["street"] = st.get("name")

    out["photos"] = [i.get("url") for i in (ad.get("images") or [])
                     if i.get("url") and not i.get("isFloorPlan")][:12]
    ow = ad.get("owner") or {}
    out["seller"] = ow.get("name")
    out["seller_type"] = ow.get("type")
    tgt = ad.get("target") or {}
    out["build_year"] = tgt.get("Build_year")
    out["extras"] = (tgt.get("Extras_types") or []) + (tgt.get("Equipment_types") or [])
    out["rooms_num"] = tgt.get("Rooms_num") or ch.get("rooms_num")
    out["created"] = ad.get("createdAt")
    out["ad_title"] = ad.get("title")
    out["features"] = (ad.get("features") or [])[:20]
    return out, None


def main():
    ok = held = 0
    reasons = {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        res, why = enrich(row)
        time.sleep(1.0 + random.random())
        if not res:
            held += 1
            reasons[why] = reasons.get(why, 0) + 1
            continue
        status = (res.get("ch") or {}).get("construction_status")
        if status and status != "ready_to_use":
            held += 1
            k = f"construction status is {status}, not ready to use"
            reasons[k] = reasons.get(k, 0) + 1
            continue
        if not res.get("photos"):
            held += 1
            reasons["no photograph on the listing"] = reasons.get("no photograph on the listing", 0) + 1
            continue
        ok += 1
        print(json.dumps(res, ensure_ascii=False))
    sys.stderr.write(f"enriched {ok}, held back {held}\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:4d}  {k}\n")


if __name__ == "__main__":
    main()
