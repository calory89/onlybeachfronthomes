/* German and French entry points, added 23 November 2026.

   Germans, French and Belgians are among the biggest buyers of beachfront
   abroad. A full translation of 1,200 pages is not the first step; these are:
   a home page and a page per country in each language, with the numbers, the
   ownership rule and the buying costs written in the reader's language, and
   the listings themselves linked to their English pages (said so on the page).
   Each country page declares all four versions (en, es, de, fr) and every one
   of them points back, which scripts/check.mjs verifies. */
import { esc, slug, money, countryPath, listingPath } from "./lib.mjs";
import { esCountryPath } from "./i18n.mjs";

const flagIso = f => [...(f || "")].map(c => c.codePointAt(0) - 0x1f1e6 + 65).filter(n => n >= 65 && n <= 90).map(n => String.fromCharCode(n)).join("");
const NAMES = { de: new Intl.DisplayNames(["de"], { type: "region" }), fr: new Intl.DisplayNames(["fr"], { type: "region" }) };
export const deCountryPath = c => `/de/land/${slug(c)}/`;
export const frCountryPath = c => `/fr/pays/${slug(c)}/`;
export const countryAlts = c => [{ lang: "en", href: countryPath(c) }, { lang: "es", href: esCountryPath(c) }, { lang: "de", href: deCountryPath(c) }, { lang: "fr", href: frCountryPath(c) }];
export const homeAlts = [{ lang: "en", href: "/" }, { lang: "es", href: "/es/" }, { lang: "de", href: "/de/" }, { lang: "fr", href: "/fr/" }, { lang: "x-default", href: "/" }];

const T = {
  de: {
    home: "/de/", land: deCountryPath, num: n => n.toLocaleString("de-DE") + " $",
    nav: [["/de/", "Start"], ["/map/", "Karte"], ["/budget/", "Budget"], ["/", "English"]],
    own: { direct: "Direkt als Eigentümer möglich", conditional: "Mit Auflagen möglich", structure: "Nur über Gesellschaft oder Pacht" },
    homeTitle: n => `Strandimmobilien kaufen: ${n} Häuser direkt am Meer, geprüft | OnlyBeachfrontHomes`,
    homeDesc: (n, c, lo) => `${n} Immobilien in erster Strandlinie in ${c} Ländern, ab ${lo}. Jede mit dem wörtlichen Satz des Verkäufers, der sie an den Strand stellt.`,
    h1: "Häuser direkt am Strand, geprüft",
    lead: (n, c) => `${n} Immobilien in ${c} Ländern. Bei jeder zitieren wir den Satz des Verkäufers, der das Haus an den Strand stellt, und sagen, ob ein Ausländer es besitzen darf. "Meerblick" reicht uns nicht.`,
    note: "Die Anzeigen selbst sind auf Englisch; Preise, Eigentumsregeln und Kaufnebenkosten stehen hier auf Deutsch.",
    th: ["Land", "Häuser", "Ab", "Kaufnebenkosten", "Eigentum für Ausländer"],
    ctyTitle: (c, n) => `Strandimmobilien in ${c} kaufen (${n} Häuser) | OnlyBeachfrontHomes`,
    ctyDesc: (c, n, lo, hi) => `${n} Häuser direkt am Strand in ${c}, ${lo} bis ${hi}. Was ein Ausländer besitzen darf und was der Kauf zusätzlich kostet.`,
    ctyH1: c => `Strandimmobilien in ${c}`,
    ctyLead: (c, n, lo, hi) => `${n} Häuser in erster Strandlinie in ${c}, von ${lo} bis ${hi}. Jedes zitiert den Verkäufer wörtlich.`,
    k: ["Häuser", "Günstigstes", "Median", "Kaufnebenkosten", "Eigentum"],
    costs: (a, b) => `${a} bis ${b} % des Preises`,
    more: c => `Alles über ${c} auf Englisch: Eigentumsregeln im Detail, Küsten, Karte`,
    budget: "Was passt in mein Budget?", all: "Alle Länder",
  },
  fr: {
    home: "/fr/", land: frCountryPath, num: n => n.toLocaleString("fr-FR") + " $",
    nav: [["/fr/", "Accueil"], ["/map/", "Carte"], ["/budget/", "Budget"], ["/", "English"]],
    own: { direct: "Propriété directe possible", conditional: "Possible sous conditions", structure: "Uniquement via société ou bail" },
    homeTitle: n => `Acheter en bord de mer : ${n} biens pieds dans l'eau vérifiés | OnlyBeachfrontHomes`,
    homeDesc: (n, c, lo) => `${n} biens en première ligne dans ${c} pays, à partir de ${lo}. Chacun avec la phrase exacte du vendeur qui le place sur la plage.`,
    h1: "Maisons pieds dans l'eau, vérifiées",
    lead: (n, c) => `${n} biens dans ${c} pays. Pour chacun, nous citons la phrase du vendeur qui place la maison sur la plage, et nous disons si un étranger peut en être propriétaire. « Vue mer » ne nous suffit pas.`,
    note: "Les annonces elles-mêmes sont en anglais ; prix, règles de propriété et frais d'achat sont ici en français.",
    th: ["Pays", "Biens", "À partir de", "Frais d'achat", "Propriété pour un étranger"],
    ctyTitle: (c, n) => `Acheter en bord de mer : ${c} (${n} biens) | OnlyBeachfrontHomes`,
    ctyDesc: (c, n, lo, hi) => `${n} biens pieds dans l'eau : ${c}, de ${lo} à ${hi}. Ce qu'un étranger peut posséder et ce que l'achat coûte en plus.`,
    ctyH1: c => `Biens en bord de mer : ${c}`,
    ctyLead: (c, n, lo, hi) => `${n} biens en première ligne (${c}), de ${lo} à ${hi}. Chacun cite le vendeur mot pour mot.`,
    k: ["Biens", "Le moins cher", "Médiane", "Frais d'achat", "Propriété"],
    costs: (a, b) => `${a} à ${b} % du prix`,
    more: c => `Tout sur ce pays en anglais : règles de propriété en détail, côtes, carte`,
    budget: "Que puis-je acheter avec mon budget ?", all: "Tous les pays",
  },
};

