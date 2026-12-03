/* Pages built from what the index already knows, added 23 November 2026:
   the price watch, the monthly beachfront index (with a CSV), and the budget
   tool. Each has a Spanish twin with hreflang both ways. Nothing here is
   estimated: every number is computed from the listings, the seller-quoted
   prices, data/prices.json and data/linkcheck.json. */
import fs from "node:fs";
import path from "node:path";
import { esc, money, listingPath, countryPath, slug } from "./lib.mjs";
import { esListingPath, esCountryPath, esCountry } from "./i18n.mjs";
import { NAV_ES, FOOTER_ES } from "./es.mjs";

const median = v => { const s = v.slice().sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };
const usdEs = n => n.toLocaleString("es-ES",{useGrouping:"always"}) + " $";
const small = img => img.replace(/\.webp$/, "@480");


const alertForm = (es, cs, esCountry, esc) => `<section class="alertbox" style="border:1px solid var(--line2);border-radius:var(--r);padding:16px;margin:24px 0;background:var(--surface)">
<h2 style="margin-top:0">${es ? "Lista de espera: avisos de casas nuevas y bajadas" : "Waiting list: alerts for new homes and price drops"}</h2>
<p class="note">${es ? "Los avisos por email todavía no funcionan: hoy no se envía nada. Deja tu email y lo que buscas y serás de los primeros cuando empiecen. Nunca compartimos tu dirección." : "Email alerts are not running yet: nothing is sent today. Leave your address and what you are after, and you will be among the first when they start. Your address is never shared."}</p>
<form class="alertf" method="post" action="/api/lead" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end">
<input type="hidden" name="kind" value="alert"><input type="hidden" name="lang" value="${es ? "es" : "en"}"><input type="hidden" name="wants" value="new_and_drops">
<label style="position:absolute;left:-9999px" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<label>${es ? "Email" : "Email"}<br><input name="email" type="email" required autocomplete="email" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)"></label>
<label>${es ? "País" : "Country"}<br><select name="loc" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)"><option value="">${es ? "Cualquiera" : "Any"}</option>${cs.map(c => `<option value="${esc(c)}">${esc(es ? esCountry(c) : c)}</option>`).join("")}</select></label>
<label>${es ? "Precio máximo (USD)" : "Max price (USD)"}<br><input name="max" type="number" inputmode="numeric" min="0" step="10000" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;width:9em;background:var(--surface);color:var(--ink)"></label>
<button class="btn" type="submit">${es ? "Apuntarme" : "Join the list"}</button>
<p class="alertmsg" role="status" style="flex-basis:100%;margin:0"></p></form></section>
<script>document.querySelectorAll(".alertf").forEach(function(f){f.addEventListener("submit",function(e){e.preventDefault();var m=f.querySelector(".alertmsg"),es=${es};m.textContent=es?"Enviando…":"Sending…";fetch("/api/lead",{method:"POST",body:new FormData(f)}).then(function(r){return r.json()}).then(function(j){m.textContent=j.ok?(es?"Hecho. Estás en la lista para cuando empiecen los avisos.":"Done. You are on the list for when alerts start."):(j.error||"Error");if(j.ok){f.reset();if(window.gtag)gtag("event","alert_signup")}}).catch(function(){m.textContent=es?"No se pudo enviar. Inténtalo de nuevo.":"Could not send. Try again."})})})</script>`;

