/* Builds the whole site from src/template.html + src/data.js.
   Two things come out of here:
   1. public/index.html, the search application, with the counts in <head>
      rewritten from the inventory so they can never go stale again.
   2. a real, indexable page for every listing, country, region, price band and
      type, plus the written pages, the map, the feeds and the sitemaps.
      Until 22 November 2026 the entire marketplace lived at a single URL with
      the listings behind #/home/<id>. A hash is not a page. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { generate } from "./pages.mjs";
import { generateContent } from "./content.mjs";
import { generateExtras } from "./extras.mjs";
import { generateEs } from "./es.mjs";
import { generateExtraPages } from "./extra-pages.mjs";
/* price watch, beachfront index, budget tool (EN + ES). Keep this import and
   the call below: the footer links to these pages, so dropping them refuses the build. */
import { generateExtras2 } from "./extras2.mjs";
import { generateLiving } from "./living.mjs";
import { generateSpace } from "./space.mjs";
import { generateDeFr } from "./defr.mjs";
import { generateRedirects } from "./redirects.mjs";
import { seoPass, summaryPass, homePass } from "./seo-pass.mjs";
import { listingPath, SITE, BRAND, slug, seaPhoto } from "./lib.mjs";
import { applyNoDash } from "./nodash.mjs";

const root = path.resolve(import.meta.dirname, "..");
const tmpl = fs.readFileSync(path.join(root, "src/template.html"), "utf8");
const data = fs.readFileSync(path.join(root, "src/data.js"), "utf8");

if (!tmpl.includes("/*__DATA__*/")) {
  console.error("src/template.html has lost its /*__DATA__*/ placeholder");
  process.exit(1);
}

/* the inventory the site will ship with */
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(data + ";globalThis.__d={INVENTORY,COSTS,OWN_RULES,REJECTED};", sandbox);
const { INVENTORY, COSTS, OWN_RULES, REJECTED } = sandbox.__d;
const readJSON = f => fs.existsSync(path.join(root, f)) ? JSON.parse(fs.readFileSync(path.join(root, f), "utf8")) : null;
const LINK = readJSON("data/linkcheck.json") || { results: {} };
const RISK = readJSON("src/risk.json") || { profiles: {}, byCountry: {} };
const RETIRED = readJSON("data/retired.json") || [];
const OVERRIDES = readJSON("data/overrides.json") || {};
const PRICES = readJSON("data/prices.json") || {};
const COORDS = fs.existsSync(path.join(root, "src/coords.json"))
  ? JSON.parse(fs.readFileSync(path.join(root, "src/coords.json"), "utf8"))
  : { byId: {}, queries: {} };

/* Two edits that belong in their own files rather than in the inventory.
   data/retired.json is the authority on what is no longer published, so a
   listing can be withdrawn without touching the record of it, and the old URL
   keeps working. data/overrides.json appends to a listing's caveat. */
const retiredIds = new Set(RETIRED.map(r => r.id));
const dropped = INVENTORY.filter(p => retiredIds.has(p.id)).length;
for (let i = INVENTORY.length - 1; i >= 0; i--) if (retiredIds.has(INVENTORY[i].id)) INVENTORY.splice(i, 1);
for (const [id, o] of Object.entries(OVERRIDES)) {
  const p = INVENTORY.find(x => x.id === +id);
  if (p && o.note_append && !String(p.note || "").includes(o.note_append)) {
    p.note = (p.note ? p.note + " " : "") + o.note_append;
  }
}
if (dropped) console.log(`retired: ${dropped} listing(s) withheld by data/retired.json`);

/* data/additions.json is how a listing joins the index now. src/data.js is
   224 KB and every byte of it has to travel to get edited, so a new country
   used to mean moving the whole file. An addition is a listing in the same
   shape, plus a photo_url for scripts/fetchimg.py, and it is held back until
   its photograph is actually in public/img. That ordering is deliberate: a
   listing with no photo is not published here, and a build that cannot find
   one should wait for the next build rather than refuse this one. */
/* Any data/additions*.json counts, read in name order. Several rounds of
   harvesting add listings at the same time, and one 370 KB file that each of
   them rewrites whole is a lost update waiting to happen: whoever commits
   second quietly drops the other's work. A round can drop its own file in
   beside this one and touch nobody else's. */
