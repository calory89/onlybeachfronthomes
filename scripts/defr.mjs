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
export const countryAlts = c => [{ lang: "en", href: countryPath(c) }, { lang: "es", href: esCountryPath(c) }, { lang: "de", href: deCountryPath(c) }, { lang: "fr", href: frCountryPath(c) }, { lang: "x-default", href: countryPath(c) }];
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
    ownTxt: { direct: c => `In ${c} kann ein Ausländer eine Immobilie am Strand unter denselben Bedingungen wie ein Einheimischer erwerben und wird als Eigentümer im Grundbuch eingetragen. Prüfen Sie trotzdem den Grundbuchauszug: Eigentümer, Lasten und ob ein Teil des Grundstücks zur öffentlichen Küstenzone gehört.`, conditional: c => `In ${c} kann ein Ausländer kaufen, aber es gibt Auflagen: eine Genehmigung, eine Mindestinvestition oder eine Behörde, die zustimmen muss. Planen Sie die Zeit dafür ein und lassen Sie sich von einem unabhängigen Anwalt vor Ort bestätigen, was genau für dieses Grundstück gilt.`, structure: c => `In ${c} kann ein Ausländer den Boden nicht direkt besitzen. Gekauft wird über eine Gesellschaft, eine langfristige Pacht oder eine ähnliche Konstruktion. Das kann sicher sein, aber nur mit einem unabhängigen Anwalt, der nicht vom Verkäufer bezahlt wird.` },
    costTxt: (c, lo, hi, ex) => `Zum Kaufpreis kommen in ${c} etwa ${lo} bis ${hi} % Nebenkosten: Grunderwerbsteuer oder Stempelsteuer, Notar, Grundbuch und Anwalt. Beim günstigsten Haus hier wären das ungefähr ${ex}.`,
    howH: "Wie wir prüfen", howTxt: "Jede Anzeige zitiert den Satz des Verkäufers, der das Haus an den Strand stellt: erste Linie, direkt am Strand, direkter Zugang. Formulierungen wie Meerblick oder in Strandnähe reichen nicht. Wir prüfen täglich, ob die Anzeige noch online ist, und markieren es, wenn sie verschwindet.",
    faqH: "Häufige Fragen", near: "Weitere Länder in der Region",
    faq: (c, n, lo, own, cost) => [[`Darf ein Ausländer in ${c} am Strand kaufen?`, own], [`Was kostet das günstigste Haus am Strand in ${c}?`, `${lo}. Das ist das günstigste, das wir geprüft haben, nicht unbedingt das günstigste im Land. Insgesamt führen wir ${n} Häuser in ${c}.`], [`Wie viel kommt beim Kauf in ${c} dazu?`, cost], [`Woher weiß ich, dass ein Haus wirklich am Strand liegt?`, `Wir veröffentlichen nur Anzeigen, in denen der Verkäufer selbst schreibt, dass das Haus am Strand liegt, und zitieren diesen Satz. Prüfen Sie außerdem das Satellitenbild: eine Straße oder Mauer zwischen Haus und Wasser sieht man in Sekunden.`]],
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
    ownTxt: { direct: c => `Dans ce pays (${c}), un étranger peut acheter en bord de mer aux mêmes conditions qu'un résident et être inscrit comme propriétaire au registre foncier. Vérifiez tout de même l'extrait du registre : propriétaire, charges, et si une partie du terrain relève du domaine public maritime.`, conditional: c => `Dans ce pays (${c}), un étranger peut acheter, mais sous conditions : une autorisation, un investissement minimum ou l'accord d'une administration. Prévoyez le délai et faites confirmer par un avocat local indépendant ce qui s'applique à ce terrain précis.`, structure: c => `Dans ce pays (${c}), un étranger ne peut pas détenir le terrain en direct. L'achat passe par une société, un bail de longue durée ou un montage équivalent. Cela peut être sûr, mais seulement avec un avocat indépendant qui n'est pas payé par le vendeur.` },
    costTxt: (c, lo, hi, ex) => `Au prix s'ajoutent environ ${lo} à ${hi} % de frais d'achat (${c}) : droits de mutation ou de timbre, notaire, registre et avocat. Sur le bien le moins cher ici, cela ferait environ ${ex}.`,
    howH: "Comment nous vérifions", howTxt: "Chaque annonce cite la phrase du vendeur qui place la maison sur la plage : première ligne, directement sur la plage, accès direct. « Vue mer » ou « proche de la plage » ne suffisent pas. Nous vérifions chaque jour que l'annonce est toujours en ligne et nous le signalons si elle disparaît.",
    faqH: "Questions fréquentes", near: "Autres pays de la région",
    faq: (c, n, lo, own, cost) => [[`Un étranger peut-il acheter en bord de mer (${c}) ?`, own], [`Combien coûte le bien en bord de mer le moins cher (${c}) ?`, `${lo}. C'est le moins cher que nous ayons vérifié, pas forcément le moins cher du pays. Nous avons ${n} biens (${c}) au total.`], [`Combien faut-il ajouter au prix (${c}) ?`, cost], [`Comment savoir qu'un bien est vraiment sur la plage ?`, `Nous ne publions que des annonces où le vendeur écrit lui-même que le bien est sur la plage, et nous citons cette phrase. Regardez aussi l'image satellite : une route ou un mur entre la maison et l'eau se voit en quelques secondes.`]],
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
      const faq = t.faq(nm, l.length, lo, t.ownTxt[kindOf(c)](nm), co ? t.costTxt(nm, co.lo, co.hi, t.num(Math.round(l[0].usd * co.lo / 100)) + "–" + t.num(Math.round(l[0].usd * co.hi / 100))) : (lang === "de" ? "Dazu haben wir für dieses Land noch keine geprüften Zahlen." : "Nous n'avons pas encore de chiffres vérifiés pour ce pays."));
      write(url, layout({
        lang, nav: t.nav, footer,
        title: t.ctyTitle(nm, l.length), desc: t.ctyDesc(nm, l.length, lo, hi),
        canonical: url, crumbs: [H, [url, nm]], alt: countryAlts(c), image: "/" + l[0].img,
        body: `<h1>${l[0].flag} ${esc(t.ctyH1(nm))}</h1>
<p class="lead">${esc(t.ctyLead(nm, l.length, lo, hi))}</p>
<div class="stat"><div><div class="k">${t.k[0]}</div><div class="v">${l.length}</div></div><div><div class="k">${t.k[1]}</div><div class="v">${lo}</div></div><div><div class="k">${t.k[2]}</div><div class="v">${t.num(median(l.map(p => p.usd)))}</div></div>${co ? `<div><div class="k">${t.k[3]}</div><div class="v">${co.lo}–${co.hi} %</div><div class="s">${esc(t.costs(co.lo, co.hi))}</div></div>` : ""}<div><div class="k">${t.k[4]}</div><div class="v" style="font-size:1rem">${esc(t.own[kindOf(c)])}</div></div></div>
<p>${esc(t.ownTxt[kindOf(c)](nm))}</p>
${co ? `<p>${esc(t.costTxt(nm, co.lo, co.hi, t.num(Math.round(l[0].usd * co.lo / 100)) + "–" + t.num(Math.round(l[0].usd * co.hi / 100))))}</p>` : ""}
<p class="note">${esc(t.note)}</p>
<p><a href="${countryPath(c)}" hreflang="en">${esc(t.more(nm))}</a></p>
<h2>${l.length} ${lang === "de" ? "Häuser, günstigstes zuerst" : "biens, du moins cher au plus cher"}</h2>
${grid(l)}
<h2>${esc(t.howH)}</h2><p>${esc(t.howTxt)}</p>
<h2>${esc(t.faqH)}</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}
${(() => { const ns = countries.filter(x => x !== c && (inv.find(p => p.country === x) || {}).region === l[0].region); return ns.length ? `<h2>${esc(t.near)}</h2><p>${ns.map(x => `<a href="${t.land(x)}">${esc(name(x))}</a>`).join(" · ")}</p>` : ""; })()}`,
        jsonld: [breadcrumbLD([H, [url, nm]]), { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: lang, mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
      }));
    }
  }
}
