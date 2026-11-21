/* Refuses to publish a build that repeats a mistake we have already made in production. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "public/index.html");
const html = fs.readFileSync(file, "utf8");
const fail = [];
const warn = [];

/* 1 — our own domain must never be glued in front of a template value. */
const glued = [...new Set(html.match(/onlybeachfronthomes\.com\/\$\{[^}]*\}/g) || [])];
if (glued.length) fail.push(`our domain is prefixed to template values: ${glued.join(", ")}`);

/* 2 — every image the page asks for has to exist in public/ */
const refs = [...new Set(html.match(/img\/[A-Za-z0-9_-]+\.(?:webp|jpg|jpeg|png)/g) || [])];
const missing = refs.filter(r => !fs.existsSync(path.join(root, "public", r)));
if (missing.length) fail.push(`${missing.length} image(s) referenced but not in public/: ${missing.slice(0, 5).join(", ")}`);
if (!refs.length) warn.push("no images referenced at all — is that right?");

/* 3 — the inline script has to parse, and JSON-LD has to be valid JSON */
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)];
scripts.forEach(([, attrs, body], i) => {
  if (!body.trim()) return;
  if (/ld\+json/.test(attrs)) {
    try { JSON.parse(body) } catch (e) { fail.push(`JSON-LD block ${i} is not valid JSON: ${e.message}`) }
    return;
  }
  try { new vm.Script(body) } catch (e) { fail.push(`inline script ${i} does not parse: ${e.message}`) }
});

/* 4 — the inventory still has to obey the marketplace's own rules */
const invMatch = html.match(/const INVENTORY = (\[[\s\S]*?\]);\n/);
if (!invMatch) fail.push("INVENTORY not found in the build");
else {
  const inv = JSON.parse(invMatch[1]);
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
  console.log(`inventory: ${inv.length} listings · ${new Set(inv.map(p => p.country)).size} countries · from $${cheapest.toLocaleString("en-US")}`);
}

/* 5 — Cloudflare Pages refuses any single file over 25 MiB */
for (const f of fs.readdirSync(path.join(root, "public"), { recursive: true })) {
  const p = path.join(root, "public", f);
  if (fs.statSync(p).isFile() && fs.statSync(p).size > 25 * 1024 * 1024) fail.push(`${f} is over 25 MiB — Cloudflare Pages would reject the whole deploy`);
}

warn.forEach(w => console.log("warning: " + w));
if (fail.length) { console.error("\nBUILD REFUSED:"); fail.forEach(f => console.error("  ✗ " + f)); process.exit(1); }
console.log(`checks passed — ${refs.length} images, ${(html.length / 1024).toFixed(0)} KB`);
