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

/* The application ships the inventory as a literal, so the same two edits have
   to be applied to the text that gets embedded, not only to the array we build
   the pages from. Otherwise the pages and the search would disagree. */
let dataOut = data;
if (dropped || Object.keys(OVERRIDES).length) {
  const head0 = "const INVENTORY = ";
  const i0 = data.indexOf(head0);
  const nextConst = data.indexOf("\nconst ", i0 + head0.length);
  const close0 = data.lastIndexOf("];", nextConst > -1 ? nextConst : data.length);
  if (i0 < 0 || close0 < 0) { console.error("cannot find the INVENTORY array in src/data.js"); process.exit(1) }
  dataOut = data.slice(0, i0 + head0.length) + "[\n" +
    INVENTORY.map(p => JSON.stringify(p)).join(",\n") + "\n" + data.slice(close0);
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
  const mapBtn = '<a class="btno sm" href="/map/" style="text-decoration:none">◉ Map</a>';
  if (app.includes(mapBtn) && !app.includes('href="/es/" style')) {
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

fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.writeFileSync(path.join(root, "public/index.html"), app);
console.log(`built public/index.html — ${(app.length / 1024).toFixed(0)} KB`);
console.log(`head: ${n} listings · ${c} countries · from ${price}`);

/* ── 2. every static page ──
   The generated tree is wiped first. A listing that comes out of the inventory
   has to stop having a page, and a stale page left behind from an earlier build
   is exactly how an index starts lying. public/img is the source and stays. */
for (const d of ["home", "country", "region", "price", "type", "compare", "es", "admin", "countries", "costs", "ownership", "faq", "beachfront-criteria", "rejected", "press", "about", "methodology", "changelog", "for-agencies", "submit", "contact", "how-we-make-money", "map", "coverage", "reports"]) {
  fs.rmSync(path.join(root, "public", d), { recursive: true, force: true });
}

const ctx = generate({ root, INVENTORY, COSTS, OWN_RULES, REJECTED, LINK, PRICES, RISK });
Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES, RISK, RETIRED });
generateContent(ctx);
generateEs(ctx);
const sm = generateExtras(ctx);

const esPages = ctx.out.filter(o => o.loc.startsWith("/es/")).length;
const listingPages = ctx.out.filter(o => o.loc.startsWith("/home/")).length;
console.log(`static pages: ${ctx.out.length} in the sitemap (${listingPages} listings, ${ctx.out.length - listingPages} index and written pages)`);
console.log(`spanish: ${esPages} pages under /es/ with hreflang both ways`);
console.log(`feeds: /listings.json, /feed.xml · sitemaps: ${sm.homes} + ${sm.pages}`);
