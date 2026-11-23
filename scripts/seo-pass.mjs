/* A last pass over the generated site, after every generator has run.

   Some links can only be written once all pages exist: a country page cannot
   know which comparisons were published, because those are generated later,
   and the German and French pages are written after the English and Spanish
   ones. Rather than reorder the generators, this pass reads what is on disk
   and adds the links, so any page added in future gets them too.

   What it adds, just before "Back to the top":
   - on each country page (en, es, de, fr): the other language versions of
     that country, and every published comparison that involves it;
   - on each comparison page: links back to both countries' pages.
   It never removes anything and is idempotent (it skips a page that already
   has the block). */
import fs from "node:fs";
import path from "node:path";

const MARK = '<section class="xlinks"';

export function seoPass(root) {
  const pub = path.join(root, "public");
  const dirs = d => { try { return fs.readdirSync(path.join(pub, d)).filter(x => fs.existsSync(path.join(pub, d, x, "index.html"))); } catch { return []; } };
  const countries = dirs("country");
  const compares = dirs("compare");
  const has = p => fs.existsSync(path.join(pub, p, "index.html"));
  const esSlugOf = {};
  /* the Spanish country page is found through the English page's hreflang */
  for (const c of countries) {
    const h = fs.readFileSync(path.join(pub, "country", c, "index.html"), "utf8");
    const m = h.match(/hreflang="es" href="https:\/\/onlybeachfronthomes\.com(\/es\/[^"]+)"/);
    if (m) esSlugOf[c] = m[1];
  }
  const titleOf = p => { try { const h = fs.readFileSync(path.join(pub, p, "index.html"), "utf8"); const m = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/); return m ? m[1].replace(/<[^>]+>/g, "").trim() : p; } catch { return p; } };
  const inject = (rel, html) => {
    const f = path.join(pub, rel, "index.html");
    if (!fs.existsSync(f)) return 0;
    let h = fs.readFileSync(f, "utf8");
    if (h.includes(MARK)) return 0;
    const at = h.indexOf('<p class="totop">');
    if (at < 0) return 0;
    fs.writeFileSync(f, h.slice(0, at) + html + "\n" + h.slice(at));
    return 1;
  };
  const L = {
    en: { langs: "This page in other languages", cmp: "Compare with another coast" },
    es: { langs: "Esta página en otros idiomas", cmp: "Compárelo con otra costa (en inglés)" },
    de: { langs: "Diese Seite in anderen Sprachen", cmp: "Mit einem anderen Land vergleichen (auf Englisch)" },
    fr: { langs: "Cette page dans d'autres langues", cmp: "Comparer avec un autre pays (en anglais)" },
  };
  let n = 0;
  for (const c of countries) {
    const versions = [["en", `/country/${c}/`, "English"], ["es", esSlugOf[c], "Español"], ["de", `/de/land/${c}/`, "Deutsch"], ["fr", `/fr/pays/${c}/`, "Français"]].filter(([, p]) => p && has(p));
    const cmp = compares.filter(x => x.startsWith(c + "-vs-") || x.endsWith("-vs-" + c));
    for (const [lang, p] of versions) {
      const t = L[lang];
      const others = versions.filter(v => v[0] !== lang);
      const block = `${MARK} style="margin-top:28px"><h2>${t.langs}</h2><p>${others.map(([l, q, nm]) => `<a href="${q}" hreflang="${l}" lang="${l}">${nm}</a>`).join(" · ")}</p>${cmp.length ? `<h2>${t.cmp}</h2><ul class="plain">${cmp.map(x => `<li><a href="/compare/${x}/">${titleOf("compare/" + x)}</a></li>`).join("")}</ul>` : ""}</section>`;
      n += inject(p, block);
    }
  }
  for (const x of compares) {
    const [a, b] = x.split("-vs-");
    const links = [a, b].filter(s => has(`country/${s}`)).map(s => `<a href="/country/${s}/">${titleOf("country/" + s)}</a>`);
    if (links.length) n += inject(`compare/${x}`, `${MARK} style="margin-top:28px"><h2>Every listing in both countries</h2><ul class="plain">${links.map(l => `<li>${l}</li>`).join("")}</ul></section>`);
  }
  return n;
}

