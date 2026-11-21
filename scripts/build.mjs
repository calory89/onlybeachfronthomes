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
const PRICES = readJSON("data/prices.json") || {};
const COORDS = fs.existsSync(path.join(root, "src/coords.json"))
  ? JSON.parse(fs.readFileSync(path.join(root, "src/coords.json"), "utf8"))
  : { byId: {}, queries: {} };

const n = INVENTORY.length;
const c = new Set(INVENTORY.map(p => p.country)).size;
const cheap = Math.min(...INVENTORY.map(p => p.usd));
const price = "$" + cheap.toLocaleString("en-US");

/* ── 1. the application ── */
let app = tmpl.replace("/*__DATA__*/", () => data);
{
  const headEnd = app.indexOf("</head>");
  if (headEnd < 0) { console.error("no </head> in the build"); process.exit(1); }
  const head = app.slice(0, headEnd)
    .replace(/\b\d{1,4}(?= (?:listings|beachfront homes|homes|properties)\b)/g, String(n))
    .replace(/\b\d{1,3}(?= countries\b)/g, String(c))
    .replace(/from \$[\d,]+/g, "from " + price);
  app = head + app.slice(headEnd);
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

/* ── 2. every static page ── */
const ctx = generate({ root, INVENTORY, COSTS, OWN_RULES, REJECTED, LINK, PRICES });
Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES });
generateContent(ctx);
const sm = generateExtras(ctx);

const listingPages = ctx.out.filter(o => o.loc.startsWith("/home/")).length;
console.log(`static pages: ${ctx.out.length} in the sitemap (${listingPages} listings, ${ctx.out.length - listingPages} index and written pages)`);
console.log(`feeds: /listings.json, /feed.xml · sitemaps: ${sm.homes} + ${sm.pages}`);
