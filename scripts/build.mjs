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
import { generate } from "./pages.mjs";
import { generateContent } from "./content.mjs";
import { generateExtras } from "./extras.mjs";
import { generateEs } from "./es.mjs";
import { generateExtraPages } from "./extra-pages.mjs";
import { generateExtras2 } from "./extras2.mjs";
import { listingPath, SITE, BRAND } from "./lib.mjs";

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
  const floor = Math.min(...INVENTORY.map(p => p.usd));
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
  const live = ADDITIONS.length - held.length - retiredAdds;
  if (retiredAdds) console.log(`retired: ${retiredAdds} addition(s) withheld by data/retired.json`);
  if (live) console.log(`additions: ${live} listing(s) joined from data/additions.json`);
  if (held.length) console.log(`additions: ${held.length} waiting for a photograph (ids ${held.join(", ")}), run scripts/fetchimg.py`);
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
  const slim = p => { const q = { ...p }; if (q.ownNote && q.ownNote === OWNNOTES[q.country]) delete q.ownNote; if (q.by === "Editorial research") delete q.by; if (q.tenure === TD) delete q.tenure; delete q.name_es; return q; };
  dataOut = data.slice(0, i0 + head0.length) + "[\n" +
    INVENTORY.map(p => JSON.stringify(slim(p))).join(",\n") + "\n];\nconst TENURE_DEFAULT = " + JSON.stringify(TD) + ";\nconst OWNNOTES = " + JSON.stringify(OWNNOTES) + data.slice(close0 + 1);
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
/* The head of the application, and its two links into the Spanish section,
   are injected here rather than typed into the template. One place owns them,
   and a page's hreflang can never disagree with what the generator produced. */
{
  const canon = '<link rel="canonical" href="https://onlybeachfronthomes.com/">';
  if (app.includes(canon) && !app.includes('hreflang="es"')) {
    app = app.replace(canon, canon +
      '\n<link rel="alternate" hreflang="en" href="https://onlybeachfronthomes.com/">' +
      '\n<link rel="alternate" hreflang="es" href="https://onlybeachfronthomes.com/es/">' +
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

/* Carlos does not want em dashes in the copy, and the application template
   was written before that rule. Applied here rather than in the template so
   the template stays byte-identical to what is in the repository, which is
   what lets the build run without re-uploading a 175 KB file. Listing names
   keep theirs: those are the sellers' own titles and changing one would
   change its URL. A dash standing in for a missing value also stays, since
   it is a marker in a table cell and not prose. */
const NO_DASH = [
  ["counts are literal — every amenity a listing names, counted — so they", "counts are literal, every amenity a listing names counted, so they"],
  ["country we list — and each card carries", "country we list, and each card carries"],
  ["a beachfront plot — which is why", "a beachfront plot, which is why"],
  ["fronts the sea — <i>p", "fronts the sea: <i>p"],
  ["at different times — all fifteen were pulled", "at different times. All fifteen were pulled"],
  ["we have verified — nothing more", "we have verified, nothing more"],
  ["and no contract — your listing links", "and no contract. Your listing links"],
  ["beach\" is rejected — not to be difficult", "beach\" is rejected, not to be difficult"],
  ["in one pass — we already read", "in one pass. We already read"],
  ["listings appear here — the shortlist to contact first", "listings appear here, the shortlist to contact first"],
  ["Add a listing — free", "Add a listing, free"],
  ["or investment advice — coastal-zone rules", "or investment advice. Coastal-zone rules"],
  ["${esc(p.name)} — ${esc(p.loc)}", "${esc(p.name)}, ${esc(p.loc)}"],
  ["published by ${esc(p.src)} — the original listing has the full gallery", "published by ${esc(p.src)}. The original listing has the full gallery"],
  ["Illustration, not a photograph — the seller has published no image", "Illustration, not a photograph. The seller has published no image"],
  ["and your residency — a local lawyer", "and your residency. A local lawyer"],
  ["${esc(p.roi.src)} — not verified by this marketplace", "${esc(p.roi.src)}, not verified by this marketplace"],
  ["your arithmetic — this marketplace publishes no rental", "your arithmetic. This marketplace publishes no rental"],
  ["Facilities — ${p.facN}, by category", "Facilities: ${p.facN}, by category"],
  ["(July 2026), in full — nine categories", "(July 2026), in full: nine categories"],
  ["Facilities — ${p.facN} named on the listing", "Facilities: ${p.facN} named on the listing"],
  ["<b>${money(x.usd)}</b> — ${esc(x.name)}", "<b>${money(x.usd)}</b>, ${esc(x.name)}"],
  ["is pulled, not hidden — and it shows up", "is pulled, not hidden, and it shows up"],
  ["<b>${money(cheapest)}</b> — beat it", "<b>${money(cheapest)}</b>. Beat it"],
  ["de frente para o mar” — feet in the sand", "de frente para o mar”, feet in the sand"],
  ["the seller's own words — in any language — that say", "the seller's own words, in any language, that say"],
  ["get more views — buyers filter on this", "get more views. Buyers filter on this"],
  ["in your panel either way — and if it's rejected", "in your panel either way, and if it's rejected"],
  ["what is being sold — freehold, leasehold", "what is being sold: freehold, leasehold"],
  ["matching it appears — which, in the", "matching it appears, which, in the"],
  ["in the browser tab — no account is created", "in the browser tab. No account is created"],
  ["You are offline — photos and source links", "You are offline. Photos and source links"],
  ["to non-residents at all — check before you count", "to non-residents at all. Check before you count"],
  ["OnlyBeachfrontHomes — the marketplace for beachfront property only", "OnlyBeachfrontHomes: the marketplace for beachfront property only"],
  ["from $34,500 — OnlyBeachfrontHomes", "from $34,500 | OnlyBeachfrontHomes"],
  ["Thanks — flagged for review", "Thanks, flagged for review"],
  ["Facilities on site — tick everything that applies", "Facilities on site, tick everything that applies"],
  ["Tenure — what exactly is being sold?", "Tenure: what exactly is being sold?"],
  ["Submitted by the seller — the verification team confirms", "Submitted by the seller. The verification team confirms"],
  ["Submitted — and it's the cheapest on the marke", "Submitted, and it's the cheapest on the marke"],
  ["`${p.name} — ${p.facN} facilities`", "`${p.name}: ${p.facN} facilities`"],
];
for (const [from, to] of NO_DASH) {
  if (app.includes(from)) { app = app.split(from).join(to); continue }
  /* The sentence may have been fixed in the template itself since this list
     was written, and then there is nothing left to do and nothing wrong. The
     refusal is for the other case: neither the dashed sentence nor the fixed
     one is in the template any more, which means the pass is now aimed at
     words that do not exist and a real em dash could walk straight past it.
     This cost a day's deploys on 23 November: the template was corrected in
     one commit, the list still demanded the old wording, and every build
     after it refused. */
  if (app.includes(to)) continue;
  console.error(`the no-em-dash pass no longer matches: ${from.slice(0, 48)}`);
  process.exit(1);
}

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
for (const d of ["home", "country", "region", "price", "type", "compare", "es", "admin", "countries", "costs", "ownership", "faq", "beachfront-criteria", "rejected", "press", "about", "methodology", "changelog", "for-agencies", "submit", "contact", "how-we-make-money", "map", "coverage", "reports", "glossary", "how-to-check-a-beachfront-claim", "claim-check", "questions-to-ask-an-agent", "price-per-metre-of-beach", "rock-shore-or-sand", "recently-added", "data", "sitemap", "cheapest-beachfront-by-country", "price-watch", "beachfront-index", "budget", ".well-known"]) {
  fs.rmSync(path.join(root, "public", d), { recursive: true, force: true });
}

const ctx = generate({ root, INVENTORY, COSTS, OWN_RULES, REJECTED, LINK, PRICES, RISK, COORDS });
Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES, RISK, RETIRED });
generateContent(ctx);
generateEs(ctx);
/* Pages that carry code rather than prose, in both languages. After the
   Spanish section, because the Spanish ones read their menu back from it. */
generateExtraPages(ctx);
generateExtras2(ctx);
const sm = generateExtras(ctx);

const esPages = ctx.out.filter(o => o.loc.startsWith("/es/")).length;
const listingPages = ctx.out.filter(o => o.loc.startsWith("/home/")).length;
console.log(`static pages: ${ctx.out.length} in the sitemap (${listingPages} listings, ${ctx.out.length - listingPages} index and written pages)`);
console.log(`spanish: ${esPages} pages under /es/ with hreflang both ways`);
console.log(`feeds: /listings.json, /feed.xml · sitemaps: ${sm.homes} + ${sm.pages}`);