export function generateExtras2(ctx) {
  const { root, inv, layout, write, breadcrumbLD, COSTS = {}, PRICES = {}, LINK = { results: {} } } = ctx;
  const H = ["/", "Home"], HE = ["/es/", "Inicio"];
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const monthEn = new Date(today).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const monthEs = new Date(today).toLocaleString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
  const byId = Object.fromEntries(inv.map(p => [p.id, p]));
  const allCs = [...new Set(inv.map(p => p.country))].sort();

  /* ── 1. price watch ── */
  {
    const changes = [];
    for (const [id, h] of Object.entries(PRICES)) {
      const p = byId[id]; if (!p || !Array.isArray(h) || h.length < 2) continue;
      for (let i = 1; i < h.length; i++) changes.push({ p, from: h[i - 1].usd, to: h[i].usd, on: h[i].on });
    }
    changes.sort((a, b) => b.on.localeCompare(a.on) || (a.to - a.from) / a.from - (b.to - b.from) / b.from);
    const drops = changes.filter(c => c.to < c.from), rises = changes.filter(c => c.to > c.from);
    const mismatch = Object.values(LINK.results || {}).filter(r => r.state === "live" && r.price_on_page === false && byId[r.id]).map(r => byId[r.id]);
    const tracked = Object.keys(PRICES).filter(id => byId[id]).length;
    const since = Object.values(PRICES).map(h => (h[0] || {}).on).filter(Boolean).sort()[0] || today;
    const pct = c => Math.round(100 * (c.to - c.from) / c.from);
    const rowEn = c => `<tr><td><a href="${listingPath(c.p)}">${esc(c.p.name)}</a><br><span class="note">${c.p.flag} ${esc(c.p.loc)}</span></td><td data-v="${c.from}">${money(c.from)}</td><td data-v="${c.to}">${money(c.to)}</td><td data-v="${pct(c)}"><b>${pct(c) > 0 ? "+" : ""}${pct(c)}%</b></td><td>${esc(c.on)}</td></tr>`;
    const rowEs = c => `<tr><td><a href="${esListingPath(c.p)}">${esc(c.p.name_es || c.p.name)}</a><br><span class="note">${c.p.flag} ${esc(c.p.loc)}</span></td><td data-v="${c.from}">${usdEs(c.from)}</td><td data-v="${c.to}">${usdEs(c.to)}</td><td data-v="${pct(c)}"><b>${pct(c) > 0 ? "+" : ""}${pct(c)}%</b></td><td>${esc(c.on)}</td></tr>`;
    const tbl = (rows, es) => `<div class="tbl"><table class="sortable"><thead><tr><th>${es ? "Ficha" : "Listing"}</th><th>${es ? "Antes" : "Was"}</th><th>${es ? "Ahora" : "Now"}</th><th>${es ? "Cambio" : "Change"}</th><th>${es ? "Fecha" : "Date"}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const url = "/price-watch/", urlEs = "/es/vigilancia-de-precios/";
    const alt = [{ lang: "en", href: url }, { lang: "es", href: urlEs }];
    write(url, layout({
      title: `Beachfront price drops and rises, tracked daily | OnlyBeachfrontHomes`,
      desc: `Every price change on the ${tracked} beachfront homes we track, with the date it happened. ${drops.length} drops and ${rises.length} rises recorded since ${since}.`,
      canonical: url, crumbs: [H, [url, "Price watch"]], alt,
      body: `<h1>Price watch</h1>
<p class="lead">Every price change on the ${tracked} beachfront homes in the index, newest first. We record the price the day a listing goes in and every day after that, so a drop shows here with its date.</p>
<div class="stat"><div><div class="k">Tracked</div><div class="v">${tracked}</div><div class="s">since ${esc(since)}</div></div><div><div class="k">Price drops</div><div class="v">${drops.length}</div></div><div><div class="k">Price rises</div><div class="v">${rises.length}</div></div><div><div class="k">Worth a second look</div><div class="v">${mismatch.length}</div><div class="s">price no longer found on the seller's page</div></div></div>
<h2>Price drops</h2>
${drops.length ? tbl(drops.map(rowEn).join(""), false) : `<p>No drop recorded yet. Tracking started on ${esc(since)}; this table fills itself as prices move, and the page is rebuilt every day.</p>`}
<h2>Price rises</h2>
${rises.length ? tbl(rises.map(rowEn).join(""), false) : `<p>None recorded yet.</p>`}
<h2>Worth a second look</h2>
<p>On these listings the seller's page is still up, but the price we publish no longer appears on it. That usually means the price changed, sometimes only that the page now writes it differently. Check the seller's page before you rely on our figure.</p>
${mismatch.length ? `<ul class="plain">${mismatch.map(p => `<li><a href="${listingPath(p)}">${esc(p.name)}</a> <span class="note">${p.flag} ${esc(p.loc)} · we show ${money(p.usd)} · <a href="${esc(p.url)}" rel="nofollow noopener" target="_blank">seller's page</a></span></li>`).join("")}</ul>` : "<p>None today.</p>"}
${alertForm(false, allCs, esCountry, esc)}
<p class="note">Prices are converted to US dollars at the reference rate noted on each listing. A change caused only by the exchange rate is not shown here.</p>`,
      jsonld: [breadcrumbLD([H, [url, "Price watch"]])],
    }));
    write(urlEs, layout({
      lang: "es", nav: NAV_ES, footer: FOOTER_ES,
      title: `Bajadas y subidas de precio en primera línea, cada día | OnlyBeachfrontHomes`,
      desc: `Cada cambio de precio en las ${tracked} casas de primera línea que seguimos, con su fecha. ${drops.length} bajadas y ${rises.length} subidas desde el ${since}.`,
      canonical: urlEs, crumbs: [HE, [urlEs, "Vigilancia de precios"]], alt,
      body: `<h1>Vigilancia de precios</h1>
<p class="lead">Cada cambio de precio en las ${tracked} casas de primera línea del índice, de la más reciente a la más antigua. Anotamos el precio el día que entra una ficha y cada día después, así que una bajada aparece aquí con su fecha.</p>
<div class="stat"><div><div class="k">Seguidas</div><div class="v">${tracked}</div><div class="s">desde el ${esc(since)}</div></div><div><div class="k">Bajadas</div><div class="v">${drops.length}</div></div><div><div class="k">Subidas</div><div class="v">${rises.length}</div></div><div><div class="k">Para revisar</div><div class="v">${mismatch.length}</div><div class="s">el precio ya no aparece en la web del vendedor</div></div></div>
<h2>Bajadas de precio</h2>
${drops.length ? tbl(drops.map(rowEs).join(""), true) : `<p>Todavía no hay ninguna bajada registrada. El seguimiento empezó el ${esc(since)}; la tabla se llena sola cuando se mueven los precios y la página se reconstruye cada día.</p>`}
<h2>Subidas de precio</h2>
${rises.length ? tbl(rises.map(rowEs).join(""), true) : `<p>Ninguna todavía.</p>`}
<h2>Para revisar</h2>
<p>En estas fichas la web del vendedor sigue publicada, pero el precio que mostramos ya no aparece en ella. Normalmente significa que el precio cambió; a veces solo que ahora lo escribe de otra forma. Compruébalo antes de fiarte de nuestra cifra.</p>
${mismatch.length ? `<ul class="plain">${mismatch.map(p => `<li><a href="${esListingPath(p)}">${esc(p.name_es || p.name)}</a> <span class="note">${p.flag} ${esc(p.loc)} · mostramos ${usdEs(p.usd)} · <a href="${esc(p.url)}" rel="nofollow noopener" target="_blank">web del vendedor</a></span></li>`).join("")}</ul>` : "<p>Ninguna hoy.</p>"}
${alertForm(true, allCs, esCountry, esc)}
<p class="note">Los precios se convierten a dólares al cambio de referencia indicado en cada ficha. Un cambio debido solo al tipo de cambio no aparece aquí.</p>`,
      jsonld: [breadcrumbLD([HE, [urlEs, "Vigilancia de precios"]])],
    }));
  }

  /* ── 2. the monthly beachfront index ── */
  {
    const rows = [...new Set(inv.map(p => p.country))].map(c => {
      const l = inv.filter(p => p.country === c);
      const cheapest = l.reduce((m, p) => p.usd < m.usd ? p : m, l[0]);
      const perM2 = l.filter(p => p.built > 0).map(p => p.usd / p.built);
      const perFront = l.filter(p => p.frontage > 0).map(p => p.usd / p.frontage);
      const co = COSTS[c];
      return { c, flag: l[0].flag, n: l.length, cheapest, med: median(l.map(p => p.usd)), m2: perM2.length >= 3 ? Math.round(median(perM2)) : null, front: perFront.length ? Math.round(Math.min(...perFront)) : null, costs: co ? `${co.lo}-${co.hi}%` : "" };
    }).filter(r => r.n >= 2).sort((a, b) => a.cheapest.usd - b.cheapest.usd);
    const csv = ["country,listings,cheapest_usd,cheapest_listing,median_usd,median_usd_per_m2_built,cheapest_usd_per_m_frontage,buying_costs_pct,month"]
      .concat(rows.map(r => [r.c, r.n, r.cheapest.usd, "https://onlybeachfronthomes.com" + listingPath(r.cheapest), r.med, r.m2 ?? "", r.front ?? "", r.costs, month].map(v => /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(","))).join("\n");
    fs.mkdirSync(path.join(root, "public/beachfront-index"), { recursive: true });
    fs.writeFileSync(path.join(root, `public/beachfront-index/${month}.csv`), csv + "\n");
    const top = rows.slice(0, 15), max = Math.max(...top.map(r => r.cheapest.usd));
    const chart = (es) => `<figure class="ixchart" style="margin:18px 0"><figcaption class="note" style="margin-bottom:8px">${es ? "Primera línea más barata por país, " + monthEs : "Cheapest beachfront by country, " + monthEn}</figcaption>${top.map(r => `<div style="display:grid;grid-template-columns:minmax(90px,30%) 1fr;gap:8px;align-items:center;margin:4px 0;font-size:14px"><span>${r.flag} ${esc(es ? esCountry(r.c) : r.c)}</span><span style="display:flex;align-items:center;gap:6px"><span style="display:inline-block;height:14px;border-radius:3px;background:var(--s1,#1e6bc9);width:${Math.max(3, Math.round(70 * r.cheapest.usd / max))}%"></span><span style="white-space:nowrap">${es ? usdEs(r.cheapest.usd) : money(r.cheapest.usd)}</span></span></div>`).join("")}</figure>`;
    const tblEn = `<div class="tbl"><table class="sortable"><thead><tr><th>Country</th><th>Listings</th><th>Cheapest</th><th>Median</th><th>Median per m² built</th><th>Cheapest per metre of beach</th><th>Buying costs</th></tr></thead><tbody>${rows.map(r => `<tr><td><a href="${countryPath(r.c)}">${r.flag} ${esc(r.c)}</a></td><td>${r.n}</td><td data-v="${r.cheapest.usd}"><a href="${listingPath(r.cheapest)}">${money(r.cheapest.usd)}</a></td><td data-v="${r.med}">${money(r.med)}</td><td data-v="${r.m2 || 0}">${r.m2 ? money(r.m2) : "n/a"}</td><td data-v="${r.front || 0}">${r.front ? money(r.front) : "n/a"}</td><td>${esc(r.costs)}</td></tr>`).join("")}</tbody></table></div>`;
    const tblEs = `<div class="tbl"><table class="sortable"><thead><tr><th>País</th><th>Fichas</th><th>La más barata</th><th>Mediana</th><th>Mediana por m² construido</th><th>Más barata por metro de playa</th><th>Gastos de compra</th></tr></thead><tbody>${rows.map(r => `<tr><td><a href="${esCountryPath(r.c)}">${r.flag} ${esc(esCountry(r.c))}</a></td><td>${r.n}</td><td data-v="${r.cheapest.usd}"><a href="${esListingPath(r.cheapest)}">${usdEs(r.cheapest.usd)}</a></td><td data-v="${r.med}">${usdEs(r.med)}</td><td data-v="${r.m2 || 0}">${r.m2 ? usdEs(r.m2) : "s/d"}</td><td data-v="${r.front || 0}">${r.front ? usdEs(r.front) : "s/d"}</td><td>${esc(r.costs)}</td></tr>`).join("")}</tbody></table></div>`;
    const cheapestAll = rows[0];
    const ds = { "@context": "https://schema.org", "@type": "Dataset", name: `Beachfront property index, ${monthEn}`, description: `Cheapest and median asking price of verified beachfront homes by country, ${monthEn}.`, url: "https://onlybeachfronthomes.com/beachfront-index/", license: "https://creativecommons.org/licenses/by/4.0/", creator: { "@type": "Organization", name: "OnlyBeachfrontHomes" }, temporalCoverage: month, distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `https://onlybeachfronthomes.com/beachfront-index/${month}.csv` }] };
    const url = "/beachfront-index/", urlEs = "/es/indice-primera-linea/";
    const alt = [{ lang: "en", href: url }, { lang: "es", href: urlEs }];
    write(url, layout({
      title: `Beachfront Property Index, ${monthEn}: cheapest by country | OnlyBeachfrontHomes`,
      desc: `The cheapest verified beachfront home in each of ${rows.length} countries, the median price and the price per metre of beach. ${monthEn}, free CSV.`,
      canonical: url, crumbs: [H, [url, "Beachfront index"]], alt, image: "/" + cheapestAll.cheapest.img,
      body: `<h1>Beachfront Property Index, ${esc(monthEn)}</h1>
<p class="lead">What it costs to buy a home that actually sits on the beach, country by country, from the ${inv.length} listings in the index. Every listing behind these numbers quotes the seller's own words placing it on the shore.</p>
<p><b>The cheapest beachfront in the index this month is in ${esc(cheapestAll.c)}:</b> <a href="${listingPath(cheapestAll.cheapest)}">${esc(cheapestAll.cheapest.name)}</a>, ${money(cheapestAll.cheapest.usd)}.</p>
${chart(false)}
<h2>Every country with two or more listings</h2>
${tblEn}
<p><a class="btn ghost" href="/beachfront-index/${month}.csv" download>Download the CSV</a> <a class="btn ghost" href="/what-100k-buys-on-the-beach/">What $100,000 buys, by country</a> <a class="btn ghost" href="/beachfront-living-index/">Beachfront Living Index</a></p>
<h2>How to read it, and how to use it</h2>
<p>"Cheapest" is the lowest asking price we have verified, not the cheapest home in the country. The median is across our listings in that country, so a small sample moves it. Per m² figures need at least three listings that state a built area. Free to quote and republish under CC BY 4.0, with a link to this page.</p>
<p class="note">Rebuilt every day; the month in the title is the month of the data. Asking prices converted to US dollars at the reference rate on each listing.</p>`,
      jsonld: [breadcrumbLD([H, [url, "Beachfront index"]]), ds],
    }));
    write(urlEs, layout({
      lang: "es", nav: NAV_ES, footer: FOOTER_ES,
      title: `Índice de primera línea, ${monthEs}: la más barata por país | OnlyBeachfrontHomes`,
      desc: `La casa de primera línea verificada más barata en cada uno de ${rows.length} países, la mediana y el precio por metro de playa. ${monthEs}, CSV gratis.`,
      canonical: urlEs, crumbs: [HE, [urlEs, "Índice de primera línea"]], alt, image: "/" + cheapestAll.cheapest.img,
      body: `<h1>Índice de primera línea, ${esc(monthEs)}</h1>
<p class="lead">Lo que cuesta comprar una casa que de verdad está en la playa, país por país, a partir de las ${inv.length} fichas del índice. Cada ficha detrás de estas cifras cita las palabras del vendedor que la sitúan en la orilla.</p>
<p><b>La primera línea más barata del índice este mes está en ${esc(esCountry(cheapestAll.c))}:</b> <a href="${esListingPath(cheapestAll.cheapest)}">${esc(cheapestAll.cheapest.name_es || cheapestAll.cheapest.name)}</a>, ${usdEs(cheapestAll.cheapest.usd)}.</p>
${chart(true)}
<h2>Todos los países con dos fichas o más</h2>
${tblEs}
<p><a class="btn ghost" href="/beachfront-index/${month}.csv" download>Descargar el CSV</a> <a class="btn ghost" href="/es/que-se-compra-con-100000-dolares/">Qué se compra con 100.000 $</a> <a class="btn ghost" href="/es/indice-de-vida-en-primera-linea/">Índice de vida en primera línea</a></p>
<h2>Cómo leerlo y cómo usarlo</h2>
<p>"La más barata" es el precio más bajo que hemos verificado, no la casa más barata del país. La mediana es la de nuestras fichas en ese país, así que una muestra pequeña la mueve. Las cifras por m² necesitan al menos tres fichas que indiquen superficie construida. Se puede citar y republicar libremente bajo CC BY 4.0, con un enlace a esta página.</p>
<p class="note">Se reconstruye cada día; el mes del título es el de los datos. Precios pedidos convertidos a dólares al cambio de referencia de cada ficha.</p>`,
      jsonld: [breadcrumbLD([HE, [urlEs, "Índice de primera línea"]]), ds],
    }));
  }

  /* ── 3. what can I buy with my budget ── */
  {
    /* The calculator used to ship one array for both languages: both names,
       both paths, both country names, and the id, type and bedroom count that
       nothing on the page reads. Each page carries only the language it is
       written in now, and only the eight values the tiles use, which is 66 KB
       less for a phone to download and parse for exactly the same output. */
    const rows = (es) => inv.map(p => {
      const co = COSTS[p.country];
      return [es ? (p.name_es || p.name) : p.name, p.country, p.flag, p.usd,
              co ? co.lo : 0, co ? co.hi : 0, es ? esListingPath(p) : listingPath(p), small(p.img)];
    });
    /* The country name in Spanish, once per country rather than once per
       listing. The filter still matches on the English name, because that is
       what the select above it is built from. */
    const CNES = {};
    for (const p of inv) CNES[p.country] = esCountry(p.country);
    const js = (es) => `<script>(function(){var D=${JSON.stringify(rows(es)).replace(/</g, "\\u003c")},CN=${es ? JSON.stringify(CNES).replace(/</g, "\\u003c") : 0},ES=${es},f=document.getElementById("bf"),o=document.getElementById("bo"),c=document.getElementById("bc");
function m(n){return ES?Math.round(n).toLocaleString("es-ES",{useGrouping:"always"})+" $":"$"+Math.round(n).toLocaleString("en-US")}
function e(s){return String(s).replace(/[&<>"]/g,function(x){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[x]})}
function run(){var b=+document.getElementById("bb").value||0,cur=document.getElementById("bcur").value,r={USD:1,EUR:1.0992,GBP:1.31}[cur]||1,B=b*r,cty=document.getElementById("bcty").value;
var L=D.filter(function(d){return (!cty||d[1]===cty)&&d[3]*(1+d[5]/100)<=B}).sort(function(a,b){return b[3]-a[3]});
var n={};L.forEach(function(d){n[d[1]]=(n[d[1]]||0)+1});
c.textContent=b?(L.length?(ES?L.length+" casas entran con todos los gastos de compra, en "+Object.keys(n).length+" países.":L.length+" homes fit with every buying cost included, in "+Object.keys(n).length+" countries."):(ES?"Nada entra con ese presupuesto y los gastos de compra. La más barata del índice cuesta "+m(Math.min.apply(null,D.map(function(d){return d[3]*(1+d[4]/100)})))+" con gastos.":"Nothing fits that budget once buying costs are added. The cheapest in the index is "+m(Math.min.apply(null,D.map(function(d){return d[3]*(1+d[4]/100)})))+" all in.")):"";
o.innerHTML=L.slice(0,60).map(function(d){var lo=d[3]*(1+d[4]/100),hi=d[3]*(1+d[5]/100);return '<li class="tile"><a href="'+d[6]+'"><img src="/'+d[7]+'.webp" alt="" width="380" height="253" loading="lazy"><b>'+e(d[0])+'</b><br><span class="note">'+d[2]+' '+e(CN&&CN[d[1]]||d[1])+'</span><br>'+m(d[3])+' <span class="note">· '+(ES?"con gastos ":"all in ")+m(lo)+(hi>lo?"–"+m(hi):"")+'</span></a></li>'}).join("");
try{history.replaceState(null,"","?b="+b+"&cur="+cur+(cty?"&c="+encodeURIComponent(cty):""))}catch(x){}
if(window.gtag&&b)gtag("event","budget_search",{value:Math.round(B)})}
var q=new URLSearchParams(location.search);if(q.get("b"))document.getElementById("bb").value=q.get("b");if(q.get("cur"))document.getElementById("bcur").value=q.get("cur");if(q.get("c"))document.getElementById("bcty").value=q.get("c");
f.addEventListener("submit",function(ev){ev.preventDefault();run()});f.addEventListener("change",run);run();})();</script>`;
    const cs = [...new Set(inv.map(p => p.country))].sort();
    const form = (es) => `<form id="bf" class="fbar" style="display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:16px 0">
<label>${es ? "Mi presupuesto total" : "My total budget"}<br><input id="bb" type="number" inputmode="numeric" min="0" step="1000" value="250000" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;width:12em;background:var(--surface);color:var(--ink)"></label>
<label>${es ? "Moneda" : "Currency"}<br><select id="bcur" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)"><option>EUR</option><option>USD</option><option>GBP</option></select></label>
<label>${es ? "País" : "Country"}<br><select id="bcty" style="padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)"><option value="">${es ? "Todos" : "Any"}</option>${cs.map(c => `<option value="${esc(c)}">${esc(es ? esCountry(c) : c)}</option>`).join("")}</select></label>
<button class="btn" type="submit">${es ? "Ver qué entra" : "Show what fits"}</button></form>
<p id="bc" aria-live="polite" style="font-weight:600"></p><ul id="bo" class="grid" style="list-style:none;padding:0"></ul>`;
    const url = "/budget/", urlEs = "/es/presupuesto/";
    const alt = [{ lang: "en", href: url }, { lang: "es", href: urlEs }];
    write(url, layout({
      title: `What beachfront home can I buy with my budget? | OnlyBeachfrontHomes`,
      desc: `Type your total budget and see every verified beachfront home that fits once the buying costs of its country are added: taxes, notary, registry and lawyer.`,
      canonical: url, crumbs: [H, [url, "Budget"]], alt,
      body: `<h1>What can I buy on the beach with my budget?</h1>
<p class="lead">Put in the total you can spend. We add the buying costs of each country (transfer tax, notary, registry, lawyer: between 1% and 21% depending on the country) and show only the homes that still fit, dearest first, at the top of the range of costs so nothing surprises you.</p>
${form(false)}
<p class="note">EUR and GBP converted at the reference rates on our listings (EUR/USD 1.0992, GBP/USD 1.31). Buying costs are the ranges in <a href="/costs/">our cost table</a>; ongoing costs and mortgage fees are not included.</p>${alertForm(false, allCs, esCountry, esc)}${js(false)}`,
      jsonld: [breadcrumbLD([H, [url, "Budget"]])],
    }));
    write(urlEs, layout({
      lang: "es", nav: NAV_ES, footer: FOOTER_ES,
      title: `¿Qué casa en primera línea puedo comprar con mi presupuesto? | OnlyBeachfrontHomes`,
      desc: `Escribe tu presupuesto total y mira cada casa de primera línea verificada que entra una vez sumados los gastos de compra de su país: impuestos, notaría, registro y abogado.`,
      canonical: urlEs, crumbs: [HE, [urlEs, "Presupuesto"]], alt,
      body: `<h1>¿Qué puedo comprar en primera línea con mi presupuesto?</h1>
<p class="lead">Pon el total que puedes gastar. Sumamos los gastos de compra de cada país (impuesto de transmisión, notaría, registro, abogado: entre el 1% y el 21% según el país) y mostramos solo las casas que siguen entrando, de la más cara a la más barata, con el tope de gastos para que nada te sorprenda.</p>
${form(true)}
<p class="note">EUR y GBP convertidos al cambio de referencia de nuestras fichas (EUR/USD 1,0992, GBP/USD 1,31). Los gastos de compra son los rangos de <a href="/es/costes/">nuestra tabla de costes</a>; no incluyen gastos anuales ni de hipoteca.</p>${alertForm(true, allCs, esCountry, esc)}${js(true)}`,
      jsonld: [breadcrumbLD([HE, [urlEs, "Presupuesto"]])],
    }));
  }
}