const ADDITIONS = (() => {
  const dir = path.join(root, "data");
  const names = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter(f => /^additions.*\.json$/.test(f)).sort()
    : [];
  const all = [];
  for (const f of names) {
    const rows = readJSON(path.join("data", f));
    if (rows == null) continue;
    if (!Array.isArray(rows)) { console.error(`data/${f} is not an array of listings`); process.exit(1) }
    all.push(...rows);
    if (f !== "additions.json") console.log(`additions: ${rows.length} read from data/${f}`);
  }
  return all;
})();
const NEW_REJECTIONS = readJSON("data/rejections.json") || [];
if (NEW_REJECTIONS.length) {
  /* The published rejections are the argument for the rest of the index, so
     research that ends in a no has to be able to reach the site too, not only
     research that ends in a yes. Same reason additions live in their own file. */
  for (const r of NEW_REJECTIONS) {
    for (const k of ["p", "price", "why"]) {
      if (!r[k]) { console.error(`rejection ${JSON.stringify(r).slice(0, 60)}: ${k} is missing`); process.exit(1) }
    }
    REJECTED.push(r);
  }
  console.log(`rejections: ${NEW_REJECTIONS.length} added from data/rejections.json`);
}
{
  const have = new Set(INVENTORY.map(p => p.id));
  const floor = 34500; /* fixed 1 January 2027: it used to follow our cheapest listing, whose price changed */
  const held = [];
  let retiredAdds = 0;
  for (const a of ADDITIONS) {
    const say = `addition ${a.id} (${a.name || "unnamed"})`;
    if (!a.id || have.has(a.id)) { console.error(`${say}: id is missing or already in the inventory`); process.exit(1) }
    for (const k of ["name", "country", "region", "loc", "usd", "type", "url", "src", "evid", "img", "own", "added"]) {
      if (a[k] === undefined || a[k] === "") { console.error(`${say}: ${k} is missing`); process.exit(1) }
    }
    if (!/^https?:\/\//.test(a.url)) { console.error(`${say}: url is not a real external link`); process.exit(1) }
    if (a.usd < floor) { console.error(`${say}: $${a.usd} is below the floor of $${floor}`); process.exit(1) }
    /* data/retired.json withholds additions too, not only src/data.js. This
       was in place on 23 November at 03:02 and a later copy of this file put
       the old version back, which re-published two retired duplicates. */
    if (retiredIds.has(a.id)) { retiredAdds++; continue }
    if (!fs.existsSync(path.join(root, "public", a.img))) { held.push(a.id); continue }
    const { photo_url, lat, lon, ...listing } = a;
    if (lat != null && lon != null) COORDS.byId[a.id] = { lat, lon };
    INVENTORY.push(listing);
    have.add(a.id);
  }
  /* data/pins.json is the last word on where a listing sits.

     Every listing here claims the sea is in front of it, and the map pin is
     the only part of that claim a reader can check in one glance. Three Byala
     listings were pinned on the Danube plain and three Sunny Beach ones eight
     kilometres inland, because a geocoder asked for a town name returns the
     town it ranks first and Bulgaria has more than one Byala.

     Correcting one of those used to mean rewriting the 370 KB additions file,
     which is why they stayed wrong. A pin is four numbers and a reason, so it
     belongs in a file the size of its own contents. scripts/coastline.py finds
     the ones worth looking at; this is where the answer goes. */
  const PINS = readJSON("data/pins.json") || {};
  let repinned = 0;
  for (const [id, pin] of Object.entries(PINS)) {
    if (pin.lat == null || pin.lon == null) { console.error(`pin ${id}: lat and lon are both required`); process.exit(1) }
    if (!pin.why) { console.error(`pin ${id}: say why, the next person needs to know what was wrong`); process.exit(1) }
    /* A correction for a listing that is not published is a correction aimed
       at nothing, and the usual way that happens is a typo in the id. */
    /* A retired listing keeps its correction on file, so bringing it back
       from data/retired.json brings its pin back with it. */
    if (!have.has(+id) && retiredIds.has(+id)) continue;
    if (!have.has(+id)) { console.error(`pin ${id}: no listing with that id is in the index`); process.exit(1) }
    COORDS.byId[id] = { lat: pin.lat, lon: pin.lon };
    repinned++;
  }
  if (repinned) console.log(`pins: ${repinned} coordinate(s) corrected by data/pins.json`);

  const live = ADDITIONS.length - held.length - retiredAdds;
  if (retiredAdds) console.log(`retired: ${retiredAdds} addition(s) withheld by data/retired.json`);
  if (live) console.log(`additions: ${live} listing(s) joined from data/additions.json`);
  if (held.length) console.log(`additions: ${held.length} waiting for a photograph (ids ${held.join(", ")}), run scripts/fetchimg.py`);
}

/* A location line that already ends in its own country, when every page that
   prints it adds the country afterwards. "Vagos, Aveiro, Portugal" became
   "Vagos, Aveiro, Portugal, Portugal" on the listing page, in the meta
   description, in the structured data and in the map's search query. Three of
   the last four harvest rounds wrote the country into the line, and so did
   sixty of the older records, so this is fixed once here rather than in each
   of the places that print it. */
{
  const fold = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  let trimmed = 0;
  for (const p of INVENTORY) {
    if (!p.loc || !p.country) continue;
    const bits = String(p.loc).split(",").map(x => x.trim()).filter(Boolean);
    while (bits.length > 1 && fold(bits[bits.length - 1]) === fold(p.country)) {
      bits.pop();
      trimmed++;
    }
    const line = bits.join(", ");
    if (line && line !== p.loc) p.loc = line;
  }
  if (trimmed) console.log(`locations: ${trimmed} line(s) ended in their own country, which every page adds`);
}

/* The same no-em-dash rule, applied to the research fields in src/data.js and
   to the inventory, before the data is serialised into the application, so the
   search and the static pages say the same thing. Done to the loaded data and
   not to the 224 KB file itself, so src/data.js never has to move. A listing's
   name is left alone, because its name makes its URL, and so is a seller's
   evidence quote, because the point of that field is that the words are
   theirs and not ours. */
{
  const nodash = t => typeof t === "string" ? t.split(" — ").join(", ").split("—").join(",") : t;
  for (const p of INVENTORY) { if (p.tenure) p.tenure = nodash(p.tenure); if (p.note) p.note = nodash(p.note) }
  for (const c of Object.values(COSTS)) {
    if (c.annual) c.annual = nodash(c.annual);
    if (Array.isArray(c.items)) c.items = c.items.map(nodash);
  }
  for (const r of OWN_RULES) r[3] = nodash(r[3]);
  for (const r of REJECTED) { if (r.why) r.why = nodash(r.why); if (r.price) r.price = nodash(r.price) }
  /* A listing's displayed name loses its dash too. Its address does not move:
     slug() turns every run of punctuation and spaces into one hyphen, so
     "Kruce — sea-front villa" and "Kruce: sea-front villa" make the same URL,
     and the build stops below if that ever stops being true. */
  let renamed = 0;
  for (const p of INVENTORY) {
    if (typeof p.name !== "string" || !p.name.includes("—")) continue;
    const before = slug(p.name), named = p.name.replace(/\s*—\s*/g, ": ");
    if (slug(named) !== before) { console.error(`BUILD REFUSED: taking the dash out of listing ${p.id}'s name would move its address`); process.exit(1) }
    p.name = named; renamed++;
  }
  /* The seller's words keep whatever punctuation they used; what follows the
     closing quote mark is our own gloss, and so are the location and the
     price note. */
  for (const p of INVENTORY) {
    if (typeof p.evid === "string") p.evid = p.evid.replace(/([”"»])\s+—\s+/g, "$1: ");
    if (typeof p.loc === "string") p.loc = nodash(p.loc);
    if (typeof p.priceNote === "string") p.priceNote = nodash(p.priceNote);
    if (typeof p.ownNote === "string") p.ownNote = nodash(p.ownNote);
  }
  if (renamed) console.log(`names: ${renamed} listing name(s) shown with a colon instead of a dash, addresses unchanged`);
}

/* ── data/es.json: the Spanish side of what is ours to write ──
   The seller's sentence is never translated away: it is the evidence, and it
   stays in the language we read it in. Everything the index writes itself (a
   listing's name, the caveat under it, the tenure line, what the advert
   mentions, the reason a property was turned down) belongs in Spanish on a
   Spanish page. Those translations live in one small file instead of inside
   the 380 KB data files, so a reader can audit all of them in one place and
   so a translation never has to wait for a 380 KB file to move. */
let ES_TEXT = {};
{
  ES_TEXT = readJSON("data/es.json") || {};
  const L = ES_TEXT.listings || {}, R = ES_TEXT.rejections || {};
  let done = 0, behind = 0;
  for (const p of INVENTORY) {
    const t = L[p.id];
    if (t) {
      if (!p.name_es && t.name) p.name_es = t.name;
      if (t.evid) p.evid_es = t.evid;
      if (t.note) p.note_es = t.note;
      done++;
    } else if (p.note) behind++;
  }
  let rdone = 0;
  for (const r of REJECTED) {
    const t = R[r.p];
    if (t) { if (t.p) r.p_es = t.p; if (t.why) r.why_es = t.why; rdone++ }
  }
  console.log(`spanish: ${done} listing(s) and ${rdone} of ${REJECTED.length} rejection(s) carry hand-written Spanish; the caveat on the other ${behind} is translated sentence by sentence at build time, and scripts/check.mjs counts the ones that could not be`);
}

/* A seller's advert that our daily check found gone (404/410) stays in the
   index with its page, because the record is still useful, but the search has
   to say so and stop showing it first. The date is the day the check missed it. */
for (const p of INVENTORY) {
  const lc = (LINK.results || {})[p.id];
  if (lc && (lc.state === "gone" || lc.state === "error")) p.down = lc.at; else delete p.down;
  /* Off-plan, still being built, sold as a shell or as a new development from a
     starting price: the search can then offer "ready to move in only". Read
     from the type and the caveat, both of which quote what the seller says. */
  if (/under construction|completion|new development|new build|shell|semi-finished/i.test(p.type || "")
    || /^off-plan|^under construction|sold off plan|delivery scheduled|delivery date/i.test(p.note || "")) p.np = 1; else delete p.np;
}

/* The application ships the inventory as a literal, so every edit above has to
   be applied to the text that gets embedded too, not only to the array the
   pages are built from. Otherwise the search and the pages would disagree. */
let dataOut;
/* The research written after the INVENTORY array (buying costs, the foreign
   ownership rules, the rejected list) reaches the application as source text,
   not through the objects the pass above cleaned, so the search page still
   showed a dozen of our own em dashes that the static pages no longer had.
   Same rule on the text: a gloss after a closing quote mark takes a colon,
   any other spaced dash a comma. A lone "—" (an empty table cell) has no
   spaces round it and stays. Nothing here is a seller's quote. */
const tailNoDash = t => t.replace(/([”"])\s+—\s+/g, "$1: ").split(" — ").join(", ");
{
  const head0 = "const INVENTORY = ";
  const i0 = data.indexOf(head0);
  const nextConst = data.indexOf("\nconst ", i0 + head0.length);
  const close0 = data.lastIndexOf("];", nextConst > -1 ? nextConst : data.length);
  if (i0 < 0 || close0 < 0) { console.error("cannot find the INVENTORY array in src/data.js"); process.exit(1) }
  /* The home page is the one budget that keeps tightening as listings grow
     (600 KB raw). The foreign-ownership note is the same sentence for most of
     a country, so it ships once per country and the listing only carries its
     own when it differs; "Editorial research" is the default author. */
  const byC = {};
  for (const p of INVENTORY) if (p.ownNote) (byC[p.country] = byC[p.country] || {})[p.ownNote] = ((byC[p.country] || {})[p.ownNote] || 0) + 1;
  const OWNNOTES = {};
  for (const [c, m] of Object.entries(byC)) OWNNOTES[c] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0];
  const TD = "Not stated on the listing, confirm with the agent";
  /* Fields the application never reads. photo_alts was 102 KB of the home
     page on its own; the harvest pin, the stage and the gallery's spare photo
     address are smaller but just as unread: used while the site is built,
     never once the page is open. */
  const UNREAD = ["photo_alts", "photo_url", "name_es", "lat", "lon", "stage"];
  const slim = p => { const q = { ...p }; if (q.ownNote && q.ownNote === OWNNOTES[q.country]) delete q.ownNote; if (q.by === "Editorial research") delete q.by; if (q.tenure === TD) delete q.tenure; for (const k of UNREAD) delete q[k]; return q; };
  /* The inventory used to ship whole inside the page: 520 records, 795 KB of
     HTML, and every one of them parsed before the browser could paint the
     first card. Only the cards that fit on a screen are inline now. The rest
     is public/inventory.json, fetched as soon as the page is interactive and
     pushed into the same array every closure above already holds, so nothing
     downstream has to know the difference.

     The ones inline are the ones the default view shows: cheapest first, with
     a seller advert our daily check found gone last, which is the order
     results() produces with no filter set. Two rows more than a page of
     results, so the "load more" button is never the thing that waits.

     Without JavaScript the home page shows those; the 520 static listing
     pages, the country pages and /map/ are how every listing is reached, and
     they carry their own content as they always did. */
  const SEED = 26;
  /* the three homes the hero photograph column looks up by id. They are in
     the seed so the hero is whole on the first paint, not a column that
     appears a moment later. */
  const HERO = [401, 207, 402];
  /* sea: 1 when our reading of the main photo (data/sea-photos.json) says it
     shows the sea, for the "Sea in the photo first" order. */
  const slimmed = INVENTORY.map(slim).map(p => seaPhoto(p) ? { ...p, sea: 1 } : p);
  const live = slimmed.filter(p => !p.pending);
  const seed = live
    .sort((a, b) => (a.down ? 1 : 0) - (b.down ? 1 : 0) || a.usd - b.usd)
    .slice(0, SEED)
    .concat(HERO.map(id => live.find(p => p.id === id)).filter(Boolean));
  {
    const seen = new Set();
    for (let i = seed.length - 1; i >= 0; i--) { if (seen.has(seed[i].id)) seed.splice(i, 1); else seen.add(seed[i].id) }
  }
  const invJSON = "[\n" + slimmed.map(p => JSON.stringify(p)).join(",\n") + "\n]\n";
  /* The file is immutable at its address, so it can be cached hard and can
     never answer an index.html it does not match. */
  const invHash = crypto.createHash("sha256").update(invJSON).digest("hex").slice(0, 10);
  fs.mkdirSync(path.join(root, "public"), { recursive: true });
  fs.writeFileSync(path.join(root, "public/inventory.json"), invJSON);
  /* The page fetches a copy whose file name is its hash. Cloudflare Pages
     matches _headers on the path alone, so "/inventory.json?v=<hash>" and the
     bare /inventory.json shared one rule: caching the hashed one for a year
     kept a stale body at the bare address too (found live on 23 Nov). Now the
     hashed copy lives under /inv/ and is immutable, and the bare file, which
     other people link, is cached for minutes. */
  fs.rmSync(path.join(root, "public/inv"), { recursive: true, force: true });
  fs.mkdirSync(path.join(root, "public/inv"), { recursive: true });
  fs.writeFileSync(path.join(root, "public/inv", invHash + ".json"), invJSON);
  const META = {
    n: slimmed.length,
    c: new Set(slimmed.map(p => p.country)).size,
    ver: slimmed.filter(p => p.verified).length,
    ready: slimmed.filter(p => !p.np).length,
    seed: seed.length,
    url: "/inv/" + invHash + ".json"
  };
  console.log(`inventory: ${(invJSON.length / 1024).toFixed(0)} KB in public/inventory.json, ${seed.length} of ${slimmed.length} listings inline`);
  dataOut = data.slice(0, i0 + head0.length) + "[\n" +
    seed.map(p => JSON.stringify(p)).join(",\n") + "\n];\nconst INVENTORY_META = " + JSON.stringify(META) + ";\nconst TENURE_DEFAULT = " + JSON.stringify(TD) + ";\nconst OWNNOTES = " + JSON.stringify(OWNNOTES) + tailNoDash(data.slice(close0 + 1));
}

const n = INVENTORY.length;
const c = new Set(INVENTORY.map(p => p.country)).size;
const cheap = Math.min(...INVENTORY.map(p => p.usd));
const price = "$" + cheap.toLocaleString("en-US");

/* ── 1. the application ── */
let app = tmpl.replace("/*__DATA__*/", () => dataOut);
{
  const headEnd = app.indexOf("</head>");
  if (headEnd < 0) { console.error("no </head> in the build"); process.exit(1); }
  const head = app.slice(0, headEnd)
    .replace(/\b\d{1,4}(?= (?:listings|beachfront homes|homes|properties)\b)/g, String(n))
    .replace(/\b\d{1,3}(?= countries\b)/g, String(c))
    .replace(/from \$[\d,]+/g, "from " + price);
  app = head + app.slice(headEnd);
}
/* The hero's first photograph is the largest thing a visitor sees, and it is
   drawn by the application from the seeded inventory, so the browser cannot
   find it while it is still reading the page. One preload, for the exact
   480-wide file the hero asks for, and the fetch starts with the HTML. */
{
  const hero = INVENTORY.find(p => p.id === 401) || INVENTORY.find(p => p.img);
  if (hero && hero.img) {
    const href = "/" + hero.img.replace(/\.webp$/, "@480.webp");
    if (!app.includes('rel="preload" as="image"')) {
      app = app.replace("</head>", `<link rel="preload" as="image" href="${href}" fetchpriority="high">\n</head>`);
    }
  }
}

/* The head of the application, and its two links into the Spanish section,
   are injected here rather than typed into the template. One place owns them,
   and a page's hreflang can never disagree with what the generator produced. */
{
  const canon = '<link rel="canonical" href="https://onlybeachfronthomes.com/">';
  if (app.includes(canon) && !app.includes('hreflang="es"')) {
    app = app.replace(canon, canon +
      '\n<link rel="alternate" hreflang="en" href="https://onlybeachfronthomes.com/">' +
      '\n<link rel="alternate" hreflang="es" href="https://onlybeachfronthomes.com/es/">' +
      '\n<link rel="alternate" hreflang="de" href="https://onlybeachfronthomes.com/de/">' +
      '\n<link rel="alternate" hreflang="fr" href="https://onlybeachfronthomes.com/fr/">' +
      '\n<link rel="alternate" hreflang="x-default" href="https://onlybeachfronthomes.com/">');
  }
  const mapBtn = (app.match(/<a class="btno sm" href="\/map\/" style="text-decoration:none">[\s\S]*?Map<\/a>/) || [null])[0];
  if (!mapBtn) throw new Error("build: the Map button in the template changed, so the ES link cannot be placed next to it");
  if (!app.includes('href="/es/" style')) {
    app = app.replace(mapBtn, mapBtn +
      '\n    <a class="btno sm" href="/es/" style="text-decoration:none" hreflang="es" title="La version en espanol">ES</a>');
  }
  const press = '<a href="/press/">Press and data</a></div>';
  if (app.includes(press)) {
    app = app.replace(press, '<a href="/press/">Press and data</a><a href="/es/" hreflang="es">En espanol</a></div>');
  }
}

/* placeholders the app uses so no count is ever typed by hand again */
app = app
  .replace(/\{\{COUNT\}\}/g, String(n))
  .replace(/\{\{COUNTRIES\}\}/g, String(c))
  .replace(/\{\{CHEAPEST\}\}/g, price)
  .replace(/\{\{TODAY\}\}/g, new Date().toISOString().slice(0, 10));

app = applyNoDash(app);

/* The homepage's structured data was a 16 KB literal typed into the template
   in August: it promised 127 items and pointed every one of them at a hash
   fragment, which is not how a listing is reached any more. Generated here
   from the same inventory the pages come from, so it cannot drift again. */
{
  const i0 = app.indexOf('<script type="application/ld+json">');
  const i1 = app.indexOf("</script>", i0);
  if (i0 < 0 || i1 < 0) { console.error("the app has lost its JSON-LD block"); process.exit(1); }
  const first = INVENTORY.slice().sort((a, b) => a.usd - b.usd).slice(0, 24);
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite", "@id": SITE + "/#site", url: SITE + "/", name: BRAND,
        description: `A marketplace for beachfront property only: ${n} listings in ${c} countries.`,
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: SITE + "/?q={search_term_string}" },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "ItemList", name: "Cheapest beachfront homes for sale", numberOfItems: n,
        itemListElement: first.map((p, i) => ({
          "@type": "ListItem", position: i + 1, url: SITE + listingPath(p), name: p.name,
          item: {
            "@type": "Residence", name: p.name, url: SITE + listingPath(p),
            address: { "@type": "PostalAddress", addressLocality: p.loc, addressCountry: p.country },
            image: SITE + "/" + p.img,
            offers: { "@type": "Offer", price: p.usd, priceCurrency: "USD", availability: "https://schema.org/InStock", url: p.url },
          },
        })),
      },
    ],
  };
  app = app.slice(0, i0) + '<script type="application/ld+json">' + JSON.stringify(graph) + app.slice(i1);
}

/* The two numbers in the hero are set by the app once it runs, but the HTML
   that leaves the server carried August's figures, so a crawler and the first
   paint both read the wrong count. Written in at build time as well. */
app = app
  .replace(/(id="heroN">)\d+(<)/, `$1${n}$2`)
  .replace(/(id="heroC">)\d+(<)/, `$1${c}$2`);

/* And a refusal, because the two rewrites above are the kind that fail quietly.
   If the template ever loses the ids or the block they target, the numbers go
   stale again and nobody finds out for three months. */
{
  const bad = [];
  if (app.includes("/#/home/")) bad.push("the build still points at hash-fragment listing URLs");
  const ld = app.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!ld) bad.push("the build has no JSON-LD block");
  else {
    let g; try { g = JSON.parse(ld[1]) } catch (e) { bad.push("the JSON-LD is not valid JSON: " + e.message) }
    const il = g && (g["@graph"] || []).find(x => x["@type"] === "ItemList");
    if (!il) bad.push("the JSON-LD carries no ItemList");
    else if (il.numberOfItems !== n) bad.push(`the ItemList claims ${il.numberOfItems} items, the inventory has ${n}`);
  }
  for (const [, k, v] of app.matchAll(/id="hero(N|C)">(\d+)</g)) {
    if (k === "N" && +v !== n) bad.push(`the hero says ${v} listings, the inventory has ${n}`);
    if (k === "C" && +v !== c) bad.push(`the hero says ${v} countries, the inventory has ${c}`);
  }
  if (bad.length) {
    console.error("BUILD REFUSED:");
    bad.forEach(b => console.error("  ✗ " + b));
    process.exit(1);
  }
}

fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.writeFileSync(path.join(root, "public/index.html"), app);
console.log(`built public/index.html — ${(app.length / 1024).toFixed(0)} KB`);
console.log(`head: ${n} listings · ${c} countries · from ${price}`);

/* ── 2. every static page ──
   The generated tree is wiped first. A listing that comes out of the inventory
   has to stop having a page, and a stale page left behind from an earlier build
   is exactly how an index starts lying. public/img is the source and stays. */
for (const d of ["home", "country", "region", "price", "type", "compare", "es", "admin", "countries", "costs", "ownership", "faq", "beachfront-criteria", "rejected", "press", "about", "methodology", "changelog", "for-agencies", "submit", "contact", "how-we-make-money", "map", "coverage", "reports", "coast", "glossary", "how-to-check-a-beachfront-claim", "claim-check", "questions-to-ask-an-agent", "price-per-metre-of-beach", "rock-shore-or-sand", "recently-added", "data", "sitemap", "cheapest-beachfront-by-country", "price-watch", "beachfront-index", "beachfront-living-index", "what-100k-buys-on-the-beach", "budget", "de", "fr", ".well-known"]) {
  fs.rmSync(path.join(root, "public", d), { recursive: true, force: true });
}

const ctx = generate({ root, INVENTORY, COSTS, OWN_RULES, REJECTED, LINK, PRICES, RISK, COORDS });
Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES, RISK, RETIRED, ES_TEXT });
generateContent(ctx);
generateEs(ctx);
/* Pages that carry code rather than prose, in both languages. After the
   Spanish section, because the Spanish ones read their menu back from it. */
generateExtraPages(ctx);
generateExtras2(ctx);
generateLiving(ctx);
generateSpace(ctx);
generateDeFr(ctx);
const sm = generateExtras(ctx);
generateRedirects(ctx);
/* cross-links that need every page to exist first (see scripts/seo-pass.mjs) */
console.log(`seo pass: cross-links added to ${seoPass(root)} pages`);
console.log(`seo pass: listing summaries added to ${summaryPass(root)} short pages`);
if (!homePass(root)) console.log("seo pass: the home page description did not match, title left as it was");

const esPages = ctx.out.filter(o => o.loc.startsWith("/es/")).length;
const listingPages = ctx.out.filter(o => o.loc.startsWith("/home/")).length;
console.log(`static pages: ${ctx.out.length} in the sitemap (${listingPages} listings, ${ctx.out.length - listingPages} index and written pages)`);
console.log(`spanish: ${esPages} pages under /es/ with hreflang both ways`);
console.log(`feeds: /listings.json, /feed.xml · sitemaps: ${sm.homes} + ${sm.pages}`);
