/* Refuses to publish a build that repeats a mistake we have already made in production. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { slug } from "./lib.mjs";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "public/index.html");
const html = fs.readFileSync(file, "utf8");
const fail = [];
const warn = [];

/* 1 — our own domain must never be glued in front of a template value.
      This is what broke every outbound seller link and every photo in 2026. */
const glued = [...new Set(html.match(/onlybeachfronthomes\.com\/\$\{[^}]*\}/g) || [])];
if (glued.length) fail.push(`our domain is prefixed to template values: ${glued.join(", ")}`);

/* 2 — every image the page asks for has to exist in public/ */
const refs = [...new Set(html.match(/img\/[A-Za-z0-9_@-]+\.(?:webp|avif|jpg|jpeg|png)/g) || [])];
const missing = refs.filter(r => !fs.existsSync(path.join(root, "public", r)));
if (missing.length) fail.push(`${missing.length} image(s) referenced but not in public/: ${missing.slice(0, 5).join(", ")}`);
if (!refs.length) warn.push("no images referenced at all — is that right?");

/* 3 — the inline script has to parse */
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach((s, i) => {
  if (!s.trim()) return;
  if (/application\/ld\+json/.test(html.slice(Math.max(0, html.indexOf(s) - 120), html.indexOf(s)))) {
    try { JSON.parse(s) } catch (e) { fail.push(`JSON-LD block ${i} is not valid JSON: ${e.message}`) }
    return;
  }
  try { new vm.Script(s) } catch (e) { fail.push(`inline script ${i} does not parse: ${e.message}`) }
});

/* 4 — the inventory still has to obey the marketplace's own rules.

      From 23 November 2026 the page does not carry the inventory: it carries
      the screenful the first paint needs and fetches public/inventory.json
      for the rest. So "the inventory" here is that file, and the literal left
      in the page is only the seed. Every rule below is about the whole
      inventory and reads INV; the page-weight budget further down is the one
      thing that cares how much of it is inline. */