export function generateDeFr(ctx) {
  const { inv, layout, write, breadcrumbLD, grid, COSTS = {}, OWN_RULES = [] } = ctx;
  const countries = [...new Set(inv.map(p => p.country))].sort();
  const median = v => { const s = v.slice().sort((a, b) => a - b); const n = s.length; return n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2); };
  for (const lang of ["de", "fr"]) {
    const t = T[lang];
    const name = c => { const iso = flagIso((inv.find(p => p.country === c) || {}).flag); try { return iso.length === 2 ? NAMES[lang].of(iso) : c; } catch { return c; } };
    const kindOf = c => (OWN_RULES.find(x => x[1] === c) || [])[2] || "conditional";
    const footer = `<footer class="ft"><div class="wrap"><p class="note">OnlyBeachfrontHomes · <a href="${t.home}">${lang === "de" ? "Deutsch" : "Français"}</a> · <a href="/">English</a> · <a href="/es/">Español</a> · <a href="/contact/">Contact</a></p></div></footer>`;
    const H = [t.home, lang === "de" ? "Start" : "Accueil"];
    const rows = countries.map(c => { const l = inv.filter(p => p.country === c), co = COSTS[c]; return `<tr><td><a href="${t.land(c)}">${l[0].flag} ${esc(name(c))}</a></td><td>${l.length}</td><td data-v="${Math.min(...l.map(p => p.usd))}">${t.num(Math.min(...l.map(p => p.usd)))}</td><td>${co ? `${co.lo}–${co.hi} %` : ""}</td><td>${esc(t.own[kindOf(c)])}</td></tr>`; }).join("");
    write(t.home, layout({
      lang, nav: t.nav, footer,
      title: t.homeTitle(inv.length), desc: t.homeDesc(inv.length, countries.length, t.num(inv[0].usd)),
      canonical: t.home, crumbs: [], alt: homeAlts, image: "/" + inv[0].img,
      body: `<h1>${esc(t.h1)}</h1>
<p class="lead">${esc(t.lead(inv.length, countries.length))}</p>
<p class="note">${esc(t.note)}</p>
<p><a class="btn" href="/budget/">${esc(t.budget)}</a> <a class="btn ghost" href="/map/">${lang === "de" ? "Alle auf der Karte" : "Tout sur la carte"}</a></p>
<h2>${esc(t.all)}</h2>
<div class="tbl"><table class="sortable"><thead><tr>${t.th.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`,
      jsonld: [],
    }));
    for (const c of countries) {
      const l = inv.filter(p => p.country === c).sort((a, b) => a.usd - b.usd), co = COSTS[c], url = t.land(c), nm = name(c);
      const lo = t.num(l[0].usd), hi = t.num(l[l.length - 1].usd);
      write(url, layout({
        lang, nav: t.nav, footer,
        title: t.ctyTitle(nm, l.length), desc: t.ctyDesc(nm, l.length, lo, hi),
        canonical: url, crumbs: [H, [url, nm]], alt: countryAlts(c), image: "/" + l[0].img,
        body: `<h1>${l[0].flag} ${esc(t.ctyH1(nm))}</h1>
<p class="lead">${esc(t.ctyLead(nm, l.length, lo, hi))}</p>
<div class="stat"><div><div class="k">${t.k[0]}</div><div class="v">${l.length}</div></div><div><div class="k">${t.k[1]}</div><div class="v">${lo}</div></div><div><div class="k">${t.k[2]}</div><div class="v">${t.num(median(l.map(p => p.usd)))}</div></div>${co ? `<div><div class="k">${t.k[3]}</div><div class="v">${co.lo}–${co.hi} %</div><div class="s">${esc(t.costs(co.lo, co.hi))}</div></div>` : ""}<div><div class="k">${t.k[4]}</div><div class="v" style="font-size:1rem">${esc(t.own[kindOf(c)])}</div></div></div>
<p class="note">${esc(t.note)}</p>
<p><a href="${countryPath(c)}" hreflang="en">${esc(t.more(nm))}</a></p>
<h2>${l.length} ${lang === "de" ? "Häuser, günstigstes zuerst" : "biens, du moins cher au plus cher"}</h2>
${grid(l)}`,
        jsonld: [breadcrumbLD([H, [url, nm]])],
      }));
    }
  }
}
