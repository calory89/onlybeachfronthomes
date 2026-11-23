#!/usr/bin/env python3
"""One-shot fixes from the hourly QA round of 23 November 2026 (round 6).

This round ran in the cloud without write access to the repository, so the
edits travel as this script instead of as a diff: the workflow beside it runs
it on a fresh checkout, builds, runs scripts/check.mjs, and commits only if the
check passes. The script then removes itself and that workflow, so it runs
once. It is idempotent anyway: every edit is skipped if it is already applied,
and asserts its anchor if it is not.

What it fixes, all of it found by crawling the 1,451 live pages:

1. Listing 83 is retired. The seller's own words are "30 Meters from seaside",
   and a stated distance governs over every adjective on a page. That is the
   rule that retired listing 20 and listing 67, and it has to read the same way
   whoever wrote the advert.
2. Listings 480 and 487 in Obzor are not duplicates. Both adverts were opened
   and read: different floor, size, layout, year, and no photograph in common.
   The finding goes into data/overrides.json, and data/not-duplicates.json
   stops check.mjs reporting the pair on every build.
3. Cloudflare's email obfuscation was rewriting the "Email" share link on every
   listing page into /cdn-cgi/l/email-protection, which 404s without
   JavaScript and which some blockers refuse outright. The link is wrapped in
   Cloudflare's own email_off comments.
4. The search box on /404.html pushed the page 4 px past a 320 px screen.
5. The sticky action bar did the same by 25 px on every /es/casa/ page: the
   Spanish labels are longer and a nowrap flex item does not shrink.
6. --s1d, a dark blue, was never redefined for dark mode, so every piece of
   text using it sat at about 1.5:1 on the dark surface. 19 axe failures on
   /claim-check/ alone.
7. Leaflet's attribution on /map/ failed axe in both schemes: the link was
   distinguished by colour alone, and in dark mode it was unreadable.

Every one of these was verified with Playwright and axe against a local build
in light and dark at 1280 and 320 px before the script was written.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(HERE)
os.chdir(root)


# ---- 1. retire listing 83: the seller's own words state 30 metres ----
p='data/retired.json'
r=json.load(open(p,encoding='utf-8'))
if not any(x['id']==83 for x in r):
    r.append({
     "id": 83, "name": "Waterfront apartment, Porto Cheli", "country": "Greece",
     "loc": "Porto Cheli (Kranidi), Argolis, Peloponnese", "usd": 141700,
     "retired": "2026-11-23", "reason": "fails the criterion", "replacement": None,
     "note": "The seller's own words on the advert are “30 Meters from seaside”, with “Sea, Nature, Openness, Unobstructed view” for the rest. Thirty metres is a stated distance, and a stated distance governs over every adjective on a page: that is our own published rule, and it is the rule that retired listing 20 at about 10 m on 22 November and listing 67 on 23 November. Thirty metres from the sea is a good address and it is not beachfront, so it cannot sit in an index whose whole promise is that every entry is on the water. If the agency publishes a positional phrase instead of a distance it can come back."})
    r.sort(key=lambda x: x['id'])
    json.dump(r, open(p,'w',encoding='utf-8'), ensure_ascii=False, indent=1)
    print('retired.json:', len(r), 'entries')

# ---- 2. 480 and 487 are two different flats, read side by side ----
p='data/overrides.json'
o=json.load(open(p,encoding='utf-8'))
F480=("Read again on 23 November 2026: this is not the same flat as listing 487. Both adverts were opened "
 "side by side. This one is on the second floor of five, 113 m2, one large terrace and a 4 m2 cellar, in a "
 "building completed in 2008. Listing 487 is on the first floor, 110 m2, with two terraces. The two adverts "
 "share no photograph. The price and the front line match because both are in the same first-line complex, "
 "so the earlier caveat above, that one of them might be the other offered twice, no longer stands.")
F487=("Read again on 23 November 2026: this is not the same flat as listing 480. Both adverts were opened "
 "side by side. This one is on the first floor, 110 m2, with two terraces, one of them facing the sea and "
 "opening straight out to the pool and the beach, two bathrooms and six beds. Listing 480 is on the second "
 "floor of five, 113 m2, one terrace and a cellar. The two adverts share no photograph. The price and the "
 "front line match because both are in the same first-line complex, so the earlier caveat above, that one "
 "of them might be the other offered twice, no longer stands.")
for k,v in (("480",F480),("487",F487)):
    o.setdefault(k,{})
    o[k]["note_append"]=v
json.dump(o, open(p,'w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('overrides.json: 480 and 487 recorded')

json.dump([{"pair":[480,487],"checked":"2026-11-23","country":"Bulgaria","loc":"Obzor",
  "finding":"Not duplicates. Both adverts were opened and read on 23 November 2026. Different floor (2 of 5 against the first), different size (113 m2 against 110), different layout (one terrace and a cellar against two terraces), different year of completion, and no photograph in common. The price and the front line are the same because they are in the same first-line complex."}],
  open('data/not-duplicates.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('data/not-duplicates.json written')

def patch(path, pairs):
    s=open(path,encoding='utf-8').read()
    done=0
    for old,new in pairs:
        if new in s:
            continue
        assert old in s, (path, old[:70])
        s=s.replace(old,new,1); done+=1
    if done:
        open(path,'w',encoding='utf-8').write(s)
    print(path, 'patched' if done else 'already patched')

# ---- 3. check.mjs: pairs already read side by side, and archipelagos ----
patch('scripts/check.mjs', [(
'''      const seen = new Map();
      const sus = [];
      for (const p of inv3) {
        const c = byId[p.id]; if (!c) continue;
        const k = `${c.lat},${c.lon},${p.usd}`;
        if (seen.has(k)) sus.push(`${seen.get(k)} and ${p.id} share a location and a price`);
        else seen.set(k, p.id);
      }
      if (sus.length) warn.push(`possible duplicates: ${sus.slice(0, 3).join("; ")}`);''',
'''      /* pairs already opened and read side by side are not reported again.
         data/not-duplicates.json carries the finding for each one, so the
         warning keeps meaning something instead of being scrolled past. */
      const ndf = path.join(root, "data/not-duplicates.json");
      const cleared = new Set();
      if (fs.existsSync(ndf)) {
        for (const e of JSON.parse(fs.readFileSync(ndf, "utf8"))) {
          const [a, b] = e.pair; cleared.add(`${a}|${b}`); cleared.add(`${b}|${a}`);
        }
      }
      const seen = new Map();
      const sus = [];
      let clearedN = 0;
      for (const p of inv3) {
        const c = byId[p.id]; if (!c) continue;
        const k = `${c.lat},${c.lon},${p.usd}`;
        if (seen.has(k)) {
          if (cleared.has(`${seen.get(k)}|${p.id}`)) clearedN++;
          else sus.push(`${seen.get(k)} and ${p.id} share a location and a price`);
        } else seen.set(k, p.id);
      }
      if (sus.length) warn.push(`possible duplicates: ${sus.slice(0, 3).join("; ")}`);
      if (clearedN) console.log(`duplicates: ${clearedN} pair(s) share a location and a price and were read side by side, see data/not-duplicates.json`);''')])

# ---- 4. Cloudflare rewrote the Email share link into /cdn-cgi/l/email-protection ----
for f in ('scripts/pages.mjs','scripts/es.mjs'):
    s=open(f,encoding='utf-8').read()
    if '<!--email_off-->' in s:
        print(f, 'share link already wrapped'); continue
    frags=set(re.findall(r'<a href="mailto:\?subject=\$\{encodeURIComponent\([^}]*\)\}&body=\$\{encodeURIComponent\([^}]*\)\}">Email</a>', s))
    assert frags, f
    for fr in frags:
        s=s.replace(fr, '<!--email_off-->'+fr+'<!--/email_off-->')
    open(f,'w',encoding='utf-8').write(s)
    print(f,'share link wrapped in email_off')

# ---- 5. the 404 search box ran 4 px past a 320 px screen ----
patch('scripts/content.mjs', [(
'<p style="margin:0;display:flex;gap:8px"><input id="nf-q" name="q" type="search" placeholder="a country, a town, a type" style="flex:1;padding:10px;border:1px solid var(--line2);border-radius:9px">',
'<p style="margin:0;display:flex;gap:8px;flex-wrap:wrap"><input id="nf-q" name="q" type="search" placeholder="a country, a town, a type" style="flex:1 1 150px;min-width:0;padding:10px;border:1px solid var(--line2);border-radius:9px">')])

# ---- 6. the sticky action bar, and text that used --s1d in dark mode ----
patch('scripts/lib.mjs', [(
'.actionbar .btn{flex:1;padding:10px 12px;font-size:15px;white-space:nowrap}',
'.actionbar .btn{flex:1 1 0;min-width:0;padding:10px 12px;font-size:15px;white-space:nowrap}\n'
'/* The Spanish labels are longer than the English ones, and a nowrap flex item\n'
'   does not shrink below its text, so /es/casa/ pages scrolled sideways at\n'
'   320 px while the English page did not. Found by the crawl, 23 Nov 2026. */\n'
'@media(max-width:400px){.actionbar{padding-left:10px;padding-right:10px;gap:6px}'
'.actionbar .btn{padding:10px 8px;font-size:14px;white-space:normal}'
'.actionbar .ab-price{font-size:14px}}'),
(
'  :root:not([data-theme="light"]) a:visited{color:#c3a6e6}',
'  :root:not([data-theme="light"]) a:visited{color:#c3a6e6}\n'
'  /* --s1d is a dark blue and dark mode never redefined it, so every piece of\n'
'     text that used it sat at about 1.5:1 on the dark surface: 19 axe failures\n'
'     on /claim-check/ alone. It stays the button border and the hover fill, so\n'
'     it is not redefined; the places that used it as text get a light blue. */\n'
'  :root:not([data-theme="light"]) .ok-row b{color:#9cc8f8}\n'
'  :root:not([data-theme="light"]) details>summary::before{color:#9cc8f8}\n'
'  :root:not([data-theme="light"]) .tile .tn a:hover{color:#bcd9fa}')])

# ---- 7. the map attribution failed axe in both schemes ----
s=open('scripts/extras.mjs',encoding='utf-8').read()
anchor='<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">\n'
assert anchor in s
style='''<style>
/* Leaflet draws its own attribution bar and its own "Leaflet" link, and both
   failed axe on /map/: the link was told apart from the text beside it by
   colour alone, and in dark mode the site's own link colour left it at about
   1.9:1 against the bar. Found by the crawl on 23 November 2026. The bar stays
   light in both schemes, which is also what keeps it readable over the tiles.
   This block sits after leaflet.min.css on purpose: it loses to it otherwise. */
.leaflet-container .leaflet-control-attribution{background:#fff;color:#333}
.leaflet-container .leaflet-control-attribution a{color:#0a4ea0;text-decoration:underline}
.leaflet-container .leaflet-control-attribution a:visited{color:#0a4ea0}
.leaflet-container .leaflet-control-attribution a:hover,.leaflet-container .leaflet-control-attribution a:focus-visible{color:#062f61}
.leaflet-popup-content .mploc{color:#5c5c5c}
</style>
'''
if 'leaflet-control-attribution' in s:
    print('scripts/extras.mjs already patched')
else:
    s=s.replace(anchor, anchor+style, 1)
    old='<br><span style="color:#777">'
    assert old in s
    s=s.replace(old,'<br><span class="mploc">')
    open('scripts/extras.mjs','w',encoding='utf-8').write(s)
    print('scripts/extras.mjs patched')
print('ALL PATCHES APPLIED')

# This script runs once. Remove it and the workflow that called it, so the
# commit that lands the fixes is also the commit that cleans up after them.
for gone in ("scripts/round6-qa-fixes.py", ".github/workflows/round6-qa-fixes.yml"):
    if os.path.exists(gone):
        os.remove(gone)
        print("removed " + gone)
