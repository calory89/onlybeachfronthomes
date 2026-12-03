/* The Beachfront Living Index, added 3 December 2026 at Carlos's request.

   The Beachfront Property Index (/beachfront-index/) answers one question: what
   does a home on the sand cost, country by country. This one answers the
   question a buyer asks next: where is it best to actually live on the beach,
   all things counted. Price is one factor of nine.

   Nothing here is estimated by hand. Every factor comes from a source a reader
   can check:
   - price: the seller-quoted asking prices of the listings in the index
   - warmth, rain: ERA5 reanalysis via Open-Meteo, daily values 2021-2025,
     measured at each listing's own pin (data/climate.json)
   - sea temperature: Open-Meteo marine model, 2024 hourly mean, nearest sea cell
   - access: straight-line distance to the nearest airport with scheduled
     flights (OurAirports, the same figure each listing page shows)
   - who can own, buying costs, storm exposure: the tables this site already
     publishes at /ownership/, /costs/ and on every country page.
   A country needs two or more listings to be ranked, as in the property index.

   Each article under /beachfront-living-index/ is generated from the same
   numbers, so it updates itself every day with the inventory. */
import fs from "node:fs";
import path from "node:path";
import { esc, money, listingPath, countryPath, airportsNear } from "./lib.mjs";
import { esListingPath, esCountryPath, esCountry } from "./i18n.mjs";
import { NAV_ES, FOOTER_ES } from "./es.mjs";

const median = v => { const s = v.filter(x => typeof x === "number" && isFinite(x)).sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const usdEs = n => Math.round(n).toLocaleString("es-ES", { useGrouping: "always" }) + " $";
const fmt = (n, es) => Math.round(n).toLocaleString(es ? "es-ES" : "en-US", { useGrouping: "always" });

const STORM = {
  atlantic_hurricane: 1, indian_cyclone: 1, pacific_cyclone: 1, nw_pacific_typhoon: 1, australia_north_cyclone: 1,
  mediterranean_storm: 0.4, atlantic_storm_erosion: 0.4, north_sea_surge: 0.4, red_sea_flood: 0.4,
  se_asia_monsoon_tsunami: 0.5, nz_extropical: 0.4, post_tropical_north_atlantic: 0.5, tropical_outside_belt: 0.15,
};
const OWN_SCORE = { direct: 100, conditional: 60, structure: 30 };
const OWN_EN = { direct: "Yes, directly", conditional: "With conditions", structure: "Through a structure" };
const OWN_ES = { direct: "Sí, directamente", conditional: "Con condiciones", structure: "Mediante estructura" };

/* weight, field, higher is better */
const FACTORS = [
  ["price", 25, false], ["warm", 20, true], ["sea", 15, true], ["dry", 10, true], ["access", 10, false],
  ["own", 10, true], ["costs", 5, false], ["storm", 5, false],
];

export function computeLiving(ctx) {
  const { root, inv, COSTS = {}, OWN_RULES = [], RISK = { byCountry: {} }, COORDS = { byId: {} } } = ctx;
  const file = path.join(root, "data/climate.json");
  const CLIM = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).byId || {} : {};
  const listing = inv.map(p => {
    const cc = (COORDS.byId || {})[p.id];
    const ap = cc ? airportsNear(cc) : null;
    return { p, c: CLIM[p.id] || {}, km: ap && ap.near ? ap.near.km : null, ap: ap && ap.near };
  });
  const rows = [...new Set(inv.map(p => p.country))].map(country => {
    const L = listing.filter(x => x.p.country === country);
    const rule = OWN_RULES.find(r => r[1] === country);
    const co = COSTS[country];
    const cheapest = L.reduce((m, x) => x.p.usd < m.p.usd ? x : m, L[0]).p;
    return {
      country, flag: L[0].p.flag, n: L.length, cheapest,
      price: median(L.map(x => x.p.usd)),
      warm: median(L.map(x => x.c.warm_days)),
      cold: median(L.map(x => x.c.coldest_month_tmax)), rain: median(L.map(x => x.c.rain_days)),
      sea: median(L.map(x => x.c.sst)), access: median(L.map(x => x.km)),
      ownMode: rule ? rule[2] : null, own: rule ? OWN_SCORE[rule[2]] : null,
      costs: co ? (co.lo + co.hi) / 2 : null, costsTxt: co ? `${co.lo}-${co.hi}%` : "",
      storm: STORM[(RISK.byCountry || {})[country]] ?? null,
    };
  }).filter(r => r.n >= 2);
  /* a country is ranked only once its climate has been measured at one of its
     listings; until then it is named below the table, not scored on half a picture */
  const pending = rows.filter(r => r.warm == null || r.sea == null).map(r => r.country).sort();
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].warm == null || rows[i].sea == null) rows.splice(i, 1);
  rows.forEach(r => { r.dry = r.rain == null ? null : 365 - r.rain; });
  /* percentile rank 0-100 per factor; a missing value drops the factor and the
     remaining weights are rescaled for that country */
  const pr = {};
  for (const [f, , hi] of FACTORS) {
    const vals = rows.map(r => r[f]).filter(v => v != null).sort((a, b) => a - b);
    pr[f] = v => {
      if (v == null || vals.length < 2) return null;
      const below = vals.filter(x => x < v).length, eq = vals.filter(x => x === v).length;
      const p = 100 * (below + (eq - 1) / 2) / (vals.length - 1);
      return hi ? p : 100 - p;
    };
  }
  for (const r of rows) {
    let s = 0, w = 0; r.parts = {};
    for (const [f, wt] of FACTORS) { const v = pr[f](r[f]); r.parts[f] = v; if (v != null) { s += v * wt; w += wt; } }
    r.score = w ? Math.round(s / w) : 0;
    r.coverage = w;
  }
  rows.sort((a, b) => b.score - a.score || a.price - b.price);
  rows.forEach((r, i) => r.rank = i + 1);
  return { rows, listing, pending, hasClimate: Object.keys(CLIM).length > 0 };
}

