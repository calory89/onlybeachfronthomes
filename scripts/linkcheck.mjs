/* Checks every listing's link, and whether the sentence we quote is still on
   the seller's page. Runs daily in CI and writes data/linkcheck.json, which the
   build reads so a listing page can say when it was last confirmed and warn
   when the advert has gone.

   The distinction that matters: a listing that is GONE is our problem, a
   listing that is BLOCKED is the portal refusing a datacentre IP and tells us
   nothing. We never mark a property dead because Cloudflare said no to a
   GitHub runner. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "src/data.js"), "utf8") + ";globalThis.I=INVENTORY;", sandbox);
/* Listings that joined through data/additions.json were never checked: the
   inventory here was only src/data.js. Retired ones are skipped. */
const readJ = f => { try { return JSON.parse(fs.readFileSync(path.join(root, f), "utf8")) } catch { return null } };
const retired = new Set((readJ("data/retired.json") || []).map(r => r.id));
const inv = sandbox.I.concat((readJ("data/additions.json") || []).filter(a => !sandbox.I.some(p => p.id === a.id)))
  .filter(p => !retired.has(p.id));

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9 ]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();

const prev = fs.existsSync(path.join(root, "data/linkcheck.json"))
  ? JSON.parse(fs.readFileSync(path.join(root, "data/linkcheck.json"), "utf8")) : { results: {} };

async function check(p) {
  const r = { id: p.id, at: new Date().toISOString().slice(0, 10) };
  try {
    const res = await fetch(p.url, {
      headers: { "User-Agent": UA, "Accept-Language": "en", "Accept": "text/html,*/*" },
      redirect: "follow", signal: AbortSignal.timeout(30000),
    });
    r.code = res.status;
    if (res.status === 403 || res.status === 429 || res.status === 503) { r.state = "blocked"; return r }
    if (res.status === 404 || res.status === 410) { r.state = "gone"; return r }
    if (!res.ok) { r.state = "error"; return r }
    const html = await res.text();
    r.state = "live";
    /* Is our quote still there? An exact phrase match is useless: markup sits
       between words, entities mangle them, and plenty of pages render the
       description with JavaScript. So we take the distinctive words from the
       quote and measure how many of them are anywhere on the page. Below half
       is a signal worth a human look, not a verdict. */
    const stop = new Set("this that with from have been will your into over just only also than them they their there which where while about above after before being other more most some such very much many");
    const words = [...new Set(fold(p.evid).split(" ").filter(w => w.length > 4 && !stop.has(w)))].slice(0, 14);
    if (words.length >= 5) {
      const page = fold(html);
      const hits = words.filter(w => page.includes(w)).length;
      r.evidence_share = +(hits / words.length).toFixed(2);
      r.evidence = r.evidence_share >= 0.5;
    }
    /* is the price we publish still on the page? only meaningful for a plain number */
    const num = (p.local || "").match(/[\d][\d.,]{4,}/);
    if (num) r.price_on_page = html.replace(/[\s,.]/g, "").includes(num[0].replace(/[\s,.]/g, ""));
  } catch (e) {
    r.state = "unreachable";
    r.note = String(e.message || e).slice(0, 80);
  }
  return r;
}

const out = {};
const queue = inv.slice();
const CONC = 6;
await Promise.all(Array.from({ length: CONC }, async () => {
  while (queue.length) {
    const p = queue.shift();
    const r = await check(p);
    out[p.id] = r;
    process.stdout.write(`${r.state === "live" ? "." : r.state === "blocked" ? "b" : "!"}`);
  }
}));
process.stdout.write("\n");

const tally = {};
for (const r of Object.values(out)) tally[r.state] = (tally[r.state] || 0) + 1;
const gone = Object.values(out).filter(r => r.state === "gone" || r.state === "error");
const lostEvidence = Object.values(out).filter(r => r.evidence === false);

/* keep the last date each listing was genuinely confirmed live */
for (const [id, r] of Object.entries(out)) {
  const old = prev.results?.[id];
  r.last_live = r.state === "live" ? r.at : (old?.last_live || null);
  if (old?.first_seen) r.first_seen = old.first_seen; else r.first_seen = r.at;
}

fs.mkdirSync(path.join(root, "data"), { recursive: true });
fs.writeFileSync(path.join(root, "data/linkcheck.json"), JSON.stringify({
  checked: new Date().toISOString(), count: inv.length, tally, results: out,
}, null, 1));

/* append-only history of the price as we published it */
const pf = path.join(root, "data/prices.json");
const hist = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, "utf8")) : {};
let changes = 0;
const today = new Date().toISOString().slice(0, 10);
for (const p of inv) {
  const h = hist[p.id] || (hist[p.id] = []);
  const last = h[h.length - 1];
  if (!last || last.usd !== p.usd) { h.push({ on: today, usd: p.usd, local: p.local || null }); changes++ }
}
fs.writeFileSync(pf, JSON.stringify(hist, null, 1));

/* Ask the Internet Archive to keep a copy of up to 12 listings a day that it
   does not have from us yet, so the quote stays checkable after an advert
   comes down. Recorded in data/archived.json. */
{
  const af = path.join(root, "data/archived.json");
  const done = fs.existsSync(af) ? JSON.parse(fs.readFileSync(af, "utf8")) : {};
  const todo = inv.filter(p => !done[p.id] && /^https?:/.test(p.url || "")).slice(0, 12);
  for (const p of todo) {
    try {
      const r = await fetch("https://web.archive.org/save/" + p.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      if (r.ok || r.status === 302) done[p.id] = today;
    } catch {}
    await new Promise(r => setTimeout(r, 4000));
  }
  fs.writeFileSync(af, JSON.stringify(done, null, 1));
  console.log("archivadas hoy:", todo.filter(p => done[p.id] === today).length, "de", todo.length);
}
console.log("estado:", JSON.stringify(tally));
console.log("precios registrados, cambios hoy:", changes);
if (lostEvidence.length) console.log("la evidencia ya casi no aparece en la pagina del vendedor:", lostEvidence.map(r => `${r.id} (${Math.round((r.evidence_share||0)*100)}%)`).join(", "));
if (gone.length) {
  console.log("ANUNCIOS CAIDOS:", gone.map(r => `${r.id} (${r.code || r.state})`).join(", "));
  process.exit(1);
}