const invMatch = html.match(/const INVENTORY = (\[[\s\S]*?\]);\n/);
const metaMatch = html.match(/const INVENTORY_META = (\{[^\n]*?\});\n/);
const SEED = invMatch ? JSON.parse(invMatch[1]) : [];
const invFile = path.join(root, "public/inventory.json");
let INV = SEED;
if (!invMatch) fail.push("INVENTORY not found in the build");
else if (!metaMatch) fail.push("INVENTORY_META not found in the build, so the page cannot fetch the rest of the inventory");
else if (!fs.existsSync(invFile)) fail.push("public/inventory.json was not written, so the page would load a seed and nothing else");
else {
  const meta = JSON.parse(metaMatch[1]);
  const raw = fs.readFileSync(invFile, "utf8");
  try { INV = JSON.parse(raw) } catch (e) { fail.push("public/inventory.json is not valid JSON: " + e.message); INV = SEED }
  if (INV.length !== meta.n) fail.push(`INVENTORY_META says ${meta.n} listings, inventory.json holds ${INV.length}`);
  /* The address carries the file's own hash, so a reader can never be served
     an index.html and an inventory that do not belong together. */
  const want = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 10);
  if (meta.url !== "/inv/" + want + ".json") fail.push(`the page asks for ${meta.url}, which is not this inventory.json (/inv/${want}.json)`);
  else { const hf = path.join(root, "public", meta.url); if (!fs.existsSync(hf) || fs.readFileSync(hf, "utf8") !== raw) fail.push(`${meta.url} is missing or differs from public/inventory.json`) }
  const have = new Set(INV.map(p => p.id));
  const orphan = SEED.filter(p => !have.has(p.id));
  if (orphan.length) fail.push(`${orphan.length} seeded listing(s) are not in inventory.json: ${orphan.slice(0, 3).map(p => p.id).join(", ")}`);
  if (!SEED.length) fail.push("no listing is inline, so the page paints nothing before the fetch returns");
  /* Check 2 below reads the page's own text, which used to name every photo
     in the inventory and now names a screenful. The rest are in the file, so
     they are checked here instead. */
  const noImgFile = INV.filter(p => p.img && !fs.existsSync(path.join(root, "public", p.img)));
  if (noImgFile.length) fail.push(`${noImgFile.length} inventory photo(s) are not in public/: ${noImgFile.slice(0, 3).map(p => p.img).join(", ")}`);
  if (SEED.length > 60) warn.push(`${SEED.length} listings inline, which is more than a screenful`);
}
{
  const inv = INV;
  const cheapest = Math.min(...inv.map(p => p.usd));
  const lbr = inv.find(p => /Luxury Beach Residence/i.test(p.name));
  if (!lbr) fail.push("Luxury Beach Residence is not in the inventory");
  else if (lbr.usd !== cheapest) fail.push(`LBR at $${lbr.usd} is not the cheapest listing ($${cheapest})`);
  const noPhoto = inv.filter(p => !p.img);
  if (noPhoto.length) fail.push(`${noPhoto.length} listing(s) with no photo: ${noPhoto.slice(0, 3).map(p => p.name).join(", ")}`);
  const badUrl = inv.filter(p => !/^https?:\/\//.test(p.url || ""));
  if (badUrl.length) fail.push(`${badUrl.length} listing(s) without a real external link`);
  const dupes = Object.entries(inv.reduce((a, p) => ((a[p.url] = (a[p.url] || 0) + 1), a), {})).filter(([, n]) => n > 1);
  if (dupes.length) warn.push(`${dupes.length} duplicate source URL(s)`);
  /* 4c — data sanity on every listing, added 22 November 2026 after a batch of
        150 went in at once: a price typo, an evidence field left empty or a
        pin in the ocean at 0,0 would otherwise publish silently. */
  const insane = inv.filter(p => !(p.usd >= 10000 && p.usd <= 100000000));
  if (insane.length) fail.push(`${insane.length} listing(s) priced outside $10k to $100m: ${insane.slice(0, 3).map(p => p.id + " " + p.usd).join(", ")}`);
  const noEvid = inv.filter(p => !p.evid || p.evid.replace(/[“”"\s]/g, "").length < 12);
  if (noEvid.length) fail.push(`${noEvid.length} listing(s) without a usable evidence quote: ${noEvid.slice(0, 3).map(p => p.id).join(", ")}`);
  const noCountry = inv.filter(p => !p.country || !p.flag || !p.region || !p.loc);
  if (noCountry.length) fail.push(`${noCountry.length} listing(s) missing country, flag, region or location`);
  const future = inv.filter(p => p.added && Date.parse(p.added) > Date.now() + 864e5);
  if (future.length) fail.push(`${future.length} listing(s) dated in the future: ${future.slice(0, 3).map(p => p.id + " " + p.added).join(", ")}`);
  const badDate = inv.filter(p => p.added && !/^\d{4}-\d{2}-\d{2}$/.test(p.added));
  if (badDate.length) fail.push(`${badDate.length} listing(s) with an added date that is not YYYY-MM-DD`);
  const ids = inv.map(p => p.id), dupId = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dupId.length) fail.push(`duplicate listing ids: ${[...new Set(dupId)].slice(0, 5).join(", ")}`);
  const dash = inv.filter(p => p.id >= 300 && /—/.test(p.name + p.loc + (p.note || "")));
  if (dash.length) fail.push(`${dash.length} new listing(s) with an em dash in the copy: ${dash.slice(0, 3).map(p => p.id).join(", ")}`);
  /* a pin far from every other pin of its country is usually a portal that
     put the listing at a province centroid or in the wrong country.
     Measured against the nearest other listing in the same country, not
     against the country's middle: an Azores flat is 1,600 km from the middle
     of Portugal and 300 metres from the next Azores flat, and it was the
     middle that made it look wrong. That is also why this no longer needs a
     list of countries to skip. */
  try {
    const C = JSON.parse(fs.readFileSync(path.join(root, "src/coords.json"), "utf8")).byId || {};
    const byC = {};
    inv.forEach(p => { const c = C[p.id] || C[String(p.id)]; if (c) (byC[p.country] = byC[p.country] || []).push([p, c]); });
    const med = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
    const far = [];
    /* Pins someone has opened and found right, with the reason, so the warning
       stays useful for the next one instead of repeating a settled case. */
    const PIN_READ = {
      154: "Kuala Penyu is in Sabah, on Borneo; the pin is the town the seller names (5.44 N, 115.49 E), and the other Malaysian listings are on the peninsula",
    };
    const apart = (a, b) => Math.hypot((a.lat - b.lat) * 111,
      (((a.lon - b.lon + 540) % 360) - 180) * 111 * Math.cos(a.lat * Math.PI / 180));
    for (const [k, l] of Object.entries(byC)) {
      if (l.length < 3) continue;
      /* and measured against how spread out that country's listings already
         are. Australia has four, over a coast 35,000 km long, and every one of
         them is a thousand kilometres from the next: that is Australia, not a
         mistake. A country whose listings sit two kilometres apart has a
         problem when one of them is eight hundred. */
      const nn = l.map(([p, c]) => {
        let nearest = Infinity;
        l.forEach(([q, d]) => { if (q.id !== p.id) nearest = Math.min(nearest, apart(c, d)) });
        return [p, nearest];
      });
      const typical = med(nn.map(x => x[1]).filter(Number.isFinite)) || 0;
      const limit = Math.max(800, typical * 25);
      nn.forEach(([p, nearest]) => {
        if (nearest > limit && !PIN_READ[p.id]) far.push(`${p.id} (${k}, ${Math.round(nearest)} km from the nearest other listing there, where the usual gap is ${Math.round(typical)} km)`);
      });
      l.forEach(([p, c]) => { if (Math.abs(c.lat) < 0.01 && Math.abs(c.lon) < 0.01) far.push(`${p.id} at 0,0`); });
    }
    if (far.length) warn.push(`pins far from the rest of their country: ${far.slice(0, 6).join(", ")}`);
  } catch (e) { warn.push("coordinate sanity check could not run: " + e.message) }
  const longName = inv.filter(p => p.name.length > 110);
  if (longName.length) warn.push(`${longName.length} listing name(s) longer than 110 characters`);
  console.log(`inventory: ${inv.length} listings · ${new Set(inv.map(p => p.country)).size} countries · from $${cheapest.toLocaleString("en-US")}`);
}

/* 4c — the evidence is the product. A listing whose quote does not actually
      place the property at the water is the one failure this index cannot
      survive, so the build refuses an empty one and warns on a weak one. */
if (invMatch) {
  const inv2 = JSON.parse(invMatch[1]);
  const BOUNDARY = /(on the (?:beach|sand|shore|water)|direct (?:beach|sea|private beach) access|first-line|beach[ -]?front|ocean[ -]?front|sea[ -]?front|water[ -]?front|direct[a-z,]*\s+(?:and\s+)?(?:exclusive\s+)?(?:private\s+)?access|direct(?:ly)? (?:on|onto)|access to the (?:beach|sea|shore|water)|first (?:line|row)|front ?line|1st line|absolute beach|private beach|own beach|edge of the (?:sea|water)|water'?s edge|beside the (?:sea|mediterranean|ocean)|opens onto the|gate (?:to|onto|leads)|steps (?:lead|descend|down) to the (?:beach|sea)|stretches from .{0,40}to .{0,30}(?:beach|sea|shore)|pie de playa|primera l\u00ednea|p[\u00e9e] na areia|frente total ao mar|fronte mare|sulla spiaggia|prima linie|malul mării|pe plaj[ăa]|primul r[âa]nd la mare|acesso dire[ct]{1,2}o[^.]{0,4}(?:praia|areia|mar)|primeir[ao]s? linha de (?:mar|praia|costa)|pierwsz\S* lini\S*|lini\S* brzegow\S*|bezpo\S*rednio przy pla\S*|przy samej pla\S*|nad samym morzem|bezpo\S*rednio nad morzem|wej\S*cie na pla\S*|wyj\S*cie na pla\S*|direct pe plaj|acces direct la plaj|първа линия|на брега на морето|на плажа|primeira linha|1ª linha|frente ?(?:ao |de )?mar|em frente [àa] praia|denize s[\u0131i]f[\u0131i]r|pieds dans l'eau|prvi red|f\u00f8rste r\u00e6kke|forste raekke|direkt am strand|aan het strand|pied dans l|in front of the (?:beach|sea)|on the golden sand|(?:sea|beach) frontage|metres frontage|met(?:re|er)s of seaside|beira mar|hemen \u00f6n\u00fcnde|next to the sandy beach|\u043f\u0435\u0440\u0432\u043e\u0439 \u043b\u0438\u043d\u0438\u0438|strandlinje|helt nede ved sj\u00f8en|egen sandstrand|on [A-Z][a-z]+ beach|straight to the (?:soft )?(?:white )?sands?)/i;
  const BETWEEN = /(promenade|boardwalk|coastal path|cycle path|coastal road|main road|railway|seawall|malec\u00f3n|paseo mar\u00edtimo)/i;
  const thin = inv2.filter(p => (p.evid || "").trim().length < 20);
  if (thin.length) fail.push(`${thin.length} listing(s) have no usable evidence quote: ${thin.map(p => p.id).join(", ")}`);
  const noBoundary = inv2.filter(p => !BOUNDARY.test(p.evid || ""));
  if (noBoundary.length) warn.push(`${noBoundary.length} listing(s) quote no phrase that places the property at the water: ${noBoundary.map(p => p.id).join(", ")}`);
  const between = inv2.filter(p => BETWEEN.test(p.evid || "") && !BETWEEN.test(p.note || ""));
  if (between.length) warn.push(`${between.length} listing(s) name a promenade, path or road in the evidence without a caveat explaining which side it is on: ${between.map(p => p.id).join(", ")}`);
}

/* 4b — anything paid for has to say so. If a listing is marked featured and
      carries no disclosure, the build stops: an unlabelled paid placement is
      the one thing that would make the rest of this index worthless. */
if (invMatch) {
  const inv0 = JSON.parse(invMatch[1]);
  const paid = inv0.filter(p => p.featured);
  const undisclosed = paid.filter(p => !p.paid_disclosure);
  if (undisclosed.length) fail.push(`${undisclosed.length} featured listing(s) carry no paid_disclosure: ${undisclosed.slice(0, 3).map(p => p.name).join(", ")}`);
  if (paid.length) console.log(`featured: ${paid.length} paid placement(s), all disclosed`);
}

/* 5 — Cloudflare Pages refuses any single file over 25 MiB */
for (const f of fs.readdirSync(path.join(root, "public"), { recursive: true })) {
  const p = path.join(root, "public", f);
  if (fs.statSync(p).isFile() && fs.statSync(p).size > 25 * 1024 * 1024) fail.push(`${f} is over 25 MiB — Cloudflare Pages would reject the whole deploy`);
}

warn.forEach(w => console.log("warning: " + w));
if (fail.length) { console.error("\nBUILD REFUSED:"); fail.forEach(f => console.error("  ✗ " + f)); process.exit(1); }
console.log(`checks passed — ${refs.length} images, ${(html.length / 1024).toFixed(0)} KB`);

/* 6 — the counts in <head> must match the inventory. Google reads these, and
      they were stale for three months without anyone noticing. */
{
  const head = html.slice(0, html.indexOf("</head>"));
  {
    const inv = INV;
    const n = inv.length, c = new Set(inv.map(p => p.country)).size;
    const badN = [...new Set(head.match(/\b\d{1,4} (?:listings|beachfront homes|homes|properties)\b/g) || [])]
      .filter(s => parseInt(s, 10) !== n);
    const badC = [...new Set(head.match(/\b\d{1,3} countries\b/g) || [])]
      .filter(s => parseInt(s, 10) !== c);
    if (badN.length || badC.length) {
      console.error("\nBUILD REFUSED:");
      console.error(`  ✗ <head> says ${[...badN, ...badC].join(", ")} but the inventory is ${n} listings in ${c} countries`);
      process.exit(1);
    }
    console.log(`head matches the inventory: ${n} listings · ${c} countries`);
  }
}

/* ────────────────────────────────────────────────────────────
   7 to 12 — the static pages. From 22 November 2026 the site is not one
   page any more: there is a page per listing, country, region, price band
   and type. These refusals are what keep several hundred pages honest. */
{
  const pub = path.join(root, "public");
  const fail2 = [];
  const pages = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".html")) pages.push(p);
    }
  })(pub);

  /* 7 — no unsubstituted placeholder may reach a visitor */
  for (const f of pages) {
    const h = fs.readFileSync(f, "utf8");
    const left = h.match(/\{\{[A-Z_]+\}\}/g);
    if (left) fail2.push(`${f.replace(pub, "")} still has ${[...new Set(left)].join(", ")}`);
  }

  /* 7b — the quality gates that 549 pages make impossible to eyeball.
     Each one of these is a mistake we could otherwise ship to every page at
     once and not notice for months, which is exactly what happened to the
     head counts. A warning is for something a human should look at; a
     refusal is for something no visitor should ever see. */
  {
    const titles = new Map(), descs = new Map();
    const rel = f => f.replace(pub, "") || "/";
    for (const f of pages) {
      const h = fs.readFileSync(f, "utf8");
      const where = rel(f);
      const noindex = /name="robots" content="noindex/.test(h);

      /* leaked values: the quiet ones. "undefined" in a sentence is the kind
         of thing a reader notices and we do not. */
      const leak = h.match(/>\s*(undefined|null|NaN|\[object Object\])\s*</g);
      if (leak) fail2.push(`${where} renders ${[...new Set(leak.map(x => x.replace(/[><\s]/g, "")))].join(", ")}`);
      if (/\$\{[a-zA-Z_.]/.test(h.replace(/<script[\s\S]*?<\/script>/g, ""))) fail2.push(`${where} has an unevaluated template expression in its markup`);

      /* structure */
      /* The application at / used to put its h1 outside <main>; it does not
         any more, so it is held to the same standard as every other page. */
      const isApp = false;
      /* Markup inside a script is a string, not a heading or an image, so it
         is stripped before anything here looks at structure. */
      const noJs = x => x.replace(/<script[\s\S]*?<\/script>/g, "");
      const main = noJs(isApp ? h.replace(/<footer[\s\S]*?<\/footer>/g, "") : (h.match(/<main\b[\s\S]*?<\/main>/) || [h])[0]);
      const h1 = main.match(/<h1[\s>]/g) || [];
      if (h1.length !== 1) fail2.push(`${where} has ${h1.length} <h1> elements, it needs exactly one`);
      const levels = isApp ? [] : [...main.matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]);
      for (let i = 1; i < levels.length; i++) {
        if (levels[i] - levels[i - 1] > 1) {
          fail2.push(`${where} jumps from h${levels[i - 1]} to h${levels[i]}, which breaks the outline for a screen reader`);
          break;
        }
      }

      /* images: an image with no alt is invisible to anyone not looking at it */
      for (const tag of noJs(h).match(/<img\b[^>]*>/g) || []) {
        if (/aria-hidden="true"/.test(tag)) continue;
        /* alt="" is the correct markup for a decorative image, so only a
           missing attribute is a fault. */
        if (!/\salt="/.test(tag)) fail2.push(`${where} has an <img> with no alt attribute`);
      }

      /* head */
      const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1];
      const d = (h.match(/<meta name="description" content="([^"]*)"/) || [])[1];
      if (!t) fail2.push(`${where} has no <title>`);
      if (!d) fail2.push(`${where} has no meta description`);
      if (!/<html lang="[a-z]{2}"/.test(h)) fail2.push(`${where} has no lang on <html>`);
      const canon = (h.match(/<link rel="canonical" href="([^"]*)"/) || [])[1];
      if (!canon) fail2.push(`${where} has no canonical`);
      else if (!canon.startsWith("https://onlybeachfronthomes.com")) fail2.push(`${where} has a canonical that is not absolute: ${canon}`);
      if (t && d && !noindex) {
        if (t.length > 75) warn.push(`title is ${t.length} characters on ${where}, Google will cut it`);
        if (d.length < 50 || d.length > 185) warn.push(`meta description is ${d.length} characters on ${where}`);
        if (titles.has(t)) fail2.push(`${where} and ${titles.get(t)} share the title "${t.slice(0, 60)}"`);
        else titles.set(t, where);
        if (descs.has(d)) fail2.push(`${where} and ${descs.get(d)} share a meta description`);
        else descs.set(d, where);
      }

      /* an outbound link without noopener hands the seller's page a handle on
         ours. Every one of these points at a stranger's site. */
      for (const tag of noJs(h).match(/<a\b[^>]*target="_blank"[^>]*>/g) || []) {
        if (!/rel="[^"]*noopener/.test(tag)) fail2.push(`${where} opens a new tab without rel=noopener`);
      }
    }

    /* every structured-data block on every page has to parse. One malformed
       one and Google drops the lot for that page, silently. */
    for (const f of pages) {
      const h = fs.readFileSync(f, "utf8");
      const where = rel(f);
      for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        try { JSON.parse(m[1]) } catch (e) { fail2.push(`${where} has JSON-LD that does not parse: ${e.message}`) }
      }
      /* a page served over https that pulls a resource over http is a mixed
         content warning in every browser */
      const insecure = [...h.matchAll(/(?:src|href)="(http:\/\/[^"]+)"/g)].map(m => m[1]);
      if (insecure.length) fail2.push(`${where} loads ${insecure.length} resource(s) over http: ${insecure[0]}`);
      /* a doubled slash in a path is a different URL to a crawler */
      if (/(?:src|href)="\/\//.test(h.replace(/<script[\s\S]*?<\/script>/g, ""))) fail2.push(`${where} has a link beginning //`);
    }

    /* sitemap dates have to be dates */
    for (const sm of ["sitemap-homes.xml", "sitemap-pages.xml", "sitemap-es.xml"]) {
      const f = path.join(pub, sm);
      if (!fs.existsSync(f)) continue;
      const bad = [...fs.readFileSync(f, "utf8").matchAll(/<lastmod>([^<]*)<\/lastmod>/g)]
        .map(m => m[1]).filter(d => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)));
      if (bad.length) fail2.push(`${sm} has ${bad.length} invalid lastmod value(s): ${bad[0]}`);
    }

    /* the files the pages promise */
    for (const [f, kind] of [["site.webmanifest", "json"], ["listings.json", "json"], ["map.json", "json"], ["opensearch.xml", "xml"], ["humans.txt", "txt"], ["rejected.csv", "txt"], [".well-known/security.txt", "txt"]]) {
      const full = path.join(pub, f);
      if (!fs.existsSync(full)) { fail2.push(`${f} was not written, but pages link to it`); continue }
      if (kind === "json") { try { JSON.parse(fs.readFileSync(full, "utf8")) } catch (e) { fail2.push(`${f} is not valid JSON: ${e.message}`) } }
      if (kind === "xml" && !/^<\?xml/.test(fs.readFileSync(full, "utf8"))) fail2.push(`${f} is not XML`);
    }
  }

  /* 8 — every internal link has to resolve to a file we actually wrote */
  const broken = new Map();
  for (const f of pages) {
    const h = fs.readFileSync(f, "utf8");
    for (const m of h.matchAll(/href="(\/[^"#?]*)/g)) {
      const u = m[1];
      if (u.startsWith("/api/")) continue;
      const t = u.endsWith("/") ? path.join(pub, u, "index.html") : path.join(pub, u);
      if (!fs.existsSync(t)) broken.set(u, (broken.get(u) || 0) + 1);
    }
  }
  if (broken.size) fail2.push(`${broken.size} internal link(s) go nowhere: ${[...broken.keys()].slice(0, 6).join(", ")}`);

  /* 8b — every image any page asks for, including the @480 variants the card
      grids use, has to exist. The application computes those paths at runtime
      so they never appear as literal strings in index.html; the static pages
      name them outright, which is what makes this check possible at all. */
  {
    const want = new Set();
    for (const f of pages) {
      const h = fs.readFileSync(f, "utf8");
      for (const m of h.matchAll(/\/(img\/[A-Za-z0-9_@-]+\.(?:webp|avif|jpg|jpeg|png))/g)) want.add(m[1]);
    }
    const gone = [...want].filter(r => !fs.existsSync(path.join(pub, r)));
    if (gone.length) fail2.push(`${gone.length} image(s) referenced by a page but missing: ${gone.slice(0, 4).join(", ")}`);
    const variants = [...want].filter(r => r.includes("@480"));
    if (variants.length < 100) fail2.push(`only ${variants.length} small image variants are referenced: the card grids are serving full-size photos to phones`);
    console.log(`images: ${want.size} referenced across the pages, ${variants.length} of them small variants`);
  }

  /* 8d — SEO floor for every indexable page, present and future. A page
      without a canonical, a title, a description, exactly one h1, an og:image
      or any structured data refuses the build; long titles, short pages and
      pages almost nothing links to are reported as warnings. */
  {
    const bad = [], longT = [], thin = [], inl = new Map(), idx = [];
    for (const f of pages) {
      const h = fs.readFileSync(f, "utf8");
      const rel = f.replace(pub, "").replace(/index\.html$/, "");
      for (const m of h.matchAll(/href="(\/[^"#?]*)"/g)) inl.set(m[1], (inl.get(m[1]) || 0) + 1);
      if (/name="robots" content="noindex/.test(h) || rel.startsWith("/admin")) continue;
      idx.push(rel);
      const miss = [];
      if (!/<link rel="canonical" href="/.test(h)) miss.push("canonical");
      if (!/<title>[^<]{10,}<\/title>/.test(h)) miss.push("title");
      if (!/<meta name="description" content="[^"]{50,}"/.test(h)) miss.push("description");
      if ((h.match(/<h1[\s>]/g) || []).length !== 1) miss.push("one h1");
      if (!/property="og:image"/.test(h)) miss.push("og:image");
      if (!/application\/ld\+json/.test(h)) miss.push("JSON-LD");
      if (miss.length) bad.push(`${rel} (${miss.join(", ")})`);
      const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
      if (t.replace(/&amp;/g, "&").length > 70) longT.push(rel);
      const main = (h.match(/<main[\s\S]*?<\/main>/) || [""])[0];
      if (main.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length < 150) thin.push(rel);
    }
    if (bad.length) fail2.push(`${bad.length} indexable page(s) miss an SEO basic: ${bad.slice(0, 4).join("; ")}${bad.length > 4 ? " and more" : ""}`);
    const weak = idx.filter(u => u !== "/" && (inl.get(u) || 0) < 2);
    if (process.env.SEO_LIST) console.log("thin:", thin.join(" "), "long:", longT.join(" "));
    console.log(`seo: ${idx.length} indexable pages; ${longT.length} titles over 70 characters, ${thin.length} under 150 words, ${weak.length} linked from fewer than two pages`);
    if (weak.length) console.log(`  weakly linked: ${weak.slice(0, 6).join(", ")}${weak.length > 6 ? " and more" : ""}`);
  }

  /* 8c — hreflang has to be true in both directions. A page that claims a
      Spanish twin which does not exist, or whose twin does not point back,
      is worse than no hreflang at all. */
  {
    const alts = new Map();
    for (const f of pages) {
      const h = fs.readFileSync(f, "utf8");
      const self = (h.match(/<link rel="canonical" href="https:\/\/onlybeachfronthomes\.com([^"]*)"/) || [])[1];
      const found = [...h.matchAll(/<link rel="alternate" hreflang="([a-z-]+)" href="https:\/\/onlybeachfronthomes\.com([^"]*)"/g)]
        .filter(m => m[1] !== "x-default").map(m => m[2]);
      if (self && found.length) alts.set(self, found);
    }
    const sins = [];
    for (const [self, twins] of alts) {
      for (const t of twins) {
        const file = t.endsWith("/") ? path.join(pub, t, "index.html") : path.join(pub, t);
        if (!fs.existsSync(file)) { sins.push(`${self} claims ${t}, which does not exist`); continue }
        if (t !== self && !(alts.get(t) || []).includes(self)) sins.push(`${t} does not point back at ${self}`);
      }
    }
    if (sins.length) fail2.push(`hreflang is not reciprocal: ${sins.slice(0, 4).join("; ")}${sins.length > 4 ? ` and ${sins.length - 4} more` : ""}`);
    console.log(`hreflang: ${alts.size} pages declare a twin, all reciprocal`);
  }

  /* 8d — a Spanish page that is really an English page ─────────────────
     Every page under /es/ is written in Spanish, except where a field came
     straight out of a data file and nobody had translated it yet. That is how
     a reader ends up on a Spanish listing whose caveat is in English. The
     seller's own quoted sentence is exempt, because it is evidence and stays
     in its own language; the giveaways below are only ever ours. A warning
     and not a refusal: the debt is real but it is not a broken page, and the
     number has to be able to go down one round at a time. */
  {
    const marks = [
      ["Lo que no hemos podido confirmar", /(Converted at|The map pin is the portal|publishes no location for the ad|per square metre it sits)/],
      ["Título y tenencia", /(Not stated on the listing|confirm with the agent|Freehold)/],
      ["¿Puede comprarla un extranjero?", /(No restriction|needs an Alien|Freehold for foreigners|Non-nationals)/],
      ['<div class="k">Tipo</div>', /^<div class="k">Tipo<\/div><div class="v">(Apartment|Studio apartment|House|Penthouse|Townhouse|Land|Condominium)\b/],
    ];
    let mixed = 0; const where = [];
    for (const f of pages) {
      if (!f.endsWith("index.html") || !f.slice(pub.length).startsWith(path.sep + "es" + path.sep)) continue;
      const h = fs.readFileSync(f, "utf8");
      for (const [section, rx] of marks) {
        const i = h.indexOf(section);
        if (i < 0) continue;
        if (rx.test(h.slice(i, i + 1200))) { mixed++; if (where.length < 3) where.push(f.slice(pub.length) + " (" + section + ")"); break }
      }
    }
    if (mixed) warn.push(`pages under /es/ still showing a field in English: ${mixed} (${where.join(", ")})`);
    console.log(`spanish side: ${mixed} page(s) under /es/ still show one of our own fields in English`);
  }

  /* 8e — a stated distance in the evidence ──────────────────────────────
     "a soli 30 metri dal mare", "10 metres from the beach", "less than 50
     meters from the beach": a seller who gives a distance has told us the
     building is not on the water, and a stated distance governs over every
     adjective on the page. Six published listings said so in their own quote
     until 23 November 2026, because nothing read the quote for it. A listing
     the index publishes anyway, with the reason in its note (1020: the
     distance is the building's own frontage), goes in DISTANCE_OK. A warning,
     because the judgement is a reader's, but it names the listing. */
  {
    const DISTANCE_OK = new Set([1020]);
    const rx = /\b\d+\s*(m|metres?|meters?|metri|metros|метра?|metrów|μέτρα)\b[^.;]{0,12}\b(from|to|dal(?:la)?|del(?:la)?|de(?: la)?|от|od|από)\s+(the\s+)?(sea|beach|shore|water|sand|mare|spiaggia|mar|playa|plaja|морето|плажа|morza|plaży|θάλασσα)/i;
    const hits = INV.filter(p => !DISTANCE_OK.has(p.id) && rx.test(String(p.evid || "") + " " + String(p.name || "")));
    if (hits.length) warn.push(`${hits.length} listing(s) whose own quote or name gives a distance to the water: ${hits.slice(0, 6).map(p => p.id).join(", ")}`);
    console.log(`distances: ${hits.length} published listing(s) state a distance to the water in their quote`);
  }
  /* 8f — a stated walk: "just steps from the beach", "a solo unos pasos",
     "la câțiva pași de mare". Same rule as a distance: a seller who measures
     the way to the sand in steps has told us there is a way to walk. Five
     published listings and one candidate said so until 23 November 2026. */
  {
    const WALK_OK = new Set([]);
    const rx = /\b(?:just |only |a few )?steps (?:from|away|to the)\b|c[âa]țiva pași|unos pasos|escasos pasos|pocos pasos|poucos passos|dois passos|pochi passi|няколко крачки/i;
    const hits = INV.filter(p => !WALK_OK.has(p.id) && rx.test(String(p.evid || "")));
    if (hits.length) warn.push(`${hits.length} listing(s) whose own quote measures the way to the water in steps: ${hits.slice(0, 6).map(p => p.id).join(", ")}`);
    console.log(`walks: ${hits.length} published listing(s) give a walk to the water in their quote`);
  }

  /* 8g — a road to cross: "basta con cruzar la calle para llegar a la
     playa", "just cross the road to the beach". A street between the
     building and the sand is a distance by another name. The best adverts
     say the opposite ("sin cruzar carreteras", "no road to cross", "without
     crossing the road"), so a match with a negation in the twenty characters
     before it does not count. Added 23 November 2026 after a Mojácar advert
     titled first line said the beach was across the street. */
  {
    const ROAD_OK = new Set([]);
    const rx = /(?:cruzar|cross(?:ing)?|atravessar|attraversare)\s+(?:la |the |a |una )?(?:calle|carretera|road|street|rua|estrada|strada)\b|across the (?:road|street)|al otro lado de la (?:calle|carretera)|dall'altra parte della strada/i;
    const neg = /\b(?:sin|no|without|sem|senza|nici|без)\b[^.]{0,20}$/i;
    const hits = INV.filter(p => {
      if (ROAD_OK.has(p.id)) return false;
      const t = String(p.evid || "");
      const m = rx.exec(t);
      return m && !neg.test(t.slice(Math.max(0, m.index - 24), m.index));
    });
    if (hits.length) warn.push(`${hits.length} listing(s) whose own quote puts a road between the building and the beach: ${hits.slice(0, 6).map(p => p.id).join(", ")}`);
    console.log(`roads: ${hits.length} published listing(s) put a road to cross between the building and the beach in their quote`);
  }

  /* 9 — every listing must have its own page, or it is invisible to search */
  {
    const inv2 = INV;
    /* the one the pages were written with, not a copy of it: a checker with
       its own idea of what an address looks like reports pages missing that
       are sitting right there */
    const sl = slug;
    const noPage = inv2.filter(p => !fs.existsSync(path.join(pub, "home", sl(p.country), `${sl(p.name)}-${p.id}`, "index.html")));
    if (noPage.length) fail2.push(`${noPage.length} listing(s) have no page of their own: ${noPage.slice(0, 3).map(p => p.name).join(", ")}`);
    if (pages.length < inv2.length) fail2.push(`only ${pages.length} pages for ${inv2.length} listings`);
  }

  /* 9b — two listings at the same coordinates with the same price are very
      probably the same property on two portals. A warning, not a refusal:
      genuine neighbours in one small development do happen. */
  {
    const cf = path.join(root, "src/coords.json");
    if (fs.existsSync(cf)) {
      const byId = (JSON.parse(fs.readFileSync(cf, "utf8")).byId) || {};
      const inv3 = INV;
      /* Pairs already opened and read side by side are not reported again.
         data/not-duplicates.json carries the finding for each one. That file
         is the other half of this check: a person reads a pair once and
         records what they found, and the photograph test below catches the
         pairs nobody has read yet. */
      const ndf = path.join(root, "data/not-duplicates.json");
      const cleared = new Set();
      if (fs.existsSync(ndf)) {
        for (const e of JSON.parse(fs.readFileSync(ndf, "utf8"))) {
          const [a, b] = e.pair; cleared.add(`${a}|${b}`); cleared.add(`${b}|${a}`);
        }
      }
      let clearedN = 0;
      const seen = new Map();
      const sus = [];
      /* Two listings at one pin for one price are worth a second look, and
         the second look is the photograph. One agency in Obzor had two flats
         of 110 and 113 square metres at the same asking price, which read as a
         duplicate until the pictures showed two different balconies. A pair
         whose photographs are the same file is the same home twice; a pair
         whose photographs differ is two homes, and saying so every build
         trains everybody to ignore the warning. */
      const photoOf = id => {
        const rec = inv3.find(x => x.id === id);
        const f = rec && rec.img ? path.join(pub, rec.img) : null;
        if (!f || !fs.existsSync(f)) return null;
        const b = fs.readFileSync(f);
        return crypto.createHash("sha1").update(b).digest("hex");
      };
      for (const p of inv3) {
        const c = byId[p.id]; if (!c) continue;
        const k = `${c.lat},${c.lon},${p.usd}`;
        if (seen.has(k)) {
          if (cleared.has(`${seen.get(k)}|${p.id}`)) { clearedN++; }
          else {
            const a = photoOf(seen.get(k)), b = photoOf(p.id);
            if (a && b && a === b) {
              sus.push(`${seen.get(k)} and ${p.id} share a location, a price and the same photograph`);
            }
          }
        } else seen.set(k, p.id);
      }
      if (sus.length) warn.push(`duplicates: ${sus.slice(0, 3).join("; ")}`);
      if (clearedN) console.log(`duplicates: ${clearedN} pair(s) share a location and a price and were read side by side, see data/not-duplicates.json`);
      const noCoords = inv3.filter(p => !byId[p.id]).length;
      if (noCoords) warn.push(`${noCoords} listing(s) have no coordinates, so they are missing from the map`);
      console.log(`coordinates: ${inv3.length - noCoords} of ${inv3.length} listings are on the map`);
    }
  }

  /* 9h: the photograph that leads each country and coast page. The ids in
     data/sea-photos.json are our own reading of each main photo; a stale id
     (a listing that left the index) or an id in both lists is a mistake in
     that file, and the count below says how many lead pages open on the sea. */
  {
    const sp = (() => { try { return JSON.parse(fs.readFileSync(path.join(pub, "..", "data", "sea-photos.json"), "utf8")); } catch { return null; } })();
    const invF = path.join(pub, "inventory.json");
    if (sp && fs.existsSync(invF)) {
      const inv4 = JSON.parse(fs.readFileSync(invF, "utf8"));
      const ids = new Set(inv4.map(p => p.id)), sea = new Set(sp.sea || []), wm = new Set(sp.watermarked || []);
      const both = [...sea].filter(i => wm.has(i));
      if (both.length) warn.push(`sea photos: ${both.join(", ")} are in both lists of data/sea-photos.json`);
      const stale = [...sea, ...wm].filter(i => !ids.has(i));
      if (stale.length) warn.push(`sea photos: ${stale.length} id(s) in data/sea-photos.json are no longer listed (${stale.slice(0, 5).join(", ")})`);
      const byImg = Object.fromEntries(inv4.map(p => [p.img, p.id]));
      let pages = 0, onSea = 0;
      for (const dir of ["country", "coast", path.join("es", "pais"), path.join("es", "costa")]) {
        const d = path.join(pub, dir);
        if (!fs.existsSync(d)) continue;
        for (const sub of fs.readdirSync(d)) {
          const f = path.join(d, sub, "index.html");
          if (!fs.existsSync(f)) continue;
          const m = fs.readFileSync(f, "utf8").match(/<figure class="chero"><img src="\/([^"]+)"/);
          if (!m) { warn.push(`lead photo: ${dir}/${sub}/ has no lead photograph`); continue; }
          pages++; if (sea.has(byImg[m[1]]) || Object.values(sp.sea_gallery || {}).includes(m[1])) onSea++;
        }
      }
      console.log(`lead photos: ${onSea} of ${pages} country and coast pages open on a photo of the sea (${sea.size} of ${inv4.length} main photos show it in our reading)`);
    }
  }

  /* 10 — the sitemap may not promise a page that does not exist */
  for (const sm of ["sitemap-homes.xml", "sitemap-pages.xml"]) {
    const f = path.join(pub, sm);
    if (!fs.existsSync(f)) { fail2.push(`${sm} was not written`); continue; }
    const locs = [...fs.readFileSync(f, "utf8").matchAll(/<loc>https:\/\/onlybeachfronthomes\.com([^<]*)<\/loc>/g)].map(m => m[1]);
    const ghosts = locs.filter(u => !fs.existsSync(u.endsWith("/") ? path.join(pub, u, "index.html") : path.join(pub, u)));
    if (ghosts.length) fail2.push(`${sm} lists ${ghosts.length} page(s) that were not written: ${ghosts.slice(0, 3).join(", ")}`);
    if (!locs.length) fail2.push(`${sm} is empty`);
  }

  /* 11 — a page budget, so the site does not quietly get heavy.
     The app page carries the whole inventory inline, so a flat ceiling turns
     into a cap on how many homes the index may hold, which is the wrong thing
     to cap. It is budgeted per listing instead, which still catches bloat: a
     field that doubles in size shows up immediately. The absolute cap is there
     because at some point the answer stops being a smaller record and starts
     being fetching the inventory instead of inlining it. */
  /* 1599 bytes a listing while the whole inventory was inline. It is served
     as a file now, so what is left in the page is the application itself plus
     a screenful, and the rate per listing drops with it: 561 bytes measured
     on 23 November 2026, budgeted at 650. The floor came down with it, or a
     600 KB floor would have made the budget unreachable and the check idle. */
  const PER_LISTING = 650;
  const HARD_CAP = 420 * 1024;
  const inlined = INV;
  const appBudget = Math.min(HARD_CAP, Math.max(220 * 1024, inlined.length * PER_LISTING));
  /* The budget calculator inlines the inventory too, in a shorter form: it
     needs a price, two paths and a thumbnail for every listing to answer
     "what can I buy for this much" without a round trip. So it gets the same
     treatment as the app page, at a tighter rate per listing, which still
     catches a field that doubles and still refuses to let the page grow
     without limit. At the cap the answer stops being a smaller record and
     starts being a fetch instead of an inline. */
  const CALC_PER_LISTING = 400;
  const CALC_CAP = 300 * 1024;
  const calcBudget = Math.min(CALC_CAP, Math.max(160 * 1024, inlined.length * CALC_PER_LISTING));
  const CALCS = new Set(["/budget/index.html", "/es/presupuesto/index.html"]);
  const over = pages
    .map(f => [f.replace(pub, ""), fs.statSync(f).size])
    .filter(([f, s]) => f === "/index.html" ? s > appBudget
      : CALCS.has(f) ? s > calcBudget : s > 160 * 1024);
  if (over.length) fail2.push(`page budget exceeded: ${over.map(([f, s]) => `${f} ${(s / 1024).toFixed(0)}KB`).join(", ")} (app budget ${(appBudget / 1024).toFixed(0)}KB for ${inlined.length} listings)`);
  const perListing = Math.round(fs.statSync(path.join(pub, "index.html")).size / Math.max(1, inlined.length));
  console.log(`app page: ${perListing} bytes a listing against a ${PER_LISTING} byte budget, ${SEED.length} of ${inlined.length} listings inline`);
  {
    const invKB = fs.statSync(invFile).size / 1024;
    if (invKB > 900) fail2.push(`inventory.json is ${invKB.toFixed(0)}KB, over its 900KB budget`);
    console.log(`inventory file: ${invKB.toFixed(0)}KB fetched after the first paint`);
  }

  /* 12 — the open dataset and the feed have to be valid */
  try { JSON.parse(fs.readFileSync(path.join(pub, "listings.json"), "utf8")) }
  catch (e) { fail2.push("listings.json is not valid JSON: " + e.message) }
  if (!fs.existsSync(path.join(pub, "feed.xml"))) fail2.push("feed.xml was not written");
  if (!/Sitemap: https:\/\/onlybeachfronthomes\.com\/sitemap\.xml/.test(fs.readFileSync(path.join(pub, "robots.txt"), "utf8")))
    fail2.push("robots.txt does not point at the sitemap");

  warn.filter(w => /possible duplicates|no coordinates/.test(w)).forEach(w => console.log("warning: " + w));
  if (fail2.length) {
    console.error("\nBUILD REFUSED:");
    fail2.forEach(f => console.error("  ✗ " + f));
    process.exit(1);
  }
  console.log(`static side: ${pages.length} pages, every internal link resolves, every listing has a page`);
}