/* Pages that list homes but say little about them (a country's houses, a
   price band with four listings, a short stretch of coast) read as thin to a
   search engine. This adds a short summary computed from the listings the
   page links to: how many, the price range and median, price per m², shore
   type, what a foreigner can own, how many are ready to move in. Nothing is
   written that the listings do not say. Applied to any indexable page under
   ~250 words that links to at least two listings, in its own language. */
const SUM_MARK = '<section class="lsummary"';
export function summaryPass(root, minWords = 250) {
  const pub = path.join(root, "public");
  let L = [];
  try { L = JSON.parse(fs.readFileSync(path.join(pub, "listings.json"), "utf8")).listings || []; } catch { return 0; }
  const byId = Object.fromEntries(L.map(l => [l.id, l]));
  const T = {
    en: { h: n => `What these ${n} homes have in common`, range: (a, b) => `Asking prices run from ${a} to ${b}`, med: m => `, with a median of ${m}.`, m2: v => ` The median price per square metre built is ${v}.`, sand: (s, n) => s === n ? ` Every seller describes a sandy beach in front.` : ` ${s} of the ${n} sellers describe a sandy beach in front.`, own: (d, n) => d === n ? ` A foreigner can own every one of them outright.` : d === 0 ? ` A foreigner needs a permit, a company or a lease for all of them.` : ` A foreigner can own ${d} of them outright; the rest need a permit, a company or a lease.`, ready: (r, n) => r === n ? ` All are ready to move into.` : ` ${r} of ${n} are ready to move into.`, cty: k => ` They are in ${k}.`, newest: d => ` The newest was added on ${d}.`, num: n => "$" + Math.round(n).toLocaleString("en-US") },
    es: { h: n => `Qué tienen en común estas ${n} casas`, range: (a, b) => `Los precios van de ${a} a ${b}`, med: m => `, con una mediana de ${m}.`, m2: v => ` La mediana por metro cuadrado construido es ${v}.`, sand: (s, n) => s === n ? ` Todos los vendedores describen una playa de arena delante.` : ` ${s} de los ${n} vendedores describen una playa de arena delante.`, own: (d, n) => d === n ? ` Un extranjero puede tenerlas todas en propiedad directa.` : d === 0 ? ` Un extranjero necesita permiso, sociedad o arrendamiento para todas.` : ` Un extranjero puede tener ${d} en propiedad directa; las demás necesitan permiso, sociedad o arrendamiento.`, ready: (r, n) => r === n ? ` Todas están listas para entrar a vivir.` : ` ${r} de ${n} están listas para entrar a vivir.`, cty: k => ` Están en ${k}.`, newest: d => ` La más reciente se añadió el ${d}.`, num: n => Math.round(n).toLocaleString("es-ES",{useGrouping:"always"}) + " $" },
    de: { h: n => `Was diese ${n} Häuser gemeinsam haben`, range: (a, b) => `Die Preise reichen von ${a} bis ${b}`, med: m => `, Median ${m}.`, m2: v => ` Der Median pro Quadratmeter Wohnfläche liegt bei ${v}.`, sand: (s, n) => ` ${s} von ${n} Verkäufern beschreiben einen Sandstrand davor.`, own: (d, n) => d === n ? ` Alle kann ein Ausländer direkt besitzen.` : d === 0 ? ` Für alle braucht ein Ausländer eine Genehmigung, Gesellschaft oder Pacht.` : ` ${d} davon kann ein Ausländer direkt besitzen; die übrigen brauchen eine Genehmigung, Gesellschaft oder Pacht.`, ready: (r, n) => ` ${r} von ${n} sind bezugsfertig.`, cty: k => ` Länder: ${k}.`, newest: d => ` Das neueste kam am ${d} dazu.`, num: n => Math.round(n).toLocaleString("de-DE") + " $" },
    fr: { h: n => `Ce que ces ${n} biens ont en commun`, range: (a, b) => `Les prix vont de ${a} à ${b}`, med: m => `, avec une médiane de ${m}.`, m2: v => ` La médiane au mètre carré habitable est de ${v}.`, sand: (s, n) => ` ${s} vendeurs sur ${n} décrivent une plage de sable devant.`, own: (d, n) => d === n ? ` Un étranger peut tous les détenir en direct.` : d === 0 ? ` Pour tous, un étranger a besoin d'une autorisation, d'une société ou d'un bail.` : ` Un étranger peut en détenir ${d} en direct ; les autres demandent une autorisation, une société ou un bail.`, ready: (r, n) => ` ${r} sur ${n} sont prêts à habiter.`, cty: k => ` Pays : ${k}.`, newest: d => ` Le plus récent a été ajouté le ${d}.`, num: n => Math.round(n).toLocaleString("fr-FR") + " $" },
  };
  const median = v => { const s = v.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name === "index.html" ? [path.join(d, e.name)] : []);
  let n = 0;
  for (const f of walk(pub)) {
    const rel = f.slice(pub.length);
    if (rel.startsWith("/home/") || rel.startsWith("/es/casa/") || rel.startsWith("/admin")) continue;
    let h = fs.readFileSync(f, "utf8");
    if (h.includes(SUM_MARK) || h.includes("noindex")) continue;
    const main = (h.match(/<main[\s\S]*?<\/main>/) || [""])[0];
    const words = main.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    if (words >= minWords) continue;
    const ids = [...new Set([...main.matchAll(/href="\/(?:home|es\/casa)\/[^"]*-(\d+)\/"/g)].map(m => +m[1]))].filter(id => byId[id]);
    if (ids.length < 2) continue;
    const lang = (h.match(/<html lang="([a-z]+)"/) || [])[1] || "en";
    const t = T[lang] || T.en;
    const ls = ids.map(id => byId[id]), N = ls.length;
    const pr = ls.map(l => l.price_usd).filter(Boolean);
    const m2 = ls.map(l => l.usd_per_m2_built).filter(Boolean);
    const sand = ls.filter(l => l.shore === "sand").length;
    const direct = ls.filter(l => l.foreign_ownership === "direct").length;
    const ready = ls.filter(l => l.ready_to_move_in === true).length;
    const cs = [...new Set(ls.map(l => l.country))];
    const newest = ls.map(l => l.added).filter(Boolean).sort().pop();
    let txt = t.range(t.num(Math.min(...pr)), t.num(Math.max(...pr))) + t.med(t.num(median(pr)));
    if (m2.length >= 3) txt += t.m2(t.num(median(m2)));
    if (sand) txt += t.sand(sand, N);
    if (ls.every(l => l.foreign_ownership)) txt += t.own(direct, N);
    if (ls.some(l => typeof l.ready_to_move_in === "boolean")) txt += t.ready(ready, N);
    if (cs.length > 1 && cs.length <= 8) txt += t.cty(cs.join(", "));
    if (newest) txt += t.newest(newest);
    const at = h.indexOf('<p class="totop">');
    if (at < 0) continue;
    h = h.slice(0, at) + `${SUM_MARK} style="margin-top:24px"><h2>${t.h(N)}</h2><p>${txt.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p></section>\n` + h.slice(at);
    fs.writeFileSync(f, h); n++;
  }
  return n;
}

/* The app's home page is a template, not a layout() page, so it misses the
   title and description rules. Keyword first, under 60 and 160 characters,
   numbers read back from the description the build already wrote. */
export function homePass(root) {
  const f = path.join(root, "public", "index.html");
  let h = fs.readFileSync(f, "utf8");
  const m = h.match(/<meta name="description" content="(\d+) beachfront homes for sale in (\d+) countries, from (\$[\d,]+)\./);
  if (!m) return false;
  const [, n, c, lo] = m;
  const title = `Beachfront homes for sale, verified on the sand`;
  const desc = `${n} beachfront homes for sale in ${c} countries, from ${lo}. Each quotes the seller's proof that the sea is in front and says if a foreigner can own it.`;
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
       .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
  fs.writeFileSync(f, h);
  return desc.length <= 160;
}
