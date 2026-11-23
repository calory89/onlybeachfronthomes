/* What $100,000 buys on the beach, by country and by stretch of coast.
   Added 23 November 2026. A page people can quote and link to, built only from
   what the index already holds: the asking price and the built area each seller
   publishes. Nothing is estimated. A country or a coast needs three listings
   that state a built area before it gets a row, and a row with fewer than five
   says it is a small sample, because a median of three moves with one listing.
   English and Spanish, hreflang both ways, a CSV, a Dataset and a FAQPage. */
import fs from "node:fs";
import path from "node:path";
import { esc, money, listingPath, countryPath, slug } from "./lib.mjs";
import { esListingPath, esCountryPath, esCountry } from "./i18n.mjs";
import { NAV_ES, FOOTER_ES } from "./es.mjs";
import { COASTS, coastPath, COAST_ES } from "./pages.mjs";

const BUDGET = 100000;
const MIN_ROW = 3, SMALL = 5, HEADLINE = 10;
const median = v => { const s = v.slice().sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const usdEs = n => Math.round(n).toLocaleString("es-ES",{useGrouping:"always"}) + " $";
const intEs = n => Math.round(n).toLocaleString("es-ES",{useGrouping:"always"});
const hasArea = p => p.built > 0 && p.usd > 0;

export const SPACE_EN = "/what-100k-buys-on-the-beach/";
export const SPACE_ES = "/es/que-se-compra-con-100000-dolares/";

function rowOf(label, list) {
  const a = list.filter(hasArea);
  if (a.length < MIN_ROW) return null;
  const ppm = median(a.map(p => p.usd / p.built));
  const under = a.filter(p => p.usd <= BUDGET);
  const biggest = under.length ? under.reduce((m, p) => p.built > m.built ? p : m, under[0]) : null;
  const best = a.reduce((m, p) => p.usd / p.built < m.usd / m.built ? p : m, a[0]);
  return { label, n: a.length, all: list.length, ppm: Math.round(ppm), m2: Math.round(BUDGET / ppm), under: list.filter(p => p.usd <= BUDGET).length, biggest, best, flag: list[0].flag };
}

/* The country rows on their own, for the press and data pages to quote the
   same numbers this page shows. */
export function spaceHeadline(inv) {
  const rows = [...new Set(inv.map(p => p.country))]
    .map(c => { const r = rowOf(c, inv.filter(p => p.country === c)); return r && Object.assign(r, { c }); })
    .filter(Boolean).sort((a, b) => b.m2 - a.m2);
  const solid = rows.filter(r => r.n >= HEADLINE);
  const most = solid[0], least = solid[solid.length - 1];
  return { rows: rows.length, coasts: COASTS.filter(([n, c, rx]) => inv.filter(p => p.country === c && rx.test(p.loc + " " + p.name) && hasArea(p)).length >= MIN_ROW).length, most, least, ratio: most && least ? Math.round(most.m2 / least.m2) : null, min: HEADLINE };
}

export function generateSpace(ctx) {
  const { root, inv, layout, write, breadcrumbLD } = ctx;
  const today = new Date().toISOString().slice(0, 10);
  const H = ["/", "Home"], HE = ["/es/", "Inicio"];

  const countries = [...new Set(inv.map(p => p.country))]
    .map(c => { const r = rowOf(c, inv.filter(p => p.country === c)); return r && Object.assign(r, { c }); })
    .filter(Boolean).sort((a, b) => b.m2 - a.m2);
  const coasts = COASTS
    .map(([n, c, rx]) => { const r = rowOf(n, inv.filter(p => p.country === c && rx.test(p.loc + " " + p.name))); return r && Object.assign(r, { coast: n, c }); })
    .filter(Boolean).sort((a, b) => b.m2 - a.m2);
  if (countries.length < 3) return;

  const solid = countries.filter(r => r.n >= HEADLINE);
  const most = solid[0], least = solid[solid.length - 1];
  const withArea = inv.filter(hasArea).length;
  const ratio = most && least ? Math.round(most.m2 / least.m2) : null;

  /* the CSV, one row per country and one per coast */
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = ["scope,name,country,listings_with_area,median_usd_per_m2_built,m2_for_100000_usd,listings_at_or_under_100000_usd,largest_at_or_under_100000_m2,largest_at_or_under_100000_url,lowest_usd_per_m2,lowest_usd_per_m2_url,date"]
    .concat(countries.map(r => ["country", r.c, r.c, r.n, r.ppm, r.m2, r.under, r.biggest ? r.biggest.built : "", r.biggest ? "https://onlybeachfronthomes.com" + listingPath(r.biggest) : "", Math.round(r.best.usd / r.best.built), "https://onlybeachfronthomes.com" + listingPath(r.best), today].map(q).join(",")))
    .concat(coasts.map(r => ["coast", r.coast, r.c, r.n, r.ppm, r.m2, r.under, r.biggest ? r.biggest.built : "", r.biggest ? "https://onlybeachfronthomes.com" + listingPath(r.biggest) : "", Math.round(r.best.usd / r.best.built), "https://onlybeachfronthomes.com" + listingPath(r.best), today].map(q).join(",")))
    .join("\n") + "\n";
  fs.mkdirSync(path.join(root, "public", SPACE_EN), { recursive: true });
  fs.writeFileSync(path.join(root, "public", SPACE_EN, "data.csv"), csv);

  const max = Math.max(...countries.map(r => r.m2));
  const chart = es => `<figure class="ixchart" style="margin:18px 0"><figcaption class="note" style="margin-bottom:8px">${es ? "Metros cuadrados construidos de primera línea que compran 100.000 $, a la mediana de cada país" : "Square metres of beachfront home that $100,000 buys at each country's median"}</figcaption>${countries.map(r => `<div style="display:grid;grid-template-columns:minmax(96px,32%) 1fr;gap:8px;align-items:center;margin:4px 0;font-size:14px"><span>${r.flag} ${esc(es ? esCountry(r.c) : r.c)}</span><span style="display:flex;align-items:center;gap:6px"><span style="display:inline-block;height:14px;border-radius:3px;background:var(--s1,#1e6bc9);width:${Math.max(2, Math.round(70 * r.m2 / max))}%"></span><span style="white-space:nowrap">${r.m2} m²${r.n < SMALL ? (es ? " *" : " *") : ""}</span></span></div>`).join("")}<p class="note" style="margin-top:6px">${es ? `* Menos de ${SMALL} fichas con superficie: muestra pequeña.` : `* Fewer than ${SMALL} listings with an area: a small sample.`}</p></figure>`;

  const lnk = (p, es) => `<a href="${es ? esListingPath(p) : listingPath(p)}">${esc(es ? (p.name_es || p.name) : p.name)}</a>`;
  const tblCountries = es => `<div class="tbl"><table class="sortable"><thead><tr><th>${es ? "País" : "Country"}</th><th>${es ? "Fichas con superficie" : "Listings with an area"}</th><th>${es ? "Mediana por m²" : "Median per m²"}</th><th>${es ? "m² por 100.000 $" : "m² for $100,000"}</th><th>${es ? "Fichas hasta 100.000 $" : "Listings up to $100,000"}</th><th>${es ? "La más grande hasta 100.000 $" : "Largest up to $100,000"}</th><th>${es ? "La más barata por m²" : "Lowest price per m²"}</th></tr></thead><tbody>${countries.map(r => `<tr><td><a href="${es ? esCountryPath(r.c) : countryPath(r.c)}">${r.flag} ${esc(es ? esCountry(r.c) : r.c)}</a></td><td data-v="${r.n}">${r.n}${r.n < SMALL ? " *" : ""}</td><td data-v="${r.ppm}">${es ? usdEs(r.ppm) : money(r.ppm)}</td><td data-v="${r.m2}"><b>${r.m2} m²</b></td><td data-v="${r.under}">${r.under}</td><td data-v="${r.biggest ? r.biggest.built : 0}">${r.biggest ? `${lnk(r.biggest, es)}<br><span class="note">${r.biggest.built} m², ${es ? usdEs(r.biggest.usd) : money(r.biggest.usd)}</span>` : (es ? "ninguna" : "none")}</td><td data-v="${Math.round(r.best.usd / r.best.built)}">${lnk(r.best, es)}<br><span class="note">${es ? usdEs(r.best.usd / r.best.built) : money(Math.round(r.best.usd / r.best.built))}/m²</span></td></tr>`).join("")}</tbody></table></div>`;
  const tblCoasts = es => `<div class="tbl"><table class="sortable"><thead><tr><th>${es ? "Costa" : "Coast"}</th><th>${es ? "País" : "Country"}</th><th>${es ? "Fichas con superficie" : "Listings with an area"}</th><th>${es ? "Mediana por m²" : "Median per m²"}</th><th>${es ? "m² por 100.000 $" : "m² for $100,000"}</th><th>${es ? "Hasta 100.000 $" : "Up to $100,000"}</th></tr></thead><tbody>${coasts.map(r => { const nm = es ? (COAST_ES[r.coast] || r.coast) : r.coast; return `<tr><td><a href="${es ? `/es/costa/${slug(nm)}/` : coastPath(r.coast)}">${esc(nm)}</a></td><td>${r.flag} ${esc(es ? esCountry(r.c) : r.c)}</td><td data-v="${r.n}">${r.n}${r.n < SMALL ? " *" : ""}</td><td data-v="${r.ppm}">${es ? usdEs(r.ppm) : money(r.ppm)}</td><td data-v="${r.m2}"><b>${r.m2} m²</b></td><td data-v="${r.under}">${r.under}</td></tr>`; }).join("")}</tbody></table></div>`;

  const cheapCoast = coasts.filter(r => r.n >= SMALL)[0], dearCoast = coasts.filter(r => r.n >= SMALL).slice(-1)[0];
  const faqEn = [
    ["How much beachfront home does $100,000 buy?", most && least ? `It depends almost entirely on the country. At the median asking price per square metre of the verified beachfront homes in our index, $100,000 buys about ${most.m2} m² in ${most.c} and about ${least.m2} m² in ${least.c}, among countries where at least ${HEADLINE} listings state a built area.` : ""],
    ["Where is beachfront property cheapest per square metre?", most ? `${most.c} has the lowest median asking price per square metre built (${money(most.ppm)}) among countries with at least ${HEADLINE} listings that state an area.${cheapCoast ? ` By stretch of coast it is ${cheapCoast.coast}, at ${money(cheapCoast.ppm)} per m².` : ""}` : ""],
    ["Where is it most expensive per square metre?", least ? `${least.c}, at a median of ${money(least.ppm)} per m² built among countries with at least ${HEADLINE} listings that state an area.${dearCoast ? ` By coast, ${dearCoast.coast} at ${money(dearCoast.ppm)} per m².` : ""}` : ""],
    ["Are these sale prices?", "No. They are asking prices converted to US dollars, and the areas are the built areas the sellers publish. Nobody publishes transaction prices in this market. Buying costs come on top and vary by country."],
  ].filter(x => x[1]);
  const faqEs = [
    ["¿Cuánta casa en primera línea compran 100.000 dólares?", most && least ? `Depende casi por completo del país. A la mediana del precio pedido por metro cuadrado de las casas de primera línea verificadas del índice, 100.000 $ compran unos ${most.m2} m² en ${esCountry(most.c)} y unos ${least.m2} m² en ${esCountry(least.c)}, entre los países con al menos ${HEADLINE} fichas que indican superficie construida.` : ""],
    ["¿Dónde es más barata la primera línea por metro cuadrado?", most ? `En ${esCountry(most.c)}, con una mediana de ${usdEs(most.ppm)} por m² construido, entre los países con al menos ${HEADLINE} fichas con superficie.${cheapCoast ? ` Por costa, ${COAST_ES[cheapCoast.coast] || cheapCoast.coast}, a ${usdEs(cheapCoast.ppm)} el m².` : ""}` : ""],
    ["¿Dónde es más cara por metro cuadrado?", least ? `En ${esCountry(least.c)}, con una mediana de ${usdEs(least.ppm)} por m² construido, entre los países con al menos ${HEADLINE} fichas con superficie.${dearCoast ? ` Por costa, ${COAST_ES[dearCoast.coast] || dearCoast.coast}, a ${usdEs(dearCoast.ppm)} el m².` : ""}` : ""],
    ["¿Son precios de venta?", "No. Son precios pedidos convertidos a dólares, y las superficies son las construidas que publica cada vendedor. En este mercado nadie publica precios de cierre. Los gastos de compra van aparte y cambian con el país."],
  ].filter(x => x[1]);
  const faqLD = f => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: f.map(([q2, a2]) => ({ "@type": "Question", name: q2, acceptedAnswer: { "@type": "Answer", text: a2 } })) });
  const ds = { "@context": "https://schema.org", "@type": "Dataset", name: "What $100,000 buys on the beach, by country and coast", description: `Median asking price per square metre built of verified beachfront homes, and the floor area $100,000 buys, for ${countries.length} countries and ${coasts.length} stretches of coast.`, url: "https://onlybeachfronthomes.com" + SPACE_EN, license: "https://creativecommons.org/licenses/by/4.0/", creator: { "@type": "Organization", name: "OnlyBeachfrontHomes" }, dateModified: today, distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: "https://onlybeachfronthomes.com" + SPACE_EN + "data.csv" }] };
  const alt = [{ lang: "en", href: SPACE_EN }, { lang: "es", href: SPACE_ES }];
  const faqHtml = f => f.map(([q2, a2]) => `<h3>${esc(q2)}</h3><p>${esc(a2)}</p>`).join("");

  write(SPACE_EN, layout({
    title: "What $100,000 buys on the beach, by country | OnlyBeachfrontHomes",
    desc: most && least ? `$100,000 buys about ${most.m2} m² of beachfront home in ${most.c} and ${least.m2} m² in ${least.c}. ${countries.length} countries and ${coasts.length} coasts, from seller-stated areas. Free CSV.` : `Square metres of beachfront home per $100,000, by country and coast. Free CSV.`,
    canonical: SPACE_EN, crumbs: [H, [SPACE_EN, "What $100,000 buys"]], alt,
    image: most && most.biggest ? "/" + most.biggest.img : undefined,
    body: `<h1>What $100,000 buys on the beach</h1>
<p class="lead">How many square metres of home a budget of $100,000 buys when the home is actually on the beach, country by country and coast by coast. Worked out from the asking price and the built area each seller publishes, across the ${withArea} listings in the index that state an area.</p>
${most && least ? `<div class="stat"><div><div class="k">Most space</div><div class="v">${most.m2} m²</div><div class="s">${most.flag} ${esc(most.c)}, ${money(most.ppm)}/m²</div></div><div><div class="k">Least space</div><div class="v">${least.m2} m²</div><div class="s">${least.flag} ${esc(least.c)}, ${money(least.ppm)}/m²</div></div><div><div class="k">The gap</div><div class="v">${ratio}×</div><div class="s">countries with ${HEADLINE}+ listings</div></div><div><div class="k">Compared</div><div class="v">${countries.length}</div><div class="s">countries, and ${coasts.length} coasts</div></div></div>
<p><b>The same $100,000 buys about ${ratio} times as much beachfront floor space in ${esc(most.c)} as in ${esc(least.c)}.</b> That comparison uses only countries where at least ${HEADLINE} listings state a built area; the full list is below.</p>` : ""}
${chart(false)}
<h2>By country</h2>
${tblCountries(false)}
<h2>By stretch of coast</h2>
<p>Where we hold at least ${MIN_ROW} homes with a stated area on the same coast.</p>
${tblCoasts(false)}
<p><a class="btn ghost" href="${SPACE_EN}data.csv" download>Download the CSV</a> <a class="btn ghost" href="/budget/">What fits my budget</a></p>
<h2>How it is worked out</h2>
<p>For each listing we divide the asking price in US dollars by the built area the seller states, then take the median for the country or coast. "m² for $100,000" is $100,000 divided by that median, so it describes a typical home there, not the best deal. The best deal is in the last column. Land, plots and listings that give no built area are left out; a row needs ${MIN_ROW} listings with an area, and rows marked * have fewer than ${SMALL}, so one listing moves them.</p>
<p>These are asking prices, not sale prices, and every home here passed the same test: the seller's own words place the building on the beach. Buying costs come on top and are on <a href="/costs/">the costs page</a>. Free to quote and republish under CC BY 4.0 with a link to this page.</p>
<h2>Questions</h2>
${faqHtml(faqEn)}
<p class="note">Rebuilt every day from the listings, last on ${today}. See also the <a href="/beachfront-index/">beachfront index</a>, <a href="/price/under-100k/">beachfront under $100,000</a> and <a href="/coast/">every coast</a>.</p>`,
    jsonld: [breadcrumbLD([H, [SPACE_EN, "What $100,000 buys"]]), ds, faqLD(faqEn)],
  }));

  write(SPACE_ES, layout({
    lang: "es", nav: NAV_ES, footer: FOOTER_ES,
    title: "Qué se compra con 100.000 $ en primera línea | OnlyBeachfrontHomes",
    desc: most && least ? `Con 100.000 $ se compran unos ${most.m2} m² en primera línea en ${esCountry(most.c)} y ${least.m2} m² en ${esCountry(least.c)}. ${countries.length} países y ${coasts.length} costas. CSV gratis.` : `Metros cuadrados de primera línea por 100.000 $, por país y por costa. CSV gratis.`,
    canonical: SPACE_ES, crumbs: [HE, [SPACE_ES, "Qué se compra con 100.000 $"]], alt,
    image: most && most.biggest ? "/" + most.biggest.img : undefined,
    body: `<h1>Qué se compra con 100.000 $ en primera línea</h1>
<p class="lead">Cuántos metros cuadrados de casa compra un presupuesto de 100.000 dólares cuando la casa está de verdad en la playa, país por país y costa por costa. Calculado con el precio pedido y la superficie construida que publica cada vendedor, en las ${withArea} fichas del índice que indican superficie.</p>
${most && least ? `<div class="stat"><div><div class="k">Más espacio</div><div class="v">${most.m2} m²</div><div class="s">${most.flag} ${esc(esCountry(most.c))}, ${usdEs(most.ppm)}/m²</div></div><div><div class="k">Menos espacio</div><div class="v">${least.m2} m²</div><div class="s">${least.flag} ${esc(esCountry(least.c))}, ${usdEs(least.ppm)}/m²</div></div><div><div class="k">La diferencia</div><div class="v">${ratio}×</div><div class="s">países con ${HEADLINE} fichas o más</div></div><div><div class="k">Comparados</div><div class="v">${countries.length}</div><div class="s">países y ${coasts.length} costas</div></div></div>
<p><b>Los mismos 100.000 $ compran unas ${ratio} veces más superficie en primera línea en ${esc(esCountry(most.c))} que en ${esc(esCountry(least.c))}.</b> Esa comparación usa solo los países con al menos ${HEADLINE} fichas que indican superficie construida; la lista completa está abajo.</p>` : ""}
${chart(true)}
<h2>Por país</h2>
${tblCountries(true)}
<h2>Por costa</h2>
<p>Donde tenemos al menos ${MIN_ROW} casas con superficie indicada en la misma costa.</p>
${tblCoasts(true)}
<p><a class="btn ghost" href="${SPACE_EN}data.csv" download>Descargar el CSV</a> <a class="btn ghost" href="/es/presupuesto/">Qué entra en mi presupuesto</a></p>
<h2>Cómo se calcula</h2>
<p>Para cada ficha dividimos el precio pedido en dólares entre la superficie construida que indica el vendedor y tomamos la mediana del país o de la costa. "m² por 100.000 $" es 100.000 dividido entre esa mediana: describe una casa típica de allí, no la mejor oportunidad, que está en la última columna. Se quedan fuera los terrenos y las fichas sin superficie construida; una fila necesita ${MIN_ROW} fichas con superficie, y las marcadas con * tienen menos de ${SMALL}, así que una sola ficha las mueve.</p>
<p>Son precios pedidos, no de venta, y cada casa pasó la misma prueba: las palabras del vendedor sitúan el edificio en la playa. Los gastos de compra van aparte y están en <a href="/es/costes/">la página de costes</a>. Se puede citar y republicar libremente bajo CC BY 4.0 con un enlace a esta página.</p>
<h2>Preguntas</h2>
${faqHtml(faqEs)}
<p class="note">Se reconstruye cada día a partir de las fichas, la última vez el ${today}. Mira también el <a href="/es/indice-primera-linea/">índice de primera línea</a>, <a href="/es/precio/under-100k/">primera línea por menos de 100.000 $</a> y <a href="/es/costa/">todas las costas</a>.</p>`,
    jsonld: [breadcrumbLD([HE, [SPACE_ES, "Qué se compra con 100.000 $"]]), ds, faqLD(faqEs)],
  }));
  console.log(`space: ${countries.length} countries and ${coasts.length} coasts priced per m², ${SPACE_EN} and ${SPACE_ES}`);
}