export function generateLiving(ctx) {
  const { root, inv, layout, write, breadcrumbLD } = ctx;
  const { rows, listing, pending, hasClimate } = computeLiving(ctx);
  if (!rows.length || !hasClimate) { console.log("living index: no climate data, pages not written"); return; }
  const H = ["/", "Home"], HE = ["/es/", "Inicio"];
  const today = new Date().toISOString().slice(0, 10), month = today.slice(0, 7);
  const monthEn = new Date(today).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthEs = new Date(today).toLocaleString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  const BASE = "/beachfront-living-index/", BASE_ES = "/es/indice-de-vida-en-primera-linea/";
  const cName = (c, es) => esc(es ? esCountry(c) : c);
  const cLink = (r, es) => `<a href="${es ? esCountryPath(r.country) : countryPath(r.country)}">${r.flag} ${cName(r.country, es)}</a>`;
  const usd = (n, es) => n == null ? "–" : (es ? usdEs(n) : money(Math.round(n)));
  const n0 = (v, es, suf = "") => v == null ? "–" : fmt(v, es) + suf;

  /* CSV */
  const head = "rank,country,score,listings,median_usd,days_over_24c,coldest_month_max_c,rain_days_year,sea_temp_c,airport_km_median,foreign_ownership,buying_costs_pct,month";
  const csv = [head].concat(rows.map(r => [r.rank, r.country, r.score, r.n, Math.round(r.price), r.warm ?? "", r.cold ?? "", r.rain ?? "", r.sea ?? "", r.access ?? "", r.ownMode ?? "", r.costsTxt, month]
    .map(v => /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(","))).join("\n");
  fs.mkdirSync(path.join(root, "public/beachfront-living-index"), { recursive: true });
  fs.writeFileSync(path.join(root, `public/beachfront-living-index/${month}.csv`), csv + "\n");

  const bar = (v) => `<span style="display:inline-block;width:56px;height:6px;border-radius:3px;background:var(--line2);vertical-align:middle;margin-right:6px;overflow:hidden"><span style="display:block;height:100%;width:${Math.max(4, v)}%;background:var(--s1,#1e6bc9)"></span></span>`;
  const table = (es) => `<div class="tbl"><table class="sortable"><thead><tr>
<th>#</th><th>${es ? "País" : "Country"}</th><th>${es ? "Puntuación" : "Score"}</th><th>${es ? "Precio mediano" : "Median price"}</th><th>${es ? "Días de lluvia/año" : "Rain days/year"}</th><th>${es ? "Días &gt; 24 °C" : "Days over 24 °C"}</th><th>${es ? "Mar (°C)" : "Sea (°C)"}</th><th>${es ? "Aeropuerto (km)" : "Airport (km)"}</th><th>${es ? "Extranjeros" : "Foreigners own"}</th><th>${es ? "Gastos" : "Costs"}</th></tr></thead><tbody>
${rows.map(r => `<tr><td data-v="${r.rank}">${r.rank}</td><td>${cLink(r, es)}</td><td data-v="${r.score}">${bar(r.score)}<b>${r.score}</b></td><td data-v="${Math.round(r.price)}">${usd(r.price, es)}</td><td data-v="${r.rain ?? 999}">${n0(r.rain, es)}</td><td data-v="${r.warm ?? 0}">${n0(r.warm, es)}</td><td data-v="${r.sea ?? 0}">${r.sea == null ? "–" : r.sea.toFixed(1)}</td><td data-v="${r.access ?? 9999}">${n0(r.access, es)}</td><td>${esc((es ? OWN_ES : OWN_EN)[r.ownMode] || "–")}</td><td>${esc(r.costsTxt)}</td></tr>`).join("\n")}
</tbody></table></div>`;
  const cards = (es) => `<ol class="grid" style="list-style:none;padding:0;margin:18px 0">${rows.slice(0, 6).map(r => `<li class="tile" style="padding:16px"><a href="${es ? esCountryPath(r.country) : countryPath(r.country)}" style="display:block">
<span class="note">#${r.rank}</span><br><b style="font-size:20px">${r.flag} ${cName(r.country, es)}</b><br>
<span style="font-size:28px;font-weight:700">${r.score}</span><span class="note"> / 100</span><br>
<span class="note">${es ? "Mediana" : "Median"} ${usd(r.price, es)} · ${n0(r.warm, es)} ${es ? "días de calor" : "warm days"} · ${es ? "mar" : "sea"} ${r.sea == null ? "–" : r.sea.toFixed(0) + " °C"}</span></a></li>`).join("")}</ol>`;
  const method = (es) => es ? `<h2>Cómo se calcula</h2>
<p>Ocho factores, cada uno convertido en un percentil entre los ${rows.length} países con dos fichas o más (0 el peor, 100 el mejor), y sumados con estos pesos:</p>
<ul class="plain"><li><b>Precio, 25%.</b> Precio pedido mediano de nuestras fichas, todas verificadas en primera línea.</li><li><b>Calor, 20%.</b> Días al año con máxima de 24 °C o más.</li><li><b>Mar, 15%.</b> Temperatura media del agua.</li><li><b>Días secos, 10%.</b> Días al año sin lluvia apreciable (menos de 1 mm).</li><li><b>Acceso, 10%.</b> Distancia en línea recta al aeropuerto con vuelos regulares más cercano.</li><li><b>Propiedad, 10%.</b> Si un extranjero puede tener la casa a su nombre (<a href="/es/propiedad-extranjera/">nuestra tabla</a>).</li><li><b>Gastos de compra, 5%.</b> Punto medio de <a href="/es/costes/">nuestra tabla de costes</a>.</li><li><b>Tormentas, 5%.</b> Exposición a huracanes, ciclones o tifones según el perfil de riesgo de cada país.</li></ul>
<p><b>Fuentes.</b> Clima: reanálisis ERA5 vía Open-Meteo, valores diarios 2021–2025 medidos en la ubicación de cada ficha; los días de lluvia son modelizados y en el trópico suelen salir más altos que en una estación meteorológica, pero comparan bien entre lugares. Mar: modelo marino de Open-Meteo, media horaria de 2024 en la celda de mar más cercana. Aeropuertos: OurAirports. Cada cifra de país es la mediana de sus fichas, así que una muestra pequeña la mueve.</p>
<p>Libre para citar y republicar bajo CC BY 4.0, con un enlace a esta página. <a class="btn ghost" href="${BASE}${month}.csv" download>Descargar el CSV</a></p>` : `<h2>How it is calculated</h2>
<p>Eight factors, each turned into a percentile among the ${rows.length} countries with two or more listings (0 the worst, 100 the best), and added with these weights:</p>
<ul class="plain"><li><b>Price, 25%.</b> Median asking price of our listings, every one verified as beachfront.</li><li><b>Warmth, 20%.</b> Days a year with a high of 24 °C or more.</li><li><b>Sea, 15%.</b> Mean water temperature.</li><li><b>Dry days, 10%.</b> Days a year without meaningful rain (under 1 mm).</li><li><b>Access, 10%.</b> Straight-line distance to the nearest airport with scheduled flights.</li><li><b>Ownership, 10%.</b> Whether a foreigner can hold the home in their own name (<a href="/ownership/">our table</a>).</li><li><b>Buying costs, 5%.</b> Midpoint of <a href="/costs/">our cost table</a>.</li><li><b>Storms, 5%.</b> Exposure to hurricanes, cyclones or typhoons from each country's risk profile.</li></ul>
<p><b>Sources.</b> Climate: ERA5 reanalysis via Open-Meteo, daily values 2021–2025 taken at each listing's own location; rain days are modelled and in the tropics run higher than a weather station's, but they compare fairly between places. Sea: Open-Meteo marine model, 2024 hourly mean at the nearest sea cell. Airports: OurAirports. Each country figure is the median of its listings, so a small sample moves it.</p>
<p>Free to quote and republish under CC BY 4.0, with a link to this page. <a class="btn ghost" href="${BASE}${month}.csv" download>Download the CSV</a></p>`;

  /* ── articles: generated from the same numbers ── */
  const pick = (arr, k) => arr.filter(r => r[k] != null);
  const firstPick = (L) => L.reduce((m, x) => x.usd < m.usd ? x : m, L[0]);
  const cheapestIn = (c) => firstPick(inv.filter(p => p.country === c));
  const li = (r, es, extra) => { const ch = cheapestIn(r.country); return `<li><b>${cLink(r, es)}</b>: ${extra}. ${es ? "La más barata del índice" : "Cheapest in the index"}: <a href="${es ? esListingPath(ch) : listingPath(ch)}">${esc(es ? (ch.name_es || ch.name) : ch.name)}</a>, ${usd(ch.usd, es)}.</li>`; };
  const near = listing.filter(x => x.km != null && x.km <= 30).sort((a, b) => a.p.usd - b.p.usd).slice(0, 20);
  const ARTICLES = [
    {
      slug: "fewest-rainy-days", slugEs: "menos-dias-de-lluvia",
      en: ["Beachfront with the fewest rainy days", "Countries ranked by modelled days of rain a year at each listing's own location, driest first, with the cheapest verified beachfront home in each."],
      es: ["Primera línea con menos días de lluvia", "Países ordenados por días de lluvia al año modelizados en la ubicación de cada ficha, del más seco al menos, con la casa de primera línea verificada más barata de cada uno."],
      rows: pick(rows, "rain").sort((a, b) => a.rain - b.rain).slice(0, 12),
      line: (r, es) => `${n0(r.rain, es)} ${es ? "días de lluvia al año" : "rainy days a year"}`,
    },
    {
      slug: "warm-all-year", slugEs: "calor-todo-el-ano",
      en: ["Beachfront where winter never comes", "Countries where even the coldest month averages a high of 24 °C or more, cheapest first by median price."],
      es: ["Primera línea donde no llega el invierno", "Países donde incluso el mes más frío tiene una máxima media de 24 °C o más, ordenados por precio mediano."],
      rows: pick(rows, "cold").filter(r => r.cold >= 24).sort((a, b) => a.price - b.price),
      line: (r, es) => `${es ? "mes más frío" : "coldest month"} ${r.cold.toFixed(0)} °C, ${es ? "mediana" : "median"} ${usd(r.price, es)}`,
    },
    {
      slug: "warmest-sea", slugEs: "mar-mas-caliente",
      en: ["The warmest sea you can live in front of", "Mean sea temperature at the nearest sea cell to each listing, warmest first."],
      es: ["El mar más caliente frente al que se puede vivir", "Temperatura media del mar en la celda más cercana a cada ficha, de más caliente a menos."],
      rows: pick(rows, "sea").sort((a, b) => b.sea - a.sea).slice(0, 12),
      line: (r, es) => `${es ? "mar a" : "sea at"} ${r.sea.toFixed(1)} °C`,
    },
    {
      slug: "own-it-in-your-name", slugEs: "a-tu-nombre",
      en: ["Beachfront a foreigner can own outright, ranked", "Countries where a foreign buyer holds the home directly in their own name, in Living Index order."],
      es: ["Primera línea que un extranjero puede tener a su nombre", "Países donde un comprador extranjero tiene la casa directamente a su nombre, en el orden del índice."],
      rows: rows.filter(r => r.ownMode === "direct"),
      line: (r, es) => `${es ? "puntuación" : "score"} ${r.score}/100, ${es ? "mediana" : "median"} ${usd(r.price, es)}`,
    },
  ];
  const articleLinks = (es) => `<ul class="plain">${ARTICLES.map(a => `<li><a href="${es ? BASE_ES + a.slugEs + "/" : BASE + a.slug + "/"}">${esc(es ? a.es[0] : a.en[0])}</a></li>`).join("")}<li><a href="${es ? BASE_ES + "cerca-de-un-aeropuerto/" : BASE + "close-to-an-airport/"}">${es ? "Primera línea a menos de 30 km de un aeropuerto" : "Beachfront within 30 km of an airport"}</a></li></ul>`;

  const ds = { "@context": "https://schema.org", "@type": "Dataset", name: `Beachfront Living Index, ${monthEn}`, description: "Where it is best to live on the beach: verified beachfront prices combined with warmth, rain, sea temperature, access, ownership rules, buying costs and storm exposure, by country.", url: "https://onlybeachfronthomes.com" + BASE, license: "https://creativecommons.org/licenses/by/4.0/", creator: { "@type": "Organization", name: "OnlyBeachfrontHomes" }, temporalCoverage: month, distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `https://onlybeachfronthomes.com${BASE}${month}.csv` }] };
  const top = rows[0];
  const alt = [{ lang: "en", href: BASE }, { lang: "es", href: BASE_ES }];

  write(BASE, layout({
    title: `Beachfront Living Index ${monthEn}: the best places to live on the beach | OnlyBeachfrontHomes`,
    desc: `${rows.length} countries ranked for living on the beach: verified beachfront prices, warm days, rain, sea temperature, airport access, who can own and buying costs. ${top.country} leads in ${monthEn}.`,
    canonical: BASE, crumbs: [H, [BASE, "Beachfront Living Index"]], alt, image: "/" + top.cheapest.img,
    body: `<h1>Beachfront Living Index, ${esc(monthEn)}</h1>
<p class="lead">Where is it best to actually live on the beach? We combined the price of verified beachfront homes with the things you feel every day you live there: warmth, rain, the sea, how far the airport is, whether you can own the house in your name, and what buying it costs. ${rows.length} countries, one score out of 100.</p>
<p><b>${esc(top.country)} ranks first this month</b> with ${top.score}/100, followed by ${rows.slice(1, 3).map(r => esc(r.country)).join(" and ")}.</p>
${cards(false)}
<h2>The full ranking</h2>
${table(false)}
${pending.length ? `<p class="note">Still being measured, ranked as soon as their climate data is in: ${pending.map(c => esc(c)).join(", ")}.</p>` : ""}
<h2>Read more from the index</h2>
${articleLinks(false)}
${method(false)}
<p class="note">Rebuilt every day from the live inventory; the month in the title is the month of the data. Prices are sellers' asking prices converted to US dollars. See also the <a href="/beachfront-index/">Beachfront Property Index</a>, which ranks countries by price alone.</p>`,
    jsonld: [breadcrumbLD([H, [BASE, "Beachfront Living Index"]]), ds],
  }));
  write(BASE_ES, layout({
    lang: "es", nav: NAV_ES, footer: FOOTER_ES,
    title: `Índice de vida en primera línea ${monthEs}: los mejores sitios para vivir en la playa | OnlyBeachfrontHomes`,
    desc: `${rows.length} países ordenados para vivir en la playa: precio de casas verificadas en primera línea, días de calor, lluvia, temperatura del mar, aeropuerto, quién puede comprar y gastos. Lidera ${esCountry(top.country)} en ${monthEs}.`,
    canonical: BASE_ES, crumbs: [HE, [BASE_ES, "Índice de vida en primera línea"]], alt, image: "/" + top.cheapest.img,
    body: `<h1>Índice de vida en primera línea, ${esc(monthEs)}</h1>
<p class="lead">¿Dónde es mejor vivir de verdad en la playa? Hemos combinado el precio de las casas verificadas en primera línea con lo que se nota cada día que vives allí: el calor, la lluvia, el mar, lo lejos que queda el aeropuerto, si puedes tener la casa a tu nombre y lo que cuesta comprarla. ${rows.length} países, una puntuación sobre 100.</p>
<p><b>${cName(top.country, true)} es primero este mes</b> con ${top.score}/100, seguido de ${rows.slice(1, 3).map(r => cName(r.country, true)).join(" y ")}.</p>
${cards(true)}
<h2>La clasificación completa</h2>
${table(true)}
${pending.length ? `<p class="note">Todavía en medición, se clasificarán en cuanto estén sus datos de clima: ${pending.map(c => esc(esCountry(c))).join(", ")}.</p>` : ""}
<h2>Más del índice</h2>
${articleLinks(true)}
${method(true)}
<p class="note">Se reconstruye cada día con el inventario; el mes del título es el de los datos. Los precios son los pedidos por el vendedor, en dólares. Ver también el <a href="/es/indice-primera-linea/">Índice de primera línea</a>, que ordena los países solo por precio.</p>`,
    jsonld: [breadcrumbLD([HE, [BASE_ES, "Índice de vida en primera línea"]]), ds],
  }));

  for (const a of ARTICLES) {
    const url = BASE + a.slug + "/", urlEs = BASE_ES + a.slugEs + "/";
    const al = [{ lang: "en", href: url }, { lang: "es", href: urlEs }];
    for (const es of [false, true]) {
      const [t, lead] = es ? a.es : a.en;
      const body = `<h1>${esc(t)}</h1>
<p class="lead">${esc(lead)} ${es ? `Datos de ${esc(monthEs)}, del` : `Data for ${esc(monthEn)}, from the`} <a href="${es ? BASE_ES : BASE}">${es ? "Índice de vida en primera línea" : "Beachfront Living Index"}</a>.</p>
${a.rows.length ? `<ol>${a.rows.map(r => li(r, es, a.line(r, es))).join("")}</ol>` : `<p>${es ? "Ningún país del índice cumple hoy esta condición." : "No country in the index meets this today."}</p>`}
<h2>${es ? "Más del índice" : "More from the index"}</h2>
${articleLinks(es)}
<p class="note">${es ? "Clima: ERA5 vía Open-Meteo (2021–2025) en la ubicación de cada ficha. Mar: modelo marino de Open-Meteo (2024). Cada cifra de país es la mediana de sus fichas. Se actualiza cada día." : "Climate: ERA5 via Open-Meteo (2021–2025) at each listing's location. Sea: Open-Meteo marine model (2024). Each country figure is the median of its listings. Updated every day."}</p>`;
      const crumbs = es ? [HE, [BASE_ES, "Índice de vida"], [urlEs, t]] : [H, [BASE, "Living Index"], [url, t]];
      write(es ? urlEs : url, layout({
        ...(es ? { lang: "es", nav: NAV_ES, footer: FOOTER_ES } : {}),
        title: `${t} (${es ? monthEs : monthEn}) | OnlyBeachfrontHomes`, desc: lead, canonical: es ? urlEs : url, crumbs, alt: al,
        body, jsonld: [breadcrumbLD(crumbs), { "@context": "https://schema.org", "@type": "Article", headline: t, dateModified: today, author: { "@type": "Organization", name: "OnlyBeachfrontHomes" }, publisher: { "@type": "Organization", name: "OnlyBeachfrontHomes" }, mainEntityOfPage: "https://onlybeachfronthomes.com" + (es ? urlEs : url) }],
      }));
    }
  }

  /* listing-level article: close to an airport */
  {
    const url = BASE + "close-to-an-airport/", urlEs = BASE_ES + "cerca-de-un-aeropuerto/";
    const al = [{ lang: "en", href: url }, { lang: "es", href: urlEs }];
    for (const es of [false, true]) {
      const t = es ? "Primera línea a menos de 30 km de un aeropuerto" : "Beachfront homes within 30 km of an airport";
      const lead = es ? "Casas verificadas en primera línea a menos de 30 km en línea recta de un aeropuerto con vuelos regulares, de la más barata a la más cara." : "Verified beachfront homes less than 30 km in a straight line from an airport with scheduled flights, cheapest first.";
      const body = `<h1>${esc(t)}</h1><p class="lead">${esc(lead)}</p>
<ol>${near.map(x => `<li><a href="${es ? esListingPath(x.p) : listingPath(x.p)}">${esc(es ? (x.p.name_es || x.p.name) : x.p.name)}</a> <span class="note">${x.p.flag} ${esc(x.p.loc)} · ${usd(x.p.usd, es)} · ${x.km} km ${es ? "a" : "to"} ${esc(x.ap.iata)} (${esc(x.ap.city || x.ap.name)})</span></li>`).join("")}</ol>
<p class="note">${es ? "Distancia en línea recta desde la ubicación de la ficha (OurAirports); por carretera es mayor." : "Straight-line distance from the listing's pin (OurAirports); the road is longer."}</p>
<h2>${es ? "Más del índice" : "More from the index"}</h2>${articleLinks(es)}`;
      const crumbs = es ? [HE, [BASE_ES, "Índice de vida"], [urlEs, t]] : [H, [BASE, "Living Index"], [url, t]];
      write(es ? urlEs : url, layout({ ...(es ? { lang: "es", nav: NAV_ES, footer: FOOTER_ES } : {}), title: `${t} | OnlyBeachfrontHomes`, desc: lead, canonical: es ? urlEs : url, crumbs, alt: al, body, jsonld: [breadcrumbLD(crumbs)] }));
    }
  }
  console.log(`living index: ${rows.length} countries ranked, climate on ${listing.filter(x => x.c.warm_days != null).length} of ${listing.length} listings, ${ARTICLES.length + 1} articles in two languages`);
}
