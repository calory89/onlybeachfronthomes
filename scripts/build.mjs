/* Builds public/index.html from src/template.html + src/data.js.
   The counts in <head> (title, meta description, Open Graph, Twitter, JSON-LD)
   are rewritten from the inventory itself, so they can never go stale again.
   They were wrong for three months: the head said 127 listings in 27 countries
   while the page rendered 149. Google reads the head, not the rendered page. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const tmpl = fs.readFileSync(path.join(root, "src/template.html"), "utf8");
const data = fs.readFileSync(path.join(root, "src/data.js"), "utf8");

if (!tmpl.includes("/*__DATA__*/")) {
  console.error("src/template.html has lost its /*__DATA__*/ placeholder");
  process.exit(1);
}
let out = tmpl.replace("/*__DATA__*/", () => data);

/* read the inventory the page will actually ship with */
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(data + ";globalThis.__inv=INVENTORY;", sandbox);
const inv = sandbox.__inv;
const n = inv.length;
const c = new Set(inv.map(p => p.country)).size;
const cheapest = Math.min(...inv.map(p => p.usd));
const price = "$" + cheapest.toLocaleString("en-US");

/* rewrite the counts, but only inside <head> — never inside the data */
const headEnd = out.indexOf("</head>");
if (headEnd < 0) { console.error("no </head> in the build"); process.exit(1); }
let head = out.slice(0, headEnd);
const before = head;
head = head
  .replace(/\b\d{1,4}(?= (?:listings|beachfront homes|homes|properties)\b)/g, String(n))
  .replace(/\b\d{1,3}(?= countries\b)/g, String(c))
  .replace(/from \$[\d,]+/g, "from " + price)
  .replace(/\$[\d,]+ to \$[\d,]+/g, m => m); /* ranges left alone */
out = head + out.slice(headEnd);

const changed = before !== head;
fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.writeFileSync(path.join(root, "public/index.html"), out);
console.log(`built public/index.html — ${(out.length / 1024).toFixed(0)} KB`);
console.log(`head: ${n} listings · ${c} countries · from ${price}${changed ? " (reescrito)" : ""}`);
