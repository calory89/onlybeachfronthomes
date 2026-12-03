/* La versión en español del índice. No es una traducción automática de la
   versión inglesa: la frase del vendedor se queda en su idioma original,
   porque es la prueba, y todo lo demás está escrito en español. */
import fs from "node:fs";
import path from "node:path";
import { esc, slug, OWN, TYPES, BANDS, bandOf, typeOf, countryPath, listingPath, regionPath, bandPath, typePath, SITE, BRAND, airportsNear, median, spreadHtml, placesHtml, heroSrcset, leadPhoto, leadFigure } from "./lib.mjs";
import { layout, breadcrumbLD, COASTS, coastPath, COAST_ES, ppmOf } from "./pages.mjs";
import { countryAlts, homeAlts } from "./defr.mjs";
import { esType } from "./es-types.mjs";
import { subsetsOf, subStats, enSubPath, esSubPath, TYPE_ES as SUB_TYPE_ES, BAND_ES, BAND_SHORT_ES, fitTitle, TYPE_CHECK as SUB_CHECK } from "./subpages.mjs";
import { ES, esCountry, esRegion, esCountryPath, esRegionPath, esBandPath, esTypePath, esListingPath, WRITTEN } from "./i18n.mjs";

const eur = n => Number(n).toLocaleString("es-ES",{useGrouping:"always"});
const usd = n => eur(n) + " USD";
/* A listing title Google can show whole: name, price and country when that
   fits in about 65 characters, then name and price, and only when the name
   alone is too long is it cut, at a comma or a word, never mid-word. */
const lcFirst = s => /^[A-ZÁÉÍÓÚ][a-záéíóúñ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const esTitle = (name, price, country) => {
  /* every page on this site is beachfront, so the phrase is the first thing
     to give up when the title is long; the place and the price stay */
  const compact = name.replace(/ (en (primera|primerísima) línea( de (playa|mar))?|frente (a la playa|al mar))(?=,|$| con | en )/g, "").replace(/\s{2,}/g, " ");
  for (const n of [name, compact]) {
    if (`${n}: ${price} en ${country}`.length <= 65) return `${n}: ${price} en ${country}`;
    if (`${n}: ${price}`.length <= 68) return `${n}: ${price}`;
  }
  if (compact.length <= 70) return compact;
  let cut = compact.slice(0, 68).replace(/\s+\S*$/, "");
  if (cut.lastIndexOf("(") > cut.lastIndexOf(")")) cut = cut.slice(0, cut.lastIndexOf("("));
  return cut.replace(/[\s,;:(]+$/, "") + "…";
};
const MAIL = "hello@onlybeachfronthomes.com";

const NAV_ES = [
  ["/es/", "Buscar"],
  ["/es/mapa/", "Mapa"],
  ["/es/paises/", "Países"],
  ["/es/costes/", "Costes de compra"],
  ["/es/propiedad-extranjera/", "Quién puede comprar"],
  ["/es/que-es-primera-linea/", "Nuestro criterio"],
  ["/es/glosario/", "Las palabras"],
  ["/", "English"],
];

const FOOTER_ES = `<footer class="ft"><div class="wrap">
<div class="ftgrid">
<div><h2 class="fh">${BRAND}</h2><p class="note">Un índice de inmuebles en primera línea de playa, y solo eso. Cada ficha cita las palabras del propio vendedor que prueban que el mar está delante.</p></div>
<div><h2 class="fh">Buscar</h2><div><a href="/es/mapa/">Mapa de todas las fichas</a></div><div><a href="/es/paises/">Todos los países</a></div><div><a href="/es/novedades/">Novedades</a></div><div><a href="/es/indice-de-vida-en-primera-linea/">Índice de vida en primera línea</a></div><div><a href="/es/presupuesto/">Qué entra en mi presupuesto</a></div><div><a href="/es/vigilancia-de-precios/">Vigilancia de precios</a></div><div><a href="/es/indice-primera-linea/">Índice de primera línea</a></div><div><a href="/es/que-se-compra-con-100000-dolares/">Qué se compra con 100.000 $</a></div><div><a href="/es/la-mas-barata-por-pais/">La más barata en cada país</a></div><div><a href="/es/comprobar-anuncio/">Comprobar un anuncio</a></div><div><a href="/es/tipo/villas/">Villas</a> · <a href="/es/tipo/casas/">Casas</a> · <a href="/es/tipo/apartamentos/">Apartamentos</a></div><div><a href="/es/mapa-del-sitio/">Todas las páginas</a></div><div><a href="/es/precio/under-100k/">Primera línea por menos de 100.000</a></div><div><a href="/es/tipo/terrenos/">Terrenos</a></div></div>
<div><h2 class="fh">Antes de comprar</h2><div><a href="/es/como-comprobar-primera-linea/">Compruébelo usted en diez minutos</a></div><div><a href="/es/glosario/">El vocabulario, en 14 idiomas</a></div><div><a href="/es/preguntas-al-agente/">Qué preguntar al agente</a></div><div><a href="/es/costes/">Qué cuesta comprar, por país</a></div><div><a href="/es/propiedad-extranjera/">Qué puede tener un extranjero</a></div><div><a href="/es/roca-o-arena/">Roca o arena</a></div><div><a href="/es/descartes/">Lo que descartamos</a></div><div><a href="/es/metodo/">Cómo comprobamos cada ficha</a></div><div><a href="/es/cobertura/">Dónde este índice es flojo</a></div></div>
<div><h2 class="fh">En inglés</h2><div><a href="/">The index in English</a></div><div><a href="/es/datos/">Datos abiertos</a></div><div><a href="/press/">Press and data</a></div><div><a href="/submit/">Submit a property</a></div><div><a href="/contact/">Contact</a></div></div>
</div>
<p class="note" style="margin-top:22px">No somos una agencia inmobiliaria. No representamos al vendedor y no cobramos comisión al comprador. Cada precio y cada afirmación de una ficha es del vendedor, citada y fechada, con el enlace a donde la leímos. Nada de esto es asesoramiento legal ni fiscal.</p>
</div></footer>`;

export function generateEs(ctx) {
  const { INVENTORY, COSTS, OWN_RULES, REJECTED = [], COORDS, LINK = { results: {} }, PRICES = {}, RISK = { profiles: {}, byCountry: {} }, ES_TEXT = {}, write, inv, countries, regions, cheapest } = ctx;

  /* Tenure and the advert's own feature list, in Spanish where data/es.json
     has the phrase and in the advert's own words where it does not. A feature
     we cannot translate is left exactly as the seller wrote it rather than
     guessed at, which is the same rule the evidence quote follows. */
  const T_ES = ES_TEXT.tenure || {}, F_ES = ES_TEXT.fac || {};
  const FLOOR_ES = { ground: "baja", first: "primera", second: "segunda", third: "tercera", fourth: "cuarta", fifth: "quinta", sixth: "sexta", seventh: "séptima", eighth: "octava", ninth: "novena", tenth: "décima" };
  const tenureEs = t => T_ES[t] || t;
  const facEs = f => {
    const s = String(f), hit = F_ES[s.toLowerCase()];
    if (hit) return hit;
    let m;
    if ((m = /^Built (\d{4})$/.exec(s))) return `Construido en ${m[1]}`;
    if ((m = /^Floor: (.+)$/.exec(s))) return `Planta: ${m[1]}`;
    if ((m = /^Floors: (.+)$/.exec(s))) return `Plantas: ${m[1]}`;
    if ((m = /^On the ([a-z]+) floor$/.exec(s)) && FLOOR_ES[m[1]]) return `En la planta ${FLOOR_ES[m[1]]}`;
    if ((m = /^On the (\d+)(?:st|nd|rd|th) floor$/.exec(s))) return `En la planta ${m[1]}`;
    if ((m = /^Heating: (.+)$/.exec(s))) return `Calefacción: ${F_ES[m[1].toLowerCase()] ? F_ES[m[1].toLowerCase()].toLowerCase() : m[1]}`;
    if ((m = /^Furnishing: (.+)$/.exec(s))) return `Mobiliario: ${F_ES[m[1].toLowerCase()] ? F_ES[m[1].toLowerCase()].toLowerCase() : m[1]}`;
    if ((m = /^HOA (.+)$/.exec(s))) return `Gastos de comunidad: ${m[1].replace(/ a month$/, " al mes").replace(/ a year$/, " al año")}`;
    if ((m = /^(\d+) bedrooms?, (\d+) bathrooms?$/.exec(s))) return `${m[1]} dormitorios, ${m[2]} baños`;
    if ((m = /^(\d+) bedrooms?$/.exec(s))) return `${m[1]} dormitorios`;
    if ((m = /^(\d+) bathrooms?$/.exec(s))) return `${m[1]} baños`;
    return s;
  };

  /* The caveat under a listing ("what we could not confirm") is written by
     this index out of a small set of sentences, one per thing we had to say.
     So it can be translated sentence by sentence, exactly, with no guessing:
     a note made only of sentences we know comes out in Spanish, and a note
     with one sentence we do not know stays in English whole rather than
     arriving half translated. The count of the ones still in English is
     printed by scripts/check.mjs, so it can be driven down a round at a
     time. The seller's own quoted sentence is never touched. */
  const ES_NUM = s => String(s).replace(/,/g, "\u0000").replace(/\./g, ",").replace(/\u0000/g, ".");
  const ES_MONTH = { January: "enero", February: "febrero", March: "marzo", April: "abril", May: "mayo", June: "junio", July: "julio", August: "agosto", September: "septiembre", October: "octubre", November: "noviembre", December: "diciembre" };
  const ES_WHERE = { Bulgaria: "Bulgaria", Romania: "Rumanía", Portugal: "Portugal", Poland: "Polonia", Greece: "Grecia", Italy: "Italia", Spain: "España" };
  const NOTE_SENT = [
    [/^Converted at ([A-Z]{3})\/USD ([\d.]+), the rate this index uses for November (\d{4})\.\s*/,
      m => `Convertido a ${m[1]}/USD ${ES_NUM(m[2])}, el tipo que este índice usa para noviembre de ${m[3]}.`],
    [/^Converted at ([A-Z]{3})\/USD ([\d.]+), the reference rate on (\d{1,2}) (\w+) (\d{4})\.\s*/,
      m => ES_MONTH[m[4]] && `Convertido a ${m[1]}/USD ${ES_NUM(m[2])}, el tipo de referencia del ${m[3]} de ${ES_MONTH[m[4]]} de ${m[5]}.`],
    [/^Converted at ([A-Z]{3})\/USD ([\d.]+), the mid-market rate on (\d{1,2}) (\w+) (\d{4})\.\s*/,
      m => ES_MONTH[m[4]] && `Convertido a ${m[1]}/USD ${ES_NUM(m[2])}, el tipo medio de mercado del ${m[3]} de ${ES_MONTH[m[4]]} de ${m[5]}.`],
    [/^At \$([\d,]+) per square metre it sits below the \$([\d,]+) median of the (\d+) beachfront candidates this round verified in (\w+)\.\s*/,
      m => ES_WHERE[m[4]] && `A ${ES_NUM(m[1])} $ por metro cuadrado queda por debajo de la mediana de ${ES_NUM(m[2])} $ de los ${m[3]} candidatos en primera línea que esta ronda verificó en ${ES_WHERE[m[4]]}.`],
    [/^The headline counts rooms while the description calls it a studio\. We publish the room count and flag the disagreement rather than pick the flattering one\.\s*/,
      () => "El titular cuenta habitaciones y la descripción lo llama estudio. Publicamos el número de habitaciones y señalamos la discrepancia en vez de quedarnos con la versión que favorece al anuncio."],
    [/^OLX Bulgaria publishes no location for the ad, so the map pin is the centre of ([^,]+), not the building\.\s*/,
      m => `OLX Bulgaria no publica la ubicación del anuncio, así que el pin del mapa es el centro de ${m[1]}, no el edificio.`],
    [/^The map pin is the portal's, not a survey\.\s*/,
      () => "El pin del mapa es el del portal, no una medición sobre el terreno."],
    [/^The map pin is the portal's own pin for the ad, not a surveyed plot boundary\.\s*/,
      () => "El pin del mapa es el que el portal pone a ese anuncio, no el límite medido de la parcela."],
    [/^The map pin is the portal[''’]s approximate area, not the exact plot\.\s*/,
      () => "El pin del mapa es la zona aproximada del portal, no la parcela exacta."],
    [/^The agent lists the price as “Guide Price”\.\s*/,
      () => "El agente publica el precio como “Guide Price”, es decir como precio orientativo."],
    [/^The agent lists the price as “Offers in Region of”\.\s*/,
      () => "El agente publica el precio como “Offers in Region of”, es decir como una cifra en torno a la que espera ofertas."],
    [/^The advert gives (\d+) square metres and (\d+) room\(s\)\. Those two figures do not sit together, and the area is the one the portal's own price per square metre agrees with, so this record publishes the area and no bedroom count\.\s*/,
      m => `El anuncio da ${m[1]} metros cuadrados y ${m[2]} habitación(es). Las dos cifras no encajan, y la superficie es la que cuadra con el precio por metro cuadrado del propio portal, así que esta ficha publica la superficie y no da número de dormitorios.`],
    [/^The agent lists the price as “([^”]+)”\.\s*/,
      m => ({ "Guide Price": "El agente publica el precio como “Guide Price”, es decir como precio orientativo.",
              "Offers in Region of": "El agente publica el precio como “Offers in Region of”, es decir como una cifra en torno a la que espera ofertas.",
              "Fractional Ownership": "El agente publica el precio como “Fractional Ownership”, es decir por una parte del inmueble y no por el inmueble entero." })[m[1]]],
    [/^The photo the seller publishes is a computer render, not a photograph of a finished building: ask for current site photos\.\s*/,
      () => "La foto que publica el vendedor es un render, no la fotografía de un edificio terminado: pida fotos actuales de la obra."],
    [/^The seller places it on the promenade stretch: the building fronts the promenade, so the walkway runs between it and the sand\. Check which side of the promenade the entrance is on before you travel\.\s*/,
      () => "El vendedor la sitúa en el tramo del paseo: el edificio da al paseo, así que el paseo queda entre él y la arena. Compruebe de qué lado del paseo está la entrada antes de viajar."],
    [/^Listing (\d+) in Obzor carries the same price for ([\d.]+) m2 against this one's ([\d.]+) m2, with the same wording\. They may be two flats in one block or the same flat offered twice; both are published with this caveat rather than one of them quietly dropped\.\s*/,
      m => `La ficha ${m[1]} de Obzor tiene el mismo precio por ${ES_NUM(m[2])} m² frente a los ${ES_NUM(m[3])} m² de esta, con la misma redacción. Pueden ser dos pisos de un mismo bloque o el mismo piso ofrecido dos veces; se publican los dos con esta advertencia en vez de retirar uno sin decirlo.`],
  ];
  const noteEs = note => {
    let rest = String(note || "").trim(); const out = [];
    while (rest) {
      let hit = null;
      for (const [rx, fn] of NOTE_SENT) {
        const m = rx.exec(rest);
        if (m) { const t = fn(m); if (!t) return null; out.push(t); rest = rest.slice(m[0].length); hit = true; break }
      }
      if (!hit) return null;
    }
    return out.join(" ") || null;
  };

  const page = (url, opts) => write(url, layout({
    ...opts, canonical: url, lang: "es", nav: NAV_ES, footer: FOOTER_ES,
    alt: opts.alt || [],
  }), { inSitemap: !opts.noindex });

  const specEs = p => { const b = []; if (p.bd === 0) b.push("Estudio"); else if (p.bd > 0) b.push(p.bd + (p.bd === 1 ? " dormitorio" : " dormitorios")); if (p.ba > 0) b.push(p.ba + (p.ba === 1 ? " baño" : " baños")); if (p.built > 0) b.push(p.built + " m²"); return b.length ? `<p class="ts">${b.join(" · ")}</p>` : ""; };
  const overEs = p => { const o = []; const m = ppmOf(p); if (m) o.push(`<span class="ov">${eur(m)} USD/m²</span>`); if (p.np) o.push(`<span class="ov ovw">Sobre plano u obra nueva</span>`); return o.length ? `<span class="ovs">${o.join("")}</span>` : ""; };
  /* The same filter bar as the English country page, which the Spanish one
     never had (continuous round, 23 Nov). The script that drives it is shared. */
  const TYPE_ES = { villas: "Villas", houses: "Casas", apartments: "Pisos", land: "Terrenos", "resort-units": "En complejos" };
  const fbarEs = list => {
    if (list.length < 6) return "";
    const ts = TYPES.filter(t => list.some(p => (typeOf(p) || {}).slug === t.slug));
    const caps = [250000, 500000, 1000000].filter(m => list.some(p => p.usd <= m) && list.some(p => p.usd > m));
    return `<div class="fbar" data-filter-grid="cgrid" role="group" aria-label="Filtrar estas fichas"><button type="button" aria-pressed="true">Todas</button>${ts.length > 1 ? ts.map(t => `<button type="button" data-t="${t.slug}" aria-pressed="false">${esc(TYPE_ES[t.slug] || t.label)}</button>`).join("") : ""}${caps.map(m => `<button type="button" data-max="${m}" aria-pressed="false">Menos de ${usd(m)}</button>`).join("")}${list.some(p => p.np) && list.some(p => !p.np) ? `<button type="button" data-ready="1" aria-pressed="false">Listas para entrar</button>` : ""}<span class="fcount" aria-live="polite"></span><label class="fsort">Ordenar <select data-sort-grid="cgrid"><option value="">Como aparecen</option><option value="usd">Precio, de menor a mayor</option><option value="-usd">Precio, de mayor a menor</option><option value="ppm">Precio por m², el más bajo</option><option value="-added">Las más recientes</option></select></label></div>`;
  };
  const localEs = l => String(l).replace(/(\d),(?=\d{3}\b)/g, "$1.");
  const tileEs = p => `<article class="tile" data-usd="${p.usd}" data-type="${esc((typeOf(p) || {}).slug || "other")}" data-added="${esc(p.added || "")}"${ppmOf(p) ? ` data-ppm="${ppmOf(p)}"` : ""}${p.np ? ' data-np="1"' : ""}>
<a href="${esListingPath(p)}" tabindex="-1" aria-hidden="true"><picture>
<source type="image/avif" srcset="/${p.img.replace(/\.webp$/, "@480")}.avif 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<source type="image/webp" srcset="/${p.img.replace(/\.webp$/, "@480")}.webp 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<img src="/${p.img.replace(/\.webp$/, "@480")}.webp" alt="${esc(esType(p.type))} en la playa de ${esc(p.loc)}" width="380" height="253" loading="lazy" decoding="async">
</picture>${overEs(p)}</a>
<div class="tb">
${(Date.now() - Date.parse(p.added || "2000-01-01")) < 14 * 864e5 ? '<span class="badge-new">Nueva</span>' : ""}
<h3 class="tn"><a href="${esListingPath(p)}">${esc(p.name_es || p.name)}</a></h3>
<p class="tl">${p.flag} ${esc(p.loc)}</p>
${p.down ? `<p><span class="chip">Anuncio del vendedor no encontrado desde el ${esc(p.down)}</span></p>` : ""}
${specEs(p)}
<p class="tp">${usd(p.usd)}${p.local && !/^from/i.test(p.local) && !/^USD/.test(p.local) ? ` <span class="note">${esc(localEs(p.local))}</span>` : ""}</p>
</div></article>`;
  const gridEs = l => l.length > 90 ? `<div class="grid">${l.slice().sort((a, b) => a.usd - b.usd).slice(0, 90).map(tileEs).join("")}</div><p class="note">Se muestran las 90 más asequibles de ${l.length}. <a href="/es/#buscar">Todas están en el buscador</a>.</p>` : `<div class="grid">${l.map(tileEs).join("")}</div>`;
  const shoreEs = p => {
    const t = `${p.evid || ""} ${p.note || ""} ${p.name || ""}`.toLowerCase();
    if (/cliff|rock shore|rocky shore|on the rocks|\brock\b|\bcove\b|roca|acantilado/.test(t) && !/sand|arena|playa/.test(t)) return "roca";
    if (/sand|beach|playa|praia|spiaggia|areia|arena|plage/.test(t)) return "arena";
    return "no lo dice";
  };
  const coordEs = p => ((COORDS || {}).byId || {})[p.id] || ((COORDS || {}).byId || {})[String(p.id)] || null;
  const kmEs = (a, b) => {
    const A = coordEs(a), B = coordEs(b);
    if (!A || !B) return null;
    const R = 6371, r = Math.PI / 180;
    const dLat = (B.lat - A.lat) * r, dLon = (B.lon - A.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(h)));
  };
  const pctEs = (v, arr) => Math.round(100 * arr.filter(x => x < v).length / Math.max(1, arr.length));
  const diasEs = d => { const t = Date.parse(d); return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null; };

  const ownChip = k => `<span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(ES.own_labels[k])}</span>`;
  const H = ["/es/", "Inicio"];

  /* ── portada ── */
  /* ── el buscador de la portada española (ronda continua, 23 Nov 16:00) ──
     /es/ era una página estática: para buscar había que irse a la aplicación
     inglesa, y la nota de las rejillas largas decía "todas están en el
     buscador" enlazando a una página sin buscador. Ahora /es/ busca entre todas
     las fichas. Los datos van aparte, en /es/fichas.json, y solo se piden al
     usar la caja, así que la página no pesa más para quien no busca.
     Cada fila: id, nombre, país, lugar, precio en USD, tipo, dirección de la
     ficha, foto pequeña, dormitorios, m² construidos, sobre plano (1/0),
     fecha de alta y el nombre inglés (para quien lo busque así). */
  {
    const TW = { villas: "villa", houses: "casa", apartments: "piso apartamento", land: "terreno parcela", "resort-units": "complejo" };
    const rows = inv.slice().sort((a, b) => a.usd - b.usd).map(p => [p.id, p.name_es || p.name, esCountry(p.country), String(p.loc || ""), p.usd,
      TW[(typeOf(p) || {}).slug] || "", esListingPath(p), p.img ? p.img.replace(/\.webp$/, "@480.webp") : "", p.bd == null ? null : p.bd, p.built || null, p.np ? 1 : 0, p.added || "", p.name_es ? p.name : "", p.flag || ""]);
    const out = path.join(path.resolve(import.meta.dirname, ".."), "public/es/fichas.json");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(rows));
  }
  const esSearch = `<section class="esq" id="buscar" aria-labelledby="esq-h">
<h2 id="esq-h">Buscar entre las ${inv.length} fichas</h2>
<form class="esqf" role="search" action="/es/" method="get">
<div class="esqq"><label for="esq">Lugar, país o tipo</label><input id="esq" name="q" type="search" placeholder="Algarve, Bulgaria, villa…" autocomplete="off" enterkeyhint="search"></div>
<div><label for="esmax">Precio máximo</label><select id="esmax" name="max"><option value="">Sin límite</option><option value="100000">100.000 USD</option><option value="250000">250.000 USD</option><option value="500000">500.000 USD</option><option value="1000000">1.000.000 USD</option></select></div>
<div><label for="esord">Orden</label><select id="esord" name="o"><option value="p">Precio, de menor a mayor</option><option value="pd">Precio, de mayor a menor</option><option value="m">Precio por m², más bajo</option><option value="n">Más recientes</option></select></div>
<div class="esqc"><input type="checkbox" id="esready" name="listas" value="1"><label for="esready">Solo listas para entrar</label></div>
</form>
<p id="esqn" class="note" role="status" aria-live="polite">Escriba para buscar. Sin JavaScript, <a href="/es/paises/">vea las fichas país por país</a>.</p>
<div id="esqr" class="grid"></div>
<p id="esqm" hidden><button type="button" class="btn ghost" id="esqmb">Ver más</button></p>
</section>
<style>
.esq{margin:26px 0 8px;padding:18px;border:1px solid var(--line);border-radius:var(--r);background:var(--surface)}
.esq h2{margin-top:0}
.esqf{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.esqf>div{display:flex;flex-direction:column;gap:4px;min-width:0}
.esqf .esqq{flex:1 1 240px}
.esqf label{font-size:13.5px;font-weight:650}
.esqf input[type=search],.esqf select{font:inherit;font-size:16px;padding:9px 10px;border:1px solid var(--line);border-radius:10px;background:var(--sunk2);color:var(--ink);min-width:0;max-width:100%}
.esqf .esqc{flex-direction:row;align-items:center;gap:8px;padding-bottom:10px}
.esqf .esqc input{width:20px;height:20px;margin:0}
#esqr{margin-top:14px}
#esqr:empty{display:none}
</style>
<script>
(function(){
  var q=document.getElementById("esq"),mx=document.getElementById("esmax"),od=document.getElementById("esord"),rd=document.getElementById("esready"),
      n=document.getElementById("esqn"),r=document.getElementById("esqr"),more=document.getElementById("esqm"),mb=document.getElementById("esqmb");
  if(!q||!window.fetch)return;
  var D=null,loading=null,shown=24,t=null,last="";
  var norm=function(s){return String(s||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()};
  var fmt=function(v){return Number(v).toLocaleString("es-ES",{useGrouping:"always"})+" USD"};
  var e=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  function load(){if(D)return Promise.resolve(D);if(loading)return loading;
    n.textContent="Cargando las fichas…";
    loading=fetch("/es/fichas.json").then(function(x){if(!x.ok)throw 0;return x.json()}).then(function(d){
      D=d.map(function(a){return {id:a[0],n:a[1],c:a[2],l:a[3],u:a[4],t:a[5],h:a[6],g:a[7],bd:a[8],m:a[9],np:a[10],ad:a[11],en:a[12],f:a[13],hay:norm([a[1],a[2],a[3],a[5],a[12]].join(" "))}});return D})
      .catch(function(){loading=null;n.innerHTML='No se han podido cargar las fichas. <a href="/es/paises/">Vea las fichas país por país</a>.';throw 0});
    return loading}
  function card(p){
    var s=[];if(p.bd===0)s.push("Estudio");else if(p.bd>0)s.push(p.bd+(p.bd===1?" dormitorio":" dormitorios"));if(p.m)s.push(p.m+" m²");
    var ov=[];if(p.m)ov.push('<span class="ov">'+Math.round(p.u/p.m).toLocaleString("es-ES",{useGrouping:"always"})+' USD/m²</span>');if(p.np)ov.push('<span class="ov ovw">Sobre plano u obra nueva</span>');
    return '<article class="tile"><a href="'+e(p.h)+'" tabindex="-1" aria-hidden="true">'+(p.g?'<img src="/'+e(p.g)+'" alt="" width="380" height="253" loading="lazy" decoding="async">':"")+(ov.length?'<span class="ovs">'+ov.join("")+"</span>":"")+'</a><div class="tb"><h3 class="tn"><a href="'+e(p.h)+'">'+e(p.n)+'</a></h3><p class="tl">'+e(p.f)+" "+e(p.l)+", "+e(p.c)+'</p>'+(s.length?'<p class="ts">'+s.join(" · ")+"</p>":"")+'<p class="tp">'+fmt(p.u)+"</p></div></article>"}
  function run(push){
    var words=norm(q.value).split(/\\s+/).filter(Boolean),max=+mx.value||0,o=od.value,ready=rd.checked;
    var key=words.join(" ")+"|"+max+"|"+o+"|"+ready;
    if(!words.length&&!max&&!ready&&o==="p"){r.innerHTML="";more.hidden=true;n.textContent="Escriba para buscar entre las "+${inv.length}+" fichas.";last="";if(push)sync();return}
    load().then(function(d){
      var l=d.filter(function(p){if(max&&p.u>max)return false;if(ready&&p.np)return false;for(var i=0;i<words.length;i++)if(p.hay.indexOf(words[i])<0)return false;return true});
      if(o==="pd")l.sort(function(a,b){return b.u-a.u});else if(o==="m")l.sort(function(a,b){return (a.m?a.u/a.m:1e12)-(b.m?b.u/b.m:1e12)});else if(o==="n")l.sort(function(a,b){return a.ad<b.ad?1:a.ad>b.ad?-1:0});
      if(key!==last)shown=24;last=key;
      r.innerHTML=l.slice(0,shown).map(card).join("");
      more.hidden=l.length<=shown;
      n.textContent=l.length?(l.length===1?"1 ficha":l.length+" fichas")+(l.length>shown?", se muestran "+shown:""):"Ninguna ficha coincide. Pruebe con menos palabras o sin límite de precio.";
      if(push)sync();
      if(window.gtag&&words.length)clearTimeout(run.g),run.g=setTimeout(function(){gtag("event","es_search",{q:words.join(" ").slice(0,60),n:l.length})},1500);
    }).catch(function(){})}
  function sync(){try{var u=new URLSearchParams();if(q.value.trim())u.set("q",q.value.trim());if(mx.value)u.set("max",mx.value);if(od.value!=="p")u.set("o",od.value);if(rd.checked)u.set("listas","1");var s=u.toString();history.replaceState(null,"",location.pathname+(s?"?"+s:"")+"#buscar")}catch(x){}}
  q.form.addEventListener("submit",function(ev){ev.preventDefault();run(true)});
  q.addEventListener("input",function(){clearTimeout(t);t=setTimeout(function(){run(true)},180)});
  q.addEventListener("focus",function(){load().catch(function(){})},{once:true});
  [mx,od,rd].forEach(function(x){x.addEventListener("change",function(){run(true)})});
  mb.addEventListener("click",function(){shown+=24;run(false)});
  var p=new URLSearchParams(location.search);
  if(p.get("q"))q.value=p.get("q");if(p.get("max"))mx.value=p.get("max");if(p.get("o"))od.value=p.get("o");if(p.get("listas"))rd.checked=true;
  if(p.get("q")||p.get("max")||p.get("listas")||(p.get("o")&&p.get("o")!=="p"))run(false);
  else n.textContent="Escriba para buscar entre las ${inv.length} fichas.";
})();
</script>`;
  page("/es/", {
    title: `Casas en primera línea de playa en venta: ${inv.length} fichas en ${countries.length} países`,
    desc: `Un índice de inmuebles en primera línea de playa y solo eso. ${inv.length} fichas en ${countries.length} países desde ${usd(cheapest)}, cada una con la frase del vendedor que prueba que el mar está delante.`,
    crumbs: [], alt: homeAlts,
    body: `<h1>Primera línea de playa, y solo eso</h1>
<p class="lead">${inv.length} inmuebles en ${countries.length} países, desde ${usd(cheapest)}. De cada uno publicamos la frase del propio vendedor que dice que el inmueble está sobre la playa, qué puede tener legalmente un extranjero y cuánto cuesta cerrar la compra. Lo que no publicamos es nada que esté "a cinco minutos de la playa".</p>
<p><a class="btn" href="/es/paises/">Ver los ${countries.length} países</a> <a class="btn ghost" href="/es/mapa/">Abrir el mapa</a> <a class="btn ghost" href="/">Use the full search in English</a></p>
${esSearch}

<h2>Por qué esto existe</h2>
<p>Busque "primera línea de playa" y le saldrán decenas de miles de resultados que no están en la playa. La palabra la ha gastado el sector: los portales la aplican como etiqueta automática y las agencias la estiran hasta significar "cerca del mar". No había ningún índice que se comprometiera con una definición y mostrara su prueba. Este es ese índice.</p>
<p>Nuestro criterio cabe en una frase: <strong>la página del propio vendedor tiene que decir, con sus palabras, que el inmueble está sobre la playa, la orilla o el agua.</strong> La etiqueta del portal no vale. Una carretera pública entre la parcela y la arena es un descarte, y por eso <a href="/es/que-es-primera-linea/">Japón no tiene ni una ficha aquí</a>.</p>

<h2>Las dos cosas que deciden una compra en la costa</h2>
<p><strong>Qué puede tener usted.</strong> En ${OWN_RULES.filter(r => r[2] === "structure").length} de los ${OWN_RULES.length} países que cubrimos, un extranjero no puede tener el suelo. Lo que cambia de manos es un arrendamiento o una sociedad, y mucha gente se entera cuando ya ha pagado una señal. <a href="/es/propiedad-extranjera/">La tabla país por país está aquí.</a></p>
<p><strong>Qué cuesta cerrar.</strong> Entre un 1% y un 21% del precio según el país. En una casa de 300.000 dólares eso es la diferencia entre 3.000 y 63.000, y casi nunca aparece en el folleto. <a href="/es/costes/">La tabla completa está aquí.</a></p>

<h2>Lo más barato que podemos probar</h2>
<p>${usd(cheapest)}. Hay ${inv.filter(p => p.usd < 100000).length} fichas por debajo de 100.000 dólares. Cualquier cosa más barata que diga estar en la playa, en nuestra experiencia, resulta no estarlo.</p>
<h3>Las seis más baratas</h3>
${gridEs(inv.slice(0, 6))}
<p><a class="btn ghost" href="/es/precio/under-100k/">Todas las de menos de 100.000</a></p>

<h2>Por región</h2>
<div class="tbl"><table class="sortable"><thead><tr><th>Región</th><th>Fichas</th><th>Países</th><th>Desde</th></tr></thead><tbody>
${regions.map(r => {
      const l = ctx.byRegion(r);
      return `<tr><td><a href="${esRegionPath(r)}">${esc(esRegion(r))}</a></td><td>${l.length}</td><td>${new Set(l.map(p => p.country)).size}</td><td>${usd(Math.min(...l.map(p => p.usd)))}</td></tr>`;
    }).join("")}
</tbody></table></div>
<p class="note" style="margin-top:20px">Arriba puede buscar entre todas las fichas. La lista de favoritos, el comparador y las búsquedas guardadas están en la versión inglesa, que es la aplicación completa. Esta sección en español cubre lo que hay que leer antes de comprar y el inventario entero país por país.</p>`,
  });

  /* ── índice de países ── */
  page("/es/paises/", {
    title: `Primera línea de playa por país: los ${countries.length}`,
    desc: `Todos los países donde podemos probar que un inmueble está en la playa: ${countries.length}, con los costes de cierre y lo que puede tener un extranjero en cada uno.`,
    crumbs: [H, ["/es/paises/", "Países"]],
    alt: [{ lang: "en", href: "/countries/" }, { lang: "es", href: "/es/paises/" }],
    body: `<h1>Todos los países que cubrimos</h1>
<p class="lead">${countries.length} países y ${inv.length} fichas. De cada país publicamos qué puede tener legalmente un extranjero y cuánto cuesta cerrar, porque esas dos cosas deciden más compras en la costa que el precio.</p>
${regions.map(r => {
      const cs = [...new Set(ctx.byRegion(r).map(p => p.country))].sort((a, b) => esCountry(a).localeCompare(esCountry(b), "es"));
      return `<h2>${esc(esRegion(r))}</h2><div class="tbl"><table class="sortable"><thead><tr><th>País</th><th>Fichas</th><th>Desde</th><th>Coste de compra</th><th>Propiedad extranjera</th></tr></thead><tbody>${cs.map(c => {
        const l = ctx.byCountry(c), co = COSTS[c], rule = OWN_RULES.find(x => x[1] === c), k = rule ? rule[2] : "conditional";
        return `<tr><td><a href="${esCountryPath(c)}">${l[0].flag} ${esc(esCountry(c))}</a></td><td>${l.length}</td><td>${usd(Math.min(...l.map(p => p.usd)))}</td><td>${co ? `${co.lo}–${co.hi}%` : "—"}</td><td>${ownChip(k)}</td></tr>`;
      }).join("")}</tbody></table></div>`;
    }).join("")}`,
  });

  /* ── un país ── */
  for (const c of countries) {
    const list = ctx.byCountry(c), url = esCountryPath(c);
    const flag = list[0].flag, region = list[0].region;
    const co = COSTS[c], rule = OWN_RULES.find(x => x[1] === c);
    const esc_ = ES.costs[c];
    const lo = Math.min(...list.map(p => p.usd)), hi = Math.max(...list.map(p => p.usd));
    const places = [...new Set(list.map(p => p.loc.split(",")[0].trim()))];
    page(url, {
      title: `Casas en primera línea de playa en ${esCountry(c)}: ${list.length} en venta`,
      desc: `${list.length} ${list.length === 1 ? "inmueble" : "inmuebles"} en primera línea en ${esCountry(c)}, de ${usd(lo)} a ${usd(hi)}. Qué puede tener un extranjero, qué cuesta cerrar y la prueba del propio vendedor.`,
      crumbs: [H, [esRegionPath(region), esRegion(region)], [url, esCountry(c)]],
      alt: countryAlts(c),
      image: "/" + leadPhoto(list).img,
      body: `${(() => { const lead = leadPhoto(list), hp = lead.p; return leadFigure(lead.img, `${esc(esType(hp.type))} sobre la playa en ${esc(hp.loc)}, ${esc(esCountry(c))}`, `<a href="${esListingPath(hp)}">${esc(hp.name_es || hp.name)}</a>, ${lead.cheapest ? `la más asequible que tenemos en ${esc(esCountry(c))}` : !lead.sea ? `${usd(hp.usd)}` : `${usd(hp.usd)}: la más asequible que tenemos en ${esc(esCountry(c))} con el mar en sus fotos`}. Foto publicada por ${esc(hp.src)}.`); })()}
<h1>Primera línea de playa en ${esc(esCountry(c))}</h1>
<p class="lead">${flag} ${list.length} ${list.length === 1 ? "inmueble" : "inmuebles"} sobre la orilla en ${esc(esCountry(c))}, de ${usd(lo)} a ${usd(hi)}. De cada uno citamos las palabras del vendedor que prueban que el mar está delante.</p>
${(() => {
  const m2 = list.filter(p => p.built > 0).map(p => p.usd / p.built), nd = list.filter(p => p.np).length, dn = list.filter(p => p.down).length;
  const nueva = list.slice().sort((x, y) => (y.added || "").localeCompare(x.added || ""))[0], nn = nueva.name_es || nueva.name;
  return `<div class="stat">
<div><div class="k">La más barata</div><div class="v">${usd(lo)}</div></div>
${list.length > 1 ? `<div><div class="k">Mediana</div><div class="v">${usd(median(list.map(p => p.usd)))}</div><div class="s">la mitad cuesta menos</div></div>` : ""}
${m2.length >= 3 ? `<div><div class="k">Mediana por m² construido</div><div class="v">${usd(Math.round(median(m2, false)))}</div><div class="s">de ${m2.length} con superficie publicada · <a href="/es/que-se-compra-con-100000-dolares/">qué se compra con 100.000 $</a></div></div>` : ""}
<div><div class="k">Listas para entrar</div><div class="v">${list.length - nd} de ${list.length}</div><div class="s">${[nd ? `${nd} sobre plano u obra nueva` : "ninguna sobre plano", dn ? `${dn} con el anuncio caído en la última comprobación` : ""].filter(Boolean).join(", ")}</div></div>
<div><div class="k">La más nueva</div><div class="v" style="font-size:15px"><a href="${esListingPath(nueva)}">${esc(nn.length > 48 ? nn.slice(0, 46) + "…" : nn)}</a></div><div class="s">añadida el ${esc(nueva.added || "")}</div></div>
</div>`;
})()}
${rule ? `<h2>Qué puede tener un extranjero en ${esc(esCountry(c))}</h2><p>${ownChip(rule[2])}</p><p>${esc(ES.own[c] || rule[3])}</p>` : ""}
${co && esc_ ? `<h2>Qué cuesta comprar en ${esc(esCountry(c))}</h2>
<p>Por encima del precio de venta, un comprador extranjero debe contar con un <strong>${co.lo}% a ${co.hi}%</strong> en gastos de adquisición. Sobre ${usd(300000)} eso son entre ${usd(Math.round(300000 * co.lo / 100))} y ${usd(Math.round(300000 * co.hi / 100))}.</p>
<ul class="plain">${esc_.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
<p class="note">Recurrente: ${esc(esc_.annual)}</p>` : ""}
<h2>Cómo se reparten los precios</h2>
${(() => { const subs = subsetsOf(list); return spreadHtml(list, { label: b => { const t = BAND_ES[b.slug]; return t[0].toUpperCase() + t.slice(1); }, linkFor: b => { const s = subs.find(x => x.kind === "band" && x.key === b.slug); return s ? esSubPath(c, s) : null; }, caption: `Cuántas de nuestras ${list.length} fichas en ${esc(esCountry(c))} caen en cada tramo. Es nuestro inventario, no el mercado.` }); })()}
<h2>Dónde, en la costa</h2>${placesHtml(list, `Pueblos de ${esCountry(c)} y cuántas fichas tiene cada uno`)}
<h2>${list.length === 1 ? "La ficha" : "Las fichas"}</h2>
${fbarEs(list)}${gridEs(list).replace('<div class="grid">', '<div class="grid" id="cgrid">')}
${(() => { const sb = subsetsOf(list); if (!sb.length) return ""; const nm = x => x.kind === "type" ? SUB_TYPE_ES[x.key][1][0].toUpperCase() + SUB_TYPE_ES[x.key][1].slice(1) : BAND_ES[x.key][0].toUpperCase() + BAND_ES[x.key].slice(1); const ts = sb.filter(x => x.kind === "type"), bs = sb.filter(x => x.kind === "band"); return `<h2>Por tipo y por precio</h2>${ts.length ? `<p><strong>Por tipo:</strong> ${ts.map(x => `<a href="${esSubPath(c, x)}">${esc(nm(x))} en ${esc(esCountry(c))}</a> (${x.list.length})`).join(" · ")}</p>` : ""}${bs.length ? `<p><strong>Por precio:</strong> ${bs.map(x => `<a href="${esSubPath(c, x)}">${esc(nm(x))}</a> (${x.list.length})`).join(" · ")}</p>` : ""}`; })()}
${(() => {
  const k = RISK.byCountry[c], pr = k && RISK.profiles[k];
  if (!pr) return "";
  return `<h2>Qué hace esta costa</h2>
<p>${esc(pr.es)}</p>
<p class="note">Publicamos esto porque es la primera pregunta que debería hacerse quien compra en primera línea y la que nunca contesta un folleto. Es información general de esta costa, no una evaluación de ningún inmueble concreto.</p>`;
})()}

<h2>Cómo elegimos estas</h2>
<p>Un inmueble solo aparece aquí si la página del propio vendedor dice, con sus palabras, que está sobre la playa o la orilla. La etiqueta "beachfront" de un portal no cuenta: la pone el portal, no quien vende, y se equivoca lo suficiente como para no valer nada. "A cinco minutos de la playa", "a un paseo" y "con vistas al mar" son descartes. Cuando una carretera pública o un espigón se interpone entre la parcela y la arena, lo decimos o dejamos el inmueble fuera.</p>
<p>Comprobamos además que el enlace responde, que la foto se descarga como bytes de imagen reales y no como un marcador de posición, y que el precio supera nuestro mínimo. <a href="/es/metodo/">El método completo está aquí</a>, y <a href="/rejected/">los inmuebles que descartamos también se publican</a>.</p>`,
    });
  }

  /* ── bajo cada país: una página por tipo y por tramo de precio ──
     Las gemelas de /country/<país>/<tipo o tramo>/, con las mismas cifras
     (scripts/subpages.mjs las calcula para los dos idiomas). Hasta la ronda
     continua del 23-nov a las 14:00 UTC no existían en español. */
  for (const c of countries) {
    const all = ctx.byCountry(c), region = all[0].region, subs = subsetsOf(all);
    const co = COSTS[c], rule = OWN_RULES.find(x => x[1] === c), cE = esCountry(c), costEs = ES.costs[c];
    const nomOf = x => x.kind === "type" ? SUB_TYPE_ES[x.key][1][0].toUpperCase() + SUB_TYPE_ES[x.key][1].slice(1) : BAND_ES[x.key][0].toUpperCase() + BAND_ES[x.key].slice(1);
    for (const s of subs) {
      const list = s.list, st = subStats(list, all), url = esSubPath(c, s), isT = s.kind === "type";
      const what = isT ? `${nomOf(s)} en primera línea de playa` : `Primera línea de playa`;
      const where = isT ? `en ${cE}` : `en ${cE} ${BAND_ES[s.key]}`;
      const noun = isT ? SUB_TYPE_ES[s.key][1] : "casas";
      const crumbs = [H, [esRegionPath(region), esRegion(region)], [esCountryPath(c), cE], [url, nomOf(s)]];
      const rel = st.allMid && list.length < all.length ? (st.mid < st.allMid ? `por debajo de la mediana de ${usd(st.allMid)} de las ${all.length} que tenemos en ${cE}` : st.mid > st.allMid ? `por encima de la mediana de ${usd(st.allMid)} de las ${all.length} que tenemos en ${cE}` : `igual que la mediana de las ${all.length} de ${cE}`) : "";
      const nm0 = p => p.name_es || p.name;
      const FEM = isT && ["houses", "villas", "resort-units"].includes(s.key);
      const faq = [
        [`¿Cuál es ${isT ? `${FEM ? "la" : "el"} ${SUB_TYPE_ES[s.key][0]} en primera línea más barat${FEM ? "a" : "o"}` : "la casa en primera línea más barata"} ${where}?`, `${nm0(list[0])}, por ${usd(list[0].usd)}. Es la ficha más barata de las ${list.length} que hemos verificado ${where}; la mediana es ${usd(st.mid)}.`],
        st.m2mid ? [`¿Cuánto cuesta el metro cuadrado en primera línea ${where}?`, `Una mediana de ${usd(st.m2mid)} por m² construido, en las ${st.m2n} fichas de esta página que publican superficie${st.allM2mid && list.length < all.length ? `, frente a ${usd(st.allM2mid)} en todas las de ${cE}` : ""}.`] : null,
        rule ? [`¿Puede un extranjero comprar en primera línea en ${cE}?`, `${ES.own_labels[rule[2]]}. ${ES.own[c] || rule[3]}`] : null,
        co && costEs ? [`¿Cuánto cuesta comprar en ${cE} además del precio?`, `Entre un ${co.lo}% y un ${co.hi}% del precio en gastos de adquisición: ${costEs.items.join("; ")}. Sobre la mediana de esta página, ${usd(st.mid)}, son entre ${usd(Math.round(st.mid * co.lo / 100))} y ${usd(Math.round(st.mid * co.hi / 100))}.`] : null,
        [`¿En qué localidades de ${cE} están?`, st.towns.map(([t, n]) => `${t} (${n})`).join(", ") + "."],
      ].filter(Boolean);
      const whereS = isT ? where : `en ${cE} ${BAND_SHORT_ES[s.key]}`;
      const t0 = fitTitle(`${what} ${where}: ${list.length} en venta`, `${what} ${whereS}: ${list.length} en venta`, `${what} ${whereS} (${list.length})`, `Primera línea ${whereS} (${list.length})`, isT ? `${nomOf(s)} en primera línea ${where} (${list.length})` : `Primera línea en ${cE} ${BAND_SHORT_ES[s.key]}`);
      const d0 = `${list.length} ${noun} en primera línea ${where}, desde ${usd(st.lo)}, mediana ${usd(st.mid)}. Cada una cita la frase del vendedor que la pone en la playa.`;
      page(url, {
        title: t0, desc: d0.length > 160 ? `${list.length} ${noun} en primera línea ${where}, desde ${usd(st.lo)}, mediana ${usd(st.mid)}.` : d0,
        crumbs, image: "/" + list[0].img,
        alt: [{ lang: "es", href: url }, { lang: "en", href: enSubPath(c, s) }],
        body: `<h1>${esc(what)} ${esc(where)}</h1>
<p class="lead">${all[0].flag} ${list.length} de las ${all.length} fichas que hemos verificado en ${esc(cE)} ${isT ? `son ${esc(noun)}` : `piden ${esc(BAND_ES[s.key])}`}, de ${usd(st.lo)} a ${usd(st.hi)}. La mediana es ${usd(st.mid)}${rel ? `, ${esc(rel)}` : ""}.</p>
<div class="stat">
<div><div class="k">La más barata</div><div class="v">${usd(st.lo)}</div></div>
<div><div class="k">Mediana</div><div class="v">${usd(st.mid)}</div><div class="s">la mitad cuesta menos</div></div>
${st.m2mid ? `<div><div class="k">Mediana por m² construido</div><div class="v">${usd(st.m2mid)}</div><div class="s">de ${st.m2n} con superficie publicada</div></div>` : ""}
<div><div class="k">Listas para entrar</div><div class="v">${st.ready} de ${list.length}</div></div>
${st.bedsMid !== null && s.key !== "land" ? `<div><div class="k">Tamaño típico</div><div class="v">${st.bedsMid === 0 ? "Estudio" : `${st.bedsMid} dorm.`}</div><div class="s">la mediana de dormitorios</div></div>` : ""}
</div>
<p class="note"><strong>Localidades:</strong> ${st.towns.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}</p>
<nav class="jump" aria-label="Otras formas de ver ${esc(cE)}"><a href="${esCountryPath(c)}">Las ${all.length} de ${esc(cE)}</a>${subs.filter(x => x !== s).map(x => `<a href="${esSubPath(c, x)}">${esc(nomOf(x))} (${x.list.length})</a>`).join("")}</nav>
<h2>Las ${list.length}, de la más barata a la más cara</h2>
${gridEs(list)}
<h2>Preguntas sobre ${esc(what.toLowerCase())} ${esc(where)}</h2>
${faq.map(([q, a2]) => `<h3>${esc(q)}</h3>\n<p>${esc(a2)}</p>`).join("\n")}
<p class="note" style="margin-top:20px">Precios de salida convertidos a dólares. Una ficha solo aparece aquí si la página del propio vendedor dice, con sus palabras, que el edificio está sobre la playa. <a href="/es/costes/">Gastos de compra</a> · <a href="/es/propiedad-extranjera/">Quién puede comprar</a> · <a href="/es/metodo/">Cómo lo comprobamos</a></p>`,
        jsonld: [breadcrumbLD(crumbs),
          { "@context": "https://schema.org", "@type": "ItemList", name: `${what} ${where}`, inLanguage: "es", numberOfItems: list.length, itemListElement: list.slice(0, 30).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + esListingPath(p), name: nm0(p) })) },
          { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "es", mainEntity: faq.map(([q, a2]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a2 } })) }],
      });
    }
  }

  /* ── costas: la misma agrupación que la versión inglesa, con hreflang ── */
  {
    const NOM = COAST_ES;
    const live = COASTS.map(([n, c, rx]) => [n, c, inv.filter(p => p.country === c && rx.test(p.loc + " " + p.name)).sort((a, b) => a.usd - b.usd)]).filter(x => x[2].length >= 3);
    for (const [n, c, list] of live) {
      const url = `/es/costa/${slug(NOM[n] || n)}/`, en = coastPath(n), nm = NOM[n] || n;
      /* "en la Costa del Sol", "en el Algarve", "en las Cícladas", pero "en Pomorie" */
      const enNm = /^(El|La|Las|Los) /.test(nm) ? nm[0].toLowerCase() + nm.slice(1) : /^(Costa|Bahía|Riviera|Isla) /.test(nm) ? "la " + nm : nm;
      page(url, {
        title: `Primera línea de playa en venta en ${enNm}: ${list.length} ${list.length === 1 ? "casa" : "casas"}`,
        desc: `${list.length} casas en primera línea en ${enNm} (${esCountry(c)}), desde ${usd(list[0].usd)}. Cada una cita la frase del vendedor que la pone en la playa.`,
        crumbs: [H, [esCountryPath(c), esCountry(c)], [url, nm]], image: "/" + leadPhoto(list).img,
        alt: [{ lang: "es", href: url }, { lang: "en", href: en }],
        body: `${(() => { const lead = leadPhoto(list), hp = lead.p; return leadFigure(lead.img, `${esc(esType(hp.type))} sobre la playa en ${esc(hp.loc)}, ${esc(esCountry(c))}`, `<a href="${esListingPath(hp)}">${esc(hp.name_es || hp.name)}</a>, ${lead.cheapest ? `la más barata que tenemos en ${esc(enNm)}` : !lead.sea ? `${usd(hp.usd)}` : `${usd(hp.usd)}: la más barata que tenemos en ${esc(enNm)} con el mar en sus fotos`}. Foto publicada por ${esc(hp.src)}.`); })()}
<h1>Primera línea de playa en ${esc(enNm)}</h1>
<p class="lead">${list[0].flag} ${list.length} casas verificadas en ${esc(enNm)}, de ${usd(list[0].usd)} a ${usd(list[list.length - 1].usd)}.</p>
<p><a href="${esCountryPath(c)}">Todo ${esc(esCountry(c))}</a> · <a href="/es/costa/">Todas las costas</a></p>
${(() => {
  /* las mismas cifras que la versión inglesa, calculadas de las fichas */
  const v = list.map(p => p.usd), mid = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  const m2 = list.filter(p => p.built).map(p => p.usd / p.built).sort((x, y) => x - y);
  const m2mid = m2.length ? Math.round(m2.length % 2 ? m2[(m2.length - 1) / 2] : (m2[m2.length / 2 - 1] + m2[m2.length / 2]) / 2) : null;
  const ready = list.filter(p => !p.np).length;
  const towns = Object.entries(list.reduce((o, p) => { const t = String(p.loc || "").split(",")[0].replace(/\s*\(.*?\)\s*/g, " ").replace(/^near\s+/i, "").trim(); if (t) o[t] = (o[t] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  return `<div class="stat">
<div><div class="k">La más barata</div><div class="v">${usd(v[0])}</div></div>
<div><div class="k">Mediana</div><div class="v">${usd(mid)}</div><div class="s">la mitad cuesta menos</div></div>
${m2mid ? `<div><div class="k">Mediana por m² construido</div><div class="v">${usd(m2mid)}</div><div class="s">de ${m2.length} con superficie publicada · <a href="/es/que-se-compra-con-100000-dolares/">qué se compra con 100.000 $</a></div></div>` : ""}
<div><div class="k">Listas para entrar</div><div class="v">${ready} de ${list.length}</div></div>
</div>
<p class="note"><strong>Localidades:</strong> ${towns.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}</p>`;
})()}
<h2>Las ${list.length}, de la más barata a la más cara</h2>
${gridEs(list)}`,
        jsonld: [breadcrumbLD([H, [esCountryPath(c), esCountry(c)], [url, nm]])],
      });
    }
    page("/es/costa/", {
      title: `Primera línea de playa por costa`,
      desc: `${live.length} costas donde tenemos al menos tres casas verificadas en primera línea.`,
      crumbs: [H, ["/es/costa/", "Costas"]],
      alt: [{ lang: "es", href: "/es/costa/" }, { lang: "en", href: "/coast/" }],
      body: `<h1>Primera línea de playa por costa</h1>
<p class="lead">Las costas donde tenemos al menos tres casas verificadas en primera línea. Los países tienen <a href="/es/paises/">su propia página</a>.</p>
<p>Todas las columnas se pueden ordenar. La mediana por m² usa la superficie construida que indica cada vendedor y necesita tres fichas que la den; <a href="/es/que-se-compra-con-100000-dolares/">qué se compra con 100.000 $ en cada costa</a> la convierte en metros.</p>
<div class="tbl"><table class="sortable"><thead><tr><th>Costa</th><th>País</th><th>Casas</th><th>Desde</th><th>Mediana</th><th>Mediana por m²</th><th>Listas para entrar</th></tr></thead><tbody>
${live.sort((a, b) => b[2].length - a[2].length).map(([n, c, l]) => { const s2 = l.map(p => p.usd).sort((a, b) => a - b), k = s2.length, med = k % 2 ? s2[(k - 1) / 2] : Math.round((s2[k / 2 - 1] + s2[k / 2]) / 2); const a2 = l.filter(p => p.built > 0).map(p => p.usd / p.built).sort((a, b) => a - b), j = a2.length, m2 = j >= 3 ? Math.round(j % 2 ? a2[(j - 1) / 2] : (a2[j / 2 - 1] + a2[j / 2]) / 2) : 0; return `<tr><td><a href="/es/costa/${slug(NOM[n] || n)}/">${esc(NOM[n] || n)}</a></td><td>${l[0].flag} ${esc(esCountry(c))}</td><td>${l.length}</td><td data-v="${s2[0]}">${usd(s2[0])}</td><td data-v="${med}">${usd(med)}</td><td data-v="${m2}">${m2 ? usd(m2) : "s/d"}</td><td data-v="${l.filter(p => !p.np).length}">${l.filter(p => !p.np).length} de ${l.length}</td></tr>`; }).join("")}
</tbody></table></div>`,
      jsonld: [breadcrumbLD([H, ["/es/costa/", "Costas"]])],
    });
  }

  /* ── regiones, precios y tipos ── */
  for (const r of regions) {
    const list = ctx.byRegion(r), url = esRegionPath(r);
    const cs = [...new Set(list.map(p => p.country))].sort((a, b) => esCountry(a).localeCompare(esCountry(b), "es"));
    page(url, {
      title: `Primera línea de playa en ${esRegion(r)}: ${list.length} ${list.length === 1 ? "ficha" : "fichas"}`,
      desc: `${list.length} inmuebles en primera línea en ${cs.length} países de ${esRegion(r)}, desde ${usd(Math.min(...list.map(p => p.usd)))}.`,
      crumbs: [H, [url, esRegion(r)]], alt: [{ lang: "en", href: regionPath(r) }, { lang: "es", href: url }], noindex: list.length < 3,
      image: "/" + leadPhoto(list).img,
      body: `${(() => { const lead = leadPhoto(list), hp = lead.p; return leadFigure(lead.img, `${esc(esType(hp.type))} sobre la playa en ${esc(hp.loc)}, ${esc(esCountry(hp.country))}`, `<a href="${esListingPath(hp)}">${esc(hp.name_es || hp.name)}</a> (${esc(esCountry(hp.country))}), ${lead.cheapest ? `la más asequible que tenemos en ${esc(esRegion(r))}` : !lead.sea ? `${usd(hp.usd)}` : `${usd(hp.usd)}: la más asequible que tenemos en ${esc(esRegion(r))} con el mar en sus fotos`}. Foto publicada por ${esc(hp.src)}.`); })()}
<h1>Primera línea de playa en ${esc(esRegion(r))}</h1>
<p class="lead">${list.length} inmuebles sobre la orilla en ${cs.length} ${cs.length === 1 ? "país" : "países"}, desde ${usd(Math.min(...list.map(p => p.usd)))}.</p>
<h2>Por país</h2>
<div class="tbl"><table class="sortable"><thead><tr><th>País</th><th>Fichas</th><th>Desde</th><th>Propiedad extranjera</th></tr></thead><tbody>
${cs.map(c => { const l = ctx.byCountry(c), ru = OWN_RULES.find(x => x[1] === c), k = ru ? ru[2] : "conditional";
        return `<tr><td><a href="${esCountryPath(c)}">${l[0].flag} ${esc(esCountry(c))}</a></td><td>${l.length}</td><td>${usd(Math.min(...l.map(p => p.usd)))}</td><td>${ownChip(k)}</td></tr>`; }).join("")}
</tbody></table></div>
${list.length > 60 ? `<h2>Las 60 más asequibles de ${list.length} fichas</h2><p>Cada país de la tabla tiene su propia página con todas sus fichas.</p>${gridEs([...list].sort((a, b) => a.usd - b.usd).slice(0, 60))}` : `<h2>${list.length === 1 ? "La ficha" : `Las ${list.length} fichas`}</h2>${gridEs(list)}`}`,
    });
  }
  for (const b of BANDS) {
    const list = inv.filter(p => bandOf(p).slug === b.slug);
    if (!list.length) continue;
    const url = esBandPath(b), lab = ES.bands[b.slug];
    page(url, {
      title: `Primera línea de playa ${lab}`,
      desc: `${list.length} inmuebles en primera línea ${lab}, en ${new Set(list.map(p => p.country)).size} países.`,
      crumbs: [H, [url, `Primera línea ${lab}`]], alt: [{ lang: "en", href: bandPath(b) }, { lang: "es", href: url }],
      image: "/" + list[0].img,
      body: `<h1>Primera línea de playa ${esc(lab)}</h1>
<p class="lead">${list.length} inmuebles sobre la orilla ${esc(lab)}, repartidos por ${new Set(list.map(p => p.country)).size} países. Lo más barato que podemos probar en cualquier sitio son ${usd(cheapest)}.</p>
<p>${[...new Set(list.map(p => p.country))].sort((a, b2) => esCountry(a).localeCompare(esCountry(b2), "es")).map(c => { const sb = subsetsOf(ctx.byCountry(c)).find(x => x.kind === "band" && x.key === b.slug); return `<a href="${sb ? esSubPath(c, sb) : esCountryPath(c)}">${esc(esCountry(c))}</a> (${list.filter(p => p.country === c).length})`; }).join(" · ")}</p>
<h2>${list.length === 1 ? "La ficha" : `Las ${list.length} fichas`}</h2>
${gridEs(list)}
<p class="note" style="margin-top:20px">Los precios son el precio de venta del propio vendedor convertido a dólares. Los gastos de compra van aparte y van del 1% al 21% según el país: <a href="/es/costes/">la tabla está aquí</a>.</p>`,
    });
  }
  for (const t of TYPES) {
    const list = inv.filter(p => typeOf(p)?.slug === t.slug);
    if (list.length < 2) continue;
    const url = esTypePath(t), lab = ES.types[t.slug];
    page(url, {
      title: `${lab} en primera línea de playa en venta`,
      desc: `${list.length} ${lab.toLowerCase()} en primera línea en ${new Set(list.map(p => p.country)).size} países, desde ${usd(Math.min(...list.map(p => p.usd)))}.`,
      crumbs: [H, [url, lab]], alt: [{ lang: "en", href: typePath(t) }, { lang: "es", href: url }],
      image: "/" + list[0].img,
      body: `<h1>${esc(lab)} en primera línea de playa</h1>
<p class="lead">${list.length} sobre la orilla en ${new Set(list.map(p => p.country)).size} países, desde ${usd(Math.min(...list.map(p => p.usd)))}.</p>
${(() => { const v = list.map(p => p.usd).sort((a, b2) => a - b2), med = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2), wb = list.filter(p => p.built > 0).map(p => p.usd / p.built).sort((a, b2) => a - b2); return `<div class="stat">
<div><div class="k">Fichas</div><div class="v">${list.length}</div><div class="s">en ${new Set(list.map(p => p.country)).size} países</div></div>
<div><div class="k">Desde</div><div class="v">${usd(v[0])}</div></div>
<div><div class="k">Mediana</div><div class="v">${usd(med)}</div></div>
${wb.length ? `<div><div class="k">Mediana por m² construido</div><div class="v">${usd(Math.round(wb.length % 2 ? wb[(wb.length - 1) / 2] : (wb[wb.length / 2 - 1] + wb[wb.length / 2]) / 2))}</div><div class="s">de ${wb.length} con superficie publicada · <a href="/es/que-se-compra-con-100000-dolares/">qué se compra con 100.000 $</a></div></div>` : ""}
</div>`; })()}
${SUB_CHECK[t.slug] ? `<h2>Qué comprobar antes de comprar</h2><p>${esc(SUB_CHECK[t.slug][1])}</p>` : ""}
<h2>Por país</h2><p>${[...new Set(list.map(p => p.country))].sort((a, b2) => esCountry(a).localeCompare(esCountry(b2), "es")).map(c => { const sb = subsetsOf(ctx.byCountry(c)).find(x => x.kind === "type" && x.key === t.slug); return `<a href="${sb ? esSubPath(c, sb) : esCountryPath(c)}">${esc(esCountry(c))}</a> (${list.filter(p => p.country === c).length})`; }).join(" · ")}</p>
<h2>${list.length === 1 ? "La ficha" : `Las ${list.length} fichas`}</h2>
${gridEs(list)}`,
    });
  }

  /* ── una ficha ── */
  for (const p of inv) {
    const url = esListingPath(p);
    const band = bandOf(p), ty = typeOf(p);
    const co = COSTS[p.country], cesc = ES.costs[p.country];
    const rule = OWN_RULES.find(x => x[1] === p.country);
    const allIn = co ? Math.round(p.usd * (1 + (co.lo + co.hi) / 200)) : null;
    const lc = (LINK.results || {})[p.id];
    const hist = PRICES[p.id] || [];
    const sim = inv.filter(x => x.id !== p.id && (x.country === p.country || bandOf(x).slug === band.slug)).slice(0, 3);
    const aqui = inv.filter(x => x.country === p.country);
    const aquiUsd = aqui.map(x => x.usd);
    const puesto = aqui.filter(x => x.usd < p.usd).length + 1;
    const iAqui = aqui.findIndex(x => x.id === p.id);
    const antes = iAqui > 0 ? aqui[iAqui - 1] : null;
    const despues = iAqui >= 0 && iAqui < aqui.length - 1 ? aqui[iAqui + 1] : null;
    const orilla = shoreEs(p);
    const dias = diasEs(p.added);
    const cerca = inv.filter(x => x.id !== p.id && coordEs(x) && coordEs(p))
      .map(x => [x, kmEs(p, x)]).filter(([, d]) => d != null && d <= 400)
      .sort((a, b) => a[1] - b[1]).slice(0, 4);
    const facts = [
      ["Precio", `${usd(p.usd)}${p.local ? ` · ${String(p.local).replace(/(\d),(?=\d{3}\b)/g, "$1.")}` : ""}`],
      ["Tipo", esType(p.type)],
      p.bd ? ["Dormitorios", p.bd] : null,
      p.ba ? ["Baños", p.ba] : null,
      p.built ? ["Construido", `${p.built} m²`] : null,
      p.land ? ["Parcela", `${p.land} m²`] : null,
      p.frontage ? ["Frente de playa", `${p.frontage} m`] : null,
      p.built ? ["Por m² construido", usd(Math.round(p.usd / p.built))] : null,
      p.frontage ? ["Por metro de frente de playa", usd(Math.round(p.usd / p.frontage))] : null,
      (() => { const ap = airportsNear(coordEs(p)); if (!ap) return null; const f = x => `${x.city || x.name} (${x.iata}), ${x.km} km`; return ["Aeropuerto más cercano", `${f(ap.near)}${ap.hub ? `; gran aeropuerto más cercano ${f(ap.hub)}` : ""}, en línea recta`]; })(),
      ["Lo vende", p.seller || p.src],
      ["Añadida", p.added],
      allIn ? ["Todo incluido, con gastos", `≈ ${usd(allIn)}`] : null,
    ].filter(Boolean);
    page(url, {
      title: esTitle(p.name_es || p.name, usd(p.usd), esCountry(p.country)),
      desc: `${p.name_es || p.name}: ${lcFirst(esType(p.type))} sobre la playa en ${p.loc}, ${esCountry(p.country)}, ${usd(p.usd)}. Con la frase del vendedor que lo prueba.`,
      crumbs: [H, [esRegionPath(p.region), esRegion(p.region)], [esCountryPath(p.country), esCountry(p.country)], [url, p.name_es || p.name]],
      alt: [{ lang: "en", href: listingPath(p) }, { lang: "es", href: url }],
      image: "/" + p.img,
      jsonld: [breadcrumbLD([H, [esCountryPath(p.country), esCountry(p.country)], [url, p.name_es || p.name]]),
        { "@context": "https://schema.org", "@type": "Residence", "@id": "https://onlybeachfronthomes.com" + url + "#residence", name: p.name_es || p.name, description: p.evid_es || p.evid, url: "https://onlybeachfronthomes.com" + url, image: ["https://onlybeachfronthomes.com/" + p.img, ...(p.gal || []).map(g => "https://onlybeachfronthomes.com/" + g)],
          address: { "@type": "PostalAddress", addressLocality: p.loc, addressCountry: esCountry(p.country) },
          ...(coordEs(p) ? { geo: { "@type": "GeoCoordinates", latitude: coordEs(p).lat, longitude: coordEs(p).lon } } : {}),
          ...(p.built ? { floorSize: { "@type": "QuantitativeValue", value: p.built, unitCode: "MTK" } } : {}),
          ...(p.bd ? { numberOfBedrooms: p.bd } : {}), ...(p.ba ? { numberOfBathroomsTotal: p.ba } : {}),
          offers: { "@type": "Offer", price: p.usd, priceCurrency: "USD", availability: p.down ? "https://schema.org/Discontinued" : "https://schema.org/InStock", url: p.url, seller: { "@type": "Organization", name: p.seller || p.src } } },
        { "@context": "https://schema.org", "@type": "RealEstateListing", name: p.name_es || p.name, url: "https://onlybeachfronthomes.com" + url, image: "https://onlybeachfronthomes.com/" + p.img, datePosted: p.added, dateModified: p.added, inLanguage: "es", description: p.evid_es || p.evid, mainEntity: { "@id": "https://onlybeachfronthomes.com" + url + "#residence" }, offers: { "@type": "Offer", price: p.usd, priceCurrency: "USD", url: "https://onlybeachfronthomes.com" + url } }],
      body: `<div class="hero">
<div>
<h1>${esc(p.name_es || p.name)}</h1>
<p class="lead">${p.flag} ${esc(p.loc)}, ${esc(esCountry(p.country))}</p>
<p class="pricehead"><strong>${usd(p.usd)}</strong>${p.local && !/^USD /.test(p.local) ? ` <span class="note">${esc(String(p.local).replace(/(\d),(?=\d{3}\b)/g, "$1."))}</span>` : ""}${p.bd ? ` · ${p.bd} dorm.` : ""}${p.built ? ` · ${p.built} m²` : ""}</p>
<p>${ownChip(p.own)}${p.down ? `<span class="chip crit">Anuncio del vendedor no encontrado desde el ${esc(p.down)}</span>` : p.verified ? '<span class="chip ok">✓ Enlace comprobado</span>' : ""}${p.np ? '<span class="chip warn">Sobre plano u obra nueva</span>' : ""}<span class="chip">${esc(ES.bands[band.slug])}</span></p>
<h2 style="margin-top:18px">Por qué esta cuenta como primera línea</h2>
<blockquote class="quote">${esc(p.evid_es || p.evid)}<cite>Palabras del propio vendedor, en ${esc(p.src)}, en su idioma original. Citamos, no parafraseamos${p.evid_es && /Traducci[oó]n nuestra/i.test(p.evid_es) ? ", y la traducción es nuestra" : ""}.</cite></blockquote>
<p><a class="btn" href="${esc(p.url)}" rel="nofollow noopener" target="_blank">${p.down ? `La página del vendedor en ${esc(p.src)} (no encontrada el ${esc(p.down)})` : `Ver el inmueble en ${esc(p.src)}`}</a>
<a class="btn ghost" href="/contact/?ref=${p.id}">Pregúntenos por ella</a></p>
<div class="sharebar"><button type="button" data-act="save" data-id="${p.id}" aria-pressed="false">☆ Guardar</button><button type="button" data-act="share">Compartir</button><button type="button" data-act="copy">Copiar enlace</button><button type="button" data-act="cmp" data-id="${p.id}" aria-pressed="false">Comparar</button><a class="cmpgo" hidden href="/">Comparar</a><details class="shmore"><summary>Más</summary><div><a href="https://wa.me/?text=${encodeURIComponent((p.name_es || p.name) + " https://onlybeachfronthomes.com" + url)}" rel="nofollow noopener" target="_blank">WhatsApp</a><!--email_off--><a href="mailto:?subject=${encodeURIComponent(p.name_es || p.name)}&body=${encodeURIComponent("https://onlybeachfronthomes.com" + url)}">Email</a><!--/email_off--><button type="button" data-act="print">Imprimir</button></div></details></div>
</div>
<div><img class="lphoto" src="/${p.img}"${heroSrcset(p.img)} alt="${esc(esType(p.type))} sobre la playa en ${esc(p.loc)}, ${esc(esCountry(p.country))}" width="760" height="507" fetchpriority="high" decoding="async">
${(p.gal || []).length ? `<ul class="lgal" aria-label="Más fotos">${p.gal.map((g, i) => `<li><a href="/${g}" target="_blank" rel="noopener"><img src="/${g.replace(/\.webp$/, "@480.webp")}" alt="Foto ${i + 2} de ${p.gal.length + 1}: ${esc(esType(p.type))} en ${esc(p.loc.split(",")[0])}" width="160" height="107" loading="lazy" decoding="async"></a></li>`).join("")}</ul>` : ""}
<p class="note" style="margin-top:8px">Foto publicada por ${esc(p.src)}.</p></div>
</div>
<nav class="jump" aria-label="En esta página">
<a href="#numeros">Los números</a><a href="#propiedad">Quién puede comprarla</a><a href="#gastos">Lo que se paga encima</a><a href="#orilla">Compruebe la orilla</a><a href="#seguir">Dónde seguir</a>
</nav>

<h2 id="vistazo">De un vistazo</h2>
<div class="stat">
<div><div class="k">Precio</div><div class="v">${usd(p.usd)}</div><div class="s">${esc(p.local ? String(p.local).replace(/(\d),(?=\d{3}\b)/g, "$1.") : "precio publicado")}</div></div>
<div><div class="k">Qué hay en la orilla</div><div class="v">${orilla === "arena" ? "Arena" : orilla === "roca" ? "Roca" : "No lo dice"}</div><div class="s">${orilla === "arena" ? "las palabras del vendedor hablan de arena o playa" : orilla === "roca" ? "el límite es el agua, no hay playa" : "el anuncio no lo dice"}</div></div>
${aqui.length > 1 ? `<div><div class="k">Entre nuestras ${aqui.length} de ${esc(esCountry(p.country))}</div><div class="v">${puesto === 1 ? "La más barata" : puesto === aqui.length ? "La más cara" : `${puesto}ª de ${aqui.length}`}</div><div class="s">más cara que el ${pctEs(p.usd, aquiUsd)}% de las que listamos allí</div></div>` : ""}
${aqui.length > 2 ? (() => { const m = median(aquiUsd), d = Math.round(100 * (p.usd - m) / m); return `<div><div class="k">Frente a la mediana de ${esc(esCountry(p.country))}</div><div class="v">${d === 0 ? "En la mediana" : (d > 0 ? "+" : "") + d + "%"}</div><div class="s">mediana de nuestras ${aquiUsd.length} allí: ${usd(m)}</div></div>`; })() : ""}
${p.built ? (() => { const m2Aqui = aqui.filter(x => x.built > 0).map(x => x.usd / x.built), mine = p.usd / p.built; return `<div><div class="k">Por m² construido</div><div class="v">${usd(Math.round(mine))}</div><div class="s">${m2Aqui.length > 1 ? `el ${pctEs(mine, m2Aqui)}% de nuestras fichas de ${esc(esCountry(p.country))} sale más barato por m²` : `${p.built} m² construidos; la única de allí con superficie`}</div></div>`; })() : ""}
${p.frontage ? `<div><div class="k">Frente de playa</div><div class="v">${p.frontage} m</div><div class="s">${usd(Math.round(p.usd / p.frontage))} el metro</div></div>` : ""}
${dias != null ? `<div><div class="k">En este índice</div><div class="v">${dias === 0 ? "Hoy" : dias === 1 ? "1 día" : `${dias} días`}</div><div class="s">desde el ${esc(p.added)}</div></div>` : ""}
</div>
${aqui.length > 2 ? `<p class="note">Dónde queda en precio entre las ${aqui.length} fichas de ${esc(esCountry(p.country))} que hemos verificado:</p>
<div class="meter"><span style="width:${Math.max(3, pctEs(p.usd, aquiUsd))}%"></span></div>
<p class="note">${usd(Math.min(...aquiUsd))} a la izquierda, ${usd(Math.max(...aquiUsd))} a la derecha. Es nuestro inventario, no el mercado de ${esc(esCountry(p.country))}.</p>` : ""}

<h2 id="numeros">Los números</h2>
<div class="kv">${facts.map(([k, v]) => `<div${String(v).length > 44 ? ' class="kvw"' : ""}><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join("")}</div>
${p.tenure ? `<h2>Título y tenencia</h2><p>${esc(tenureEs(p.tenure))}</p>` : ""}
${rule ? `<h2 id="propiedad">¿Puede comprarla un extranjero?</h2><p>${ownChip(p.own)}</p><p>${esc(ES.own[p.country] || rule[3])}</p>` : ""}
${(p.note_es || p.note) ? `<div class="card"><h3 style="margin-top:0">Lo que no hemos podido confirmar</h3><p style="margin:0">${esc(p.note_es || noteEs(p.note) || p.note)}</p></div>` : ""}
${co && cesc ? `<h2 id="gastos">Lo que se paga por encima del precio</h2><p>En ${esc(esCountry(p.country))} un comprador extranjero debe contar con un <strong>${co.lo}% a ${co.hi}%</strong> del precio en gastos, que sobre ${usd(p.usd)} son entre ${usd(Math.round(p.usd * co.lo / 100))} y ${usd(Math.round(p.usd * co.hi / 100))}.</p><ul class="plain">${cesc.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul><p class="note">Recurrente: ${esc(cesc.annual)}</p>` : ""}
${co ? `<h3 id="calculo">Lo que le cuesta, con hipoteca</h3><div class="card calc" data-price="${p.usd}" data-lo="${co.lo}" data-hi="${co.hi}" data-es="1">
<div class="calcrow"><label>Entrada % <input type="number" name="dep" value="30" min="0" max="100" inputmode="decimal"></label><label>Interés % <input type="number" name="rate" value="4.5" min="0" max="20" step="0.1" inputmode="decimal"></label><label>Años <input type="number" name="yrs" value="20" min="1" max="40" inputmode="numeric"></label></div>
<p class="calcout" aria-live="polite"></p><p class="note" style="margin:0">Gastos de compra al punto medio entre el ${co.lo} y el ${co.hi}%. A un comprador extranjero el banco suele pedirle entre un 30 y un 50% de entrada; esto es aritmética, no una oferta.</p></div>` : ""}
${(p.fac || []).length ? `<h2>Lo que menciona el anuncio</h2><ul class="facts">${p.fac.map(f => `<li>${esc(facEs(f))}</li>`).join("")}</ul>` : ""}
${lc && (lc.state === "gone" || lc.state === "error") ? `<div class="card"><h3 style="margin-top:0">Este anuncio ya no está</h3><p style="margin:0">Nuestra comprobación diaria no encontró el anuncio del vendedor el ${esc(lc.at)}. La última vez que se confirmó vivo fue el ${esc(lc.last_live || p.added)}. <a href="${esCountryPath(p.country)}">Vea qué más hay en esa costa.</a></p></div>` : (lc && lc.last_live ? `<p class="note">Página del vendedor confirmada viva el ${esc(lc.last_live)} por una comprobación automática que corre cada mañana.</p>` : "")}
${hist.length > 1 ? `<h2>Historial de precio</h2><div class="tbl"><table class="sortable"><thead><tr><th>Registrado</th><th>Precio</th></tr></thead><tbody>${hist.slice().reverse().map(h => `<tr><td>${esc(h.on)}</td><td>${usd(h.usd)}</td></tr>`).join("")}</tbody></table></div>` : ""}
${(() => {
  const k = RISK.byCountry[p.country], pr = k && RISK.profiles[k];
  return pr ? `<h2>Qué hace esta costa</h2><p>${esc(pr.es)}</p>` : "";
})()}

<h2 id="orilla">Compruebe usted mismo la orilla</h2>
<p>Antes de contactar con nadie, mire la imagen de satélite. Si hay una carretera pública, un dique o una reserva de dunas entre la parcela y el agua se ve en segundos, y es lo que con más probabilidad le hará cambiar de opinión.</p>
<p><a class="btn ghost" href="/es/mapa/">Abrir el mapa</a>
<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordEs(p) ? coordEs(p).lat + "," + coordEs(p).lon : p.loc + ", " + p.country)}" rel="nofollow noopener" target="_blank">Vista satélite de ${esc(p.loc.split(",")[0])}</a>
${coordEs(p) ? `<a class="btn ghost" href="https://www.openstreetmap.org/?mlat=${coordEs(p).lat}&mlon=${coordEs(p).lon}#map=16/${coordEs(p).lat}/${coordEs(p).lon}" rel="nofollow noopener" target="_blank">OpenStreetMap</a> <a class="btn ghost" href="https://coastal.climatecentral.org/map/14/${coordEs(p).lon}/${coordEs(p).lat}/?theme=sea_level_rise&map_type=year&basemap=roadmap&contiguous=true&elevation_model=best_available&forecast_year=2050&pathway=ssp3rcp70&percentile=p50&refresh=true&return_level=return_level_1&rl_model=gtsr&slr_model=ipcc_2021_med" rel="nofollow noopener" target="_blank">Riesgo de inundación costera en 2050 (Climate Central)</a>` : ""}</p>
<div class="actionbar" aria-label="Acciones rápidas"><span class="ab-price">${usd(p.usd)}</span><a class="btn" href="${esc(p.url)}" rel="nofollow noopener" target="_blank">Ver anuncio</a><a class="btn ghost" href="/contact/?ref=${p.id}">Preguntar</a></div>

<h2 id="seguir">Dónde seguir mirando</h2>
<p><a href="${esCountryPath(p.country)}">Todo en ${esc(esCountry(p.country))}</a> · <a href="${esRegionPath(p.region)}">${esc(esRegion(p.region))}</a> · <a href="${esBandPath(band)}">Primera línea ${esc(ES.bands[band.slug])}</a> · <a href="${listingPath(p)}">This listing in English</a></p>
${antes || despues ? `<p class="note">Por precio en ${esc(esCountry(p.country))}: ${antes ? `<a href="${esListingPath(antes)}">← ${esc(antes.name)}, ${usd(antes.usd)}</a>` : "nada más barato aquí"}${antes && despues ? " · " : ""}${despues ? `<a href="${esListingPath(despues)}">${esc(despues.name)}, ${usd(despues.usd)} →</a>` : "nada más caro aquí"}</p>` : ""}
${cerca.length ? `<h3>Las más cercanas que hemos verificado</h3><ul class="plain">${cerca.map(([x, d]) => `<li><a href="${esListingPath(x)}">${esc(x.name)}</a> <span class="note">${esc(x.loc)} · a unos ${d} km · ${usd(x.usd)}</span></li>`).join("")}</ul><p class="note">Distancia en línea recta entre los dos pueblos, no por carretera.</p>` : ""}
${sim.length ? `<div class="noprint"><h2>Parecidas</h2>${gridEs(sim)}</div>` : ""}
<p class="note" style="margin-top:22px">Ficha ${p.id}. Si algo de aquí está desfasado, <a href="/contact/?ref=${p.id}">dígalo</a> y lo corregimos o la retiramos.</p>`,
    });
  }

  /* ── costes ── */
  {
    const rows = countries.filter(c => COSTS[c] && ES.costs[c]).sort((a, b) => COSTS[a].lo - COSTS[b].lo);
    page("/es/costes/", {
      title: `Qué cuesta comprar en primera línea de playa, país por país`,
      desc: `Gastos de compra para un extranjero en ${rows.length} países, del 1% al 21% del precio, con cada componente desglosado.`,
      crumbs: [H, ["/es/costes/", "Costes de compra"]],
      alt: [{ lang: "en", href: "/costs/" }, { lang: "es", href: "/es/costes/" }],
      body: `<h1>Lo que se paga por encima del precio</h1>
<p class="lead">El precio de venta no es lo que sale de su cuenta. En los ${rows.length} países de este índice, los gastos de compra de un extranjero van de aproximadamente el 1% al 21% del precio. En una casa de 300.000 dólares eso es la diferencia entre 3.000 y 63.000, y casi nunca aparece en el folleto.</p>
<div class="tbl"><table class="sortable"><thead><tr><th>País</th><th>Coste de compra</th><th>Sobre 300.000</th><th>Recurrente</th></tr></thead><tbody>
${rows.map(c => { const x = COSTS[c], e = ES.costs[c], l = ctx.byCountry(c);
        return `<tr><td><a href="${esCountryPath(c)}">${l[0].flag} ${esc(esCountry(c))}</a></td><td><strong>${x.lo}–${x.hi}%</strong></td><td>${usd(Math.round(300000 * x.lo / 100))} a ${usd(Math.round(300000 * x.hi / 100))}</td><td class="note">${esc(e.annual)}</td></tr>`; }).join("")}
</tbody></table></div>
<h2>El extremo caro, y por qué</h2>
<p><strong>Seychelles, del 10 al 21%.</strong> Un no seychellense necesita autorización del gobierno para cada compra, y la sanction duty es del 12% del valor de mercado en una casa o en suelo. En un apartamento en régimen de condominio ese mismo derecho es del 1,5%, una diferencia que conviene entender antes de decidir qué se compra.</p>
<p><strong>Mauricio, del 11 al 13%.</strong> El derecho de registro para no ciudadanos pasó del 5% al 10% para escrituras inscritas a partir del 1 de julio de 2026. Cualquier guía que siga diciendo 5% está desfasada.</p>
<p><strong>Inglaterra y Australia.</strong> Las dos añaden un recargo dirigido al comprador no residente por encima del impuesto ordinario, y eso es lo que sube en la tabla a jurisdicciones que por lo demás serían medias.</p>
<h2>Qué incluyen estas cifras</h2>
<p>Impuesto de transmisión o timbre, notaría y registro, abogado y cualquier recargo o tasa de autorización al extranjero. No incluyen la comisión de la agencia allí donde la paga el vendedor por costumbre, y no incluyen lo que puede deber al salir: varios países retienen una parte del precio de venta a un vendedor no residente y ajustan después.</p>
<p class="note">Investigado en publicaciones de las administraciones tributarias y en los resúmenes por país de las grandes firmas, no en páginas comerciales de agencias. Cambian, a veces a mitad de año. Tómelo como la cifra que hay que confirmar con un notario local, no como un presupuesto.</p>
<p><a href="/es/propiedad-extranjera/">Y aquí, quién puede tener qué</a></p>`,
    });
  }

  /* ── propiedad extranjera ── */
  {
    const groups = ["direct", "conditional", "structure"];
    const titles = { direct: "Se puede tener directamente", conditional: "Se puede, con condiciones", structure: "El suelo no, un arrendamiento o una sociedad sí" };
    page("/es/propiedad-extranjera/", {
      title: `¿Puede un extranjero comprar en primera línea de playa? País por país`,
      desc: `Qué puede tener realmente un comprador extranjero en ${OWN_RULES.length} países: pleno dominio, pleno dominio con permiso, o un arrendamiento o sociedad porque el suelo no puede ser de un extranjero.`,
      crumbs: [H, ["/es/propiedad-extranjera/", "Quién puede comprar"]],
      alt: [{ lang: "en", href: "/ownership/" }, { lang: "es", href: "/es/propiedad-extranjera/" }],
      body: `<h1>Qué puede tener realmente un extranjero</h1>
<p class="lead">En una compra en la costa esto importa más que el precio. En algunos de estos países usted toma exactamente el mismo título que un nacional. En otros el suelo no puede ser de un extranjero y lo que cambia de manos es un arrendamiento o unas participaciones. Ponemos cada país en uno de tres grupos y decimos dónde está la trampa.</p>
${groups.map(g => {
        const rows = OWN_RULES.filter(r => r[2] === g).sort((a, b) => esCountry(a[1]).localeCompare(esCountry(b[1]), "es"));
        if (!rows.length) return "";
        return `<h2>${ownChip(g)} ${esc(titles[g])}</h2>
<div class="tbl"><table><tbody>${rows.map(r => {
          const has = countries.includes(r[1]);
          return `<tr><td style="width:180px"><strong>${r[0]} ${has ? `<a href="${esCountryPath(r[1])}">${esc(esCountry(r[1]))}</a>` : esc(esCountry(r[1]))}</strong></td><td>${esc(ES.own[r[1]] || r[3])}</td></tr>`;
        }).join("")}</tbody></table></div>`;
      }).join("")}
<h2>Tres trampas que son propias de la costa</h2>
<p><strong>La franja de la orilla muchas veces no está en venta.</strong> Muchos países reservan una banda por encima de la línea de pleamar como dominio público: reserva de dunas, zona marítimo-terrestre, servidumbre de tránsito. Una parcela puede ser genuinamente de primera línea y aun así terminar antes del agua en el plano. Pida el plano del catastro o del topógrafo, no el folleto.</p>
<p><strong>Los mínimos los fija el estado, no el país.</strong> Malasia es el caso más claro: el precio mínimo que debe superar un extranjero lo fija cada estado, y un inmueble por debajo de ese mínimo simplemente no se le puede vender, por mucho que las dos partes quieran.</p>
<p><strong>Un arrendamiento no es un pleno dominio corto.</strong> Donde la respuesta son 50 o 99 años, lea qué pasa en la renovación y quién decide. En Indonesia, Vietnam, Tailandia y Zanzíbar la estructura es normal y funciona, pero es otro activo distinto del pleno dominio y hay que valorarlo como tal.</p>
<p class="note">Esto es información publicada e investigada, no asesoramiento legal, y no somos abogados. Las normas cambian y se aplican localmente. Úselo para saber qué preguntar a un notario de ese país.</p>`,
    });
  }

  /* ── criterio ── */
  page("/es/que-es-primera-linea/", {
    title: `Qué cuenta como primera línea de playa, y qué descartamos`,
    desc: `Nuestro criterio cabe en una frase: la página del propio vendedor tiene que decir que el inmueble está sobre la playa. La etiqueta del portal no vale, "a cinco minutos" no vale, y una carretera pública entre la parcela y la arena es un descarte.`,
    crumbs: [H, ["/es/que-es-primera-linea/", "Nuestro criterio"]],
    alt: [{ lang: "en", href: "/beachfront-criteria/" }, { lang: "es", href: "/es/que-es-primera-linea/" }],
    body: `<h1>Qué cuenta aquí como primera línea de playa</h1>
<p class="lead">Todos los portales dicen tener fichas en primera línea. Casi ninguno le dirá qué entiende por eso. El nuestro, en una frase: <strong>la página del propio vendedor tiene que decir, con sus palabras, que el inmueble está sobre la playa, la orilla o el agua.</strong></p>
<h2>Por qué las palabras del vendedor y no la etiqueta del portal</h2>
<p>Los grandes portales dejan marcar una casilla de "primera línea" a quien sube el anuncio, y muchos la aplican además de forma automática a partir de un código postal o del nombre de una promoción. Hemos leído cientos de anuncios etiquetados como primera línea cuya propia descripción decía "a cinco minutos andando de la arena". La etiqueta es un filtro para el portal, no una afirmación que nadie vaya a sostener. La descripción la escribe la agencia que tendrá que coger el teléfono cuando usted llegue y se encuentre una carretera delante. Así que citamos la descripción e ignoramos la etiqueta.</p>
<h2>Qué aceptamos</h2>
<ul class="plain">
<li>"Absolute beachfront", "directamente sobre la playa", "la arena es su jardín", "primera línea".</li>
<li>Una cifra de frente de playa: "380 m de frente", "más de 100 metros de playa privada".</li>
<li>Una descripción que pone el límite de la parcela en el agua: "se extiende desde la carretera principal directamente hasta la playa".</li>
<li>"Oceanfront" o "suspendida sobre el océano" en una orilla rocosa, donde no hay arena pero el agua es el límite.</li>
</ul>
<h2>Qué descartamos, por bueno que sea el inmueble</h2>
<ul class="plain">
<li>"A cinco minutos de la playa", "a un paseo", "con acceso a la playa cerca".</li>
<li>"Vistas al mar", "vistas panorámicas al océano". Una vista no es un frente.</li>
<li>"Casi en la playa", "a una casa de la playa". Hemos visto las dos, literalmente.</li>
<li>Una carretera pública, una carretera costera o un espigón entre la parcela y la arena, aunque el vendedor siga llamándolo primera línea.</li>
<li>Un amarre en marina o laguna vendido como waterfront, donde a la playa se llega en barco.</li>
<li>Un anuncio cuyas únicas imágenes son renders, o una foto de la zona en vez del inmueble.</li>
</ul>
<h2>La regla de la carretera nos costó un país entero</h2>
<p>Investigamos Japón en serio y no publicamos nada. En la costa japonesa accesible hay casi siempre una carretera costera pública o un dique entre las parcelas privadas y el agua. Los dos mejores candidatos que encontramos se anunciaban como oceanfront y como beachfront, y los dos reconocían la carretera en su propio texto, uno de ellos en el mismo párrafo. Con este criterio son descartes, así que Japón no tiene ninguna ficha aquí. Preferimos cubrir ${countries.length} países con honestidad que ${countries.length + 1} con un asterisco.</p>
<h2>Lo demás que comprobamos antes de publicar</h2>
<ul class="plain">
<li>El enlace responde, y sigue mostrando ese anuncio y no una página de búsqueda.</li>
<li>La foto se descarga como bytes de imagen reales desde la página del vendedor. Un marcador de posición de 225 bytes es por donde entra el inventario falso.</li>
<li>El precio es el del vendedor, en su moneda, convertido a un tipo con fecha.</li>
<li>Qué puede tener legalmente un extranjero en ese país, que a menudo no es el pleno dominio.</li>
<li>Qué cuesta cerrar, que va de un 1% a un 21% según el país.</li>
</ul>
<p><a class="btn" href="/rejected/">Vea lo que descartamos</a> <a class="btn ghost" href="/es/metodo/">Lea el método completo</a></p>`,
  });

  /* ── método ── */
  page("/es/metodo/", {
    title: `Cómo comprobamos cada ficha`,
    desc: `El método: las palabras del propio vendedor, una foto descargada de verdad, un enlace que responde, un precio con fecha y la situación de la propiedad extranjera. Publicado para que se pueda auditar.`,
    crumbs: [H, ["/es/metodo/", "El método"]],
    alt: [{ lang: "en", href: "/methodology/" }, { lang: "es", href: "/es/metodo/" }],
    body: `<h1>Cómo llega una ficha hasta aquí</h1>
<p class="lead">Publicado entero, con fecha, y aplicado igual a todas las fichas. Si en algún sitio hemos incumplido nuestra propia regla, esta página es con la que se nos puede exigir.</p>
<h2>1. La prueba de primera línea</h2>
<p>La página del propio vendedor tiene que decir que el inmueble está sobre la playa, la orilla o el agua. Copiamos la frase literal en la ficha y decimos dónde la leímos. Las etiquetas, las casillas y las categorías de un portal nunca se usan como prueba. <a href="/es/que-es-primera-linea/">El criterio completo está aquí.</a></p>
<p>No todas las frases sobre el mar son la misma clase de frase, y desde el 22 de noviembre de 2026 el filtro lee la diferencia. Una <strong>afirmación de posición</strong> dice dónde está el edificio: <i>prima linie pe plaja</i>, <i>на първа линия</i>, "directamente en la playa", "acceso directo a la arena". Si eso es falso, el vendedor se equivoca en un hecho, y un hecho es algo que se le puede pedir por escrito. Una <strong>afirmación de ambiente</strong> dice qué se siente: "junto al mar", "vistas al mar", <i>la malul mării</i>, <i>край морето</i>. Eso es cierto para medio pueblo. Solo entra la primera clase.</p>
<p>La distinción no es pedantería: es donde viven los anuncios falsos. <i>La malul mării</i> se traduce como "a la orilla del mar", suena a posición y no lo es, porque es lo que un agente rumano escribe de cualquier cosa a la vista de la costa. El polaco <i>w pierwszej linii zabudowy</i> se traduce como "en la primera línea de edificación", suena a una afirmación sobre el agua y es un término urbanístico que vale para la primera fila de casas de cualquier calle. Si se traduce primero, la diferencia se pierde. Por eso el filtro lee el original, y por eso cada ficha cita al vendedor en su idioma con nuestra traducción etiquetada como nuestra.</p>
<h3>Lo que ese filtro hizo con una cosecha</h3>
<p>La tanda del 22 de noviembre de 2026, en los tres portales que permiten leer, entera:</p>
<div class="tbl"><table class="resp"><thead><tr><th>Paso</th><th>Anuncios</th></tr></thead><tbody>
<tr><td data-l="Paso">Leídos en los portales</td><td data-l="Anuncios">9.700</td></tr>
<tr><td data-l="Paso">Que merecían abrirse (el título no es parcela ni obra)</td><td data-l="Anuncios">2.900</td></tr>
<tr><td data-l="Paso">Con una afirmación de posición, no de ambiente</td><td data-l="Anuncios">213</td></tr>
<tr><td data-l="Paso">Que sobrevivieron a una segunda lectura más estricta</td><td data-l="Anuncios">145</td></tr>
<tr><td data-l="Paso">Por debajo de la mediana por metro cuadrado de la primera línea verificada de su país</td><td data-l="Anuncios">72</td></tr>
<tr><td data-l="Paso"><strong>Publicados</strong></td><td data-l="Anuncios"><strong>63</strong></td></tr>
</tbody></table></div>
<p>Menos de uno de cada cien. La segunda lectura es la que más cuesta: tiró 68 anuncios que habían pasado la primera, entre ellos cuatro portugueses cuya primera línea resultó ser la del Duero y no la del Atlántico. <a href="/es/descartes/">Los que descartamos se publican con el motivo.</a></p>
<h2>2. El enlace tiene que responder</h2>
<p>Cada URL se descarga. El código de estado no basta: algunos portales devuelven un 200 alegre para un anuncio muerto y redirigen en silencio a una página de búsqueda regional, así que comprobamos también que la página sigue llevando la referencia propia de ese anuncio. Una ficha cuyo enlace deja de responder se marca y después se retira.</p>
<h2>3. La foto tiene que ser real</h2>
<p>La imagen principal se descarga y se inspecciona. Tiene que ser bytes de imagen reales, de un tamaño sensato, desde la página del vendedor. Un marcador de 225 bytes, un logotipo, un mapa, una foto de archivo de la zona o un render de una promoción sin construir no pasan. Cuando un render o una foto del entorno es lo único que tiene el vendedor, o dejamos el inmueble fuera o lo decimos en la ficha.</p>
<h2>4. El precio es el del vendedor</h2>
<p>Publicamos el precio de venta del vendedor en su propia moneda, más una conversión a dólares a un tipo medio con fecha. No ajustamos, no estimamos y no ponemos "desde". Cuando un vendedor da dos precios que no cuadran, lo decimos en la ficha en vez de elegir el que nos favorece.</p>
<h2>5. Propiedad y costes antes que nada</h2>
<p>De cada país establecemos qué puede tener legalmente un comprador extranjero y cuáles son los gastos de adquisición, a partir de publicaciones de las administraciones tributarias y de los resúmenes por país de las grandes firmas, no de folletos de agencia. Cuando una cifra no se puede confirmar, se queda fuera. Una cifra que falta se puede recuperar; una cifra equivocada publicada a un comprador, no.</p>
<h2>Lo que no vamos a hacer</h2>
<ul class="plain">
<li>Nada de escasez inventada. Ni "solo quedan dos", ni cuentas atrás, ni "los precios están subiendo".</li>
<li>Nada de rentabilidades, alquileres previstos ni revalorizaciones. No las sabemos, y quien le venda una tampoco.</li>
<li>Ninguna posición pagada en los resultados normales. Donde algo se paga, se dice en el propio sitio.</li>
<li>Ninguna ficha sin foto y sin enlace que funcione, por mucho que sumara al recuento.</li>
</ul>
<h2>Errores</h2>
<p>Los hemos cometido y los hemos publicado. La web estuvo tres meses con todas las fotos devolviendo un 404 y todos los enlaces al vendedor roto por un buscar-y-reemplazar descuidado, y aparte los metadatos de la página le decían a Google que el índice tenía 127 fichas cuando tenía 149. Las dos cosas están arregladas y las dos se comprueban ahora de forma automática en cada publicación, que es el único arreglo que dura. Si encuentra otro, <a href="/contact/">dígalo</a>.</p>`,
  });

  /* ── preguntas ── */
  {
    const top = countries.map(c => [c, ctx.byCountry(c).length]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const qa = [
      ["¿Qué hace que un inmueble sea de primera línea en esta web?",
        "Que lo diga la página del propio vendedor, con sus palabras. La etiqueta de un portal no cuenta, \"a cinco minutos de la playa\" no cuenta, y una carretera pública entre la parcela y la arena es un descarte. Citamos la frase en cada ficha para que usted la juzgue."],
      ["¿Cuál es el inmueble más barato en primera línea que tienen?",
        `${usd(cheapest)}. Hay ${inv.filter(p => p.usd < 100000).length} fichas por debajo de 100.000 dólares en todo el índice. Cualquier cosa más barata que diga estar sobre la playa, en nuestra experiencia, resulta no estarlo.`],
      ...top.map(([c]) => [`¿Puede un extranjero comprar en primera línea en ${esCountry(c)}?`, ES.own[c] || (OWN_RULES.find(x => x[1] === c) || [])[3] || ""]),
      ["¿Cuánto cuesta comprar por encima del precio?",
        "Entre un 1% y un 21% del precio según el país. Seychelles y Mauricio están arriba, y varios países de Latinoamérica y los Balcanes abajo. La tabla completa, con cada componente, está en /es/costes/."],
      ["¿Cobran algo al comprador?",
        "No. No hay cuota, ni comisión, ni suscripción. No somos una agencia inmobiliaria y no representamos al vendedor. Cada ficha le lleva directamente a quien vende."],
      ["¿Siguen disponibles estas fichas?",
        "Cada una estaba viva cuando la comprobamos, y la ficha muestra esa fecha. Los inmuebles salen del mercado sin que nadie nos avise, así que trate el enlace como la fuente de verdad y díganos cuando uno se caiga."],
      ["¿Puedo publicar aquí mi inmueble en primera línea?",
        "Sí, si pasa el criterio. El formulario está en /submit/ y pide las tres cosas sin las que no publicamos: la frase de su propio anuncio que sitúa el inmueble sobre la playa, una foto real y un enlace vivo."],
    ].filter(x => x[1]);
    page("/es/preguntas/", {
      title: `Preguntas sobre comprar en primera línea de playa`,
      desc: `Qué cuenta como primera línea, quién puede comprar, cuánto cuestan los gastos de cierre y si un extranjero puede comprar en Tailandia, Indonesia, Grecia o España.`,
      crumbs: [H, ["/es/preguntas/", "Preguntas"]],
      alt: [{ lang: "en", href: "/faq/" }, { lang: "es", href: "/es/preguntas/" }],
      jsonld: [{ "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "es", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
      body: `<h1>Preguntas que nos hacen</h1>
${qa.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join("")}
<p class="note" style="margin-top:20px">¿Falta alguna? <a href="/contact/">Pregúntenos</a> y la respuesta va a esta página.</p>`,
    });
  }

  /* ── mapa ── */
  page("/es/mapa/", {
    title: `Mapa de inmuebles en primera línea de playa en venta`,
    desc: `Todas las fichas en un mapa, con vista satélite para comprobar usted mismo la orilla antes de contactar con nadie.`,
    crumbs: [H, ["/es/mapa/", "Mapa"]],
    alt: [{ lang: "en", href: "/map/" }, { lang: "es", href: "/es/mapa/" }],
    body: `<h1>Todas las fichas en el mapa</h1>
<p class="lead">${inv.length} inmuebles en ${countries.length} países. Cambie a satélite y mire usted mismo la orilla: si hay una carretera, un dique o una duna entre la parcela y el agua se ve desde aquí en diez segundos, y es la comprobación más útil que puede hacer antes de contactar con nadie.</p>
<div id="map" style="height:min(70vh,640px);border:1px solid var(--line);border-radius:var(--r);background:var(--sunk2)"></div>
<p class="note" style="margin-top:10px">Las chinchetas están puestas en la localidad que indica el vendedor, no en el límite de la parcela, porque casi ningún vendedor publica la dirección exacta. Entienda una chincheta como "este pueblo, en este tramo de costa" y use el satélite y las fotos del vendedor para situarla con precisión.</p>
<h2>Qué mirar en la vista satélite</h2>
<ul class="plain"><li><strong>Lo que hay entre el edificio y el agua.</strong> Una carretera, un paseo marítimo con tráfico, una vía de tren o un dique son la diferencia entre primera línea y "cerca del mar".</li><li><strong>El color de la orilla.</strong> Arena clara, roca oscura o un muelle: el anuncio no siempre lo dice, y <a href="/es/roca-o-arena/">no es lo mismo para bañarse</a>.</li><li><strong>Los vecinos.</strong> Una parcela vacía delante puede ser una obra mañana; un hotel delante quiere decir que la primera línea es suya, no de usted.</li></ul>
<h2>Dónde hay más fichas</h2>
<p>${countries.map(c => [c, inv.filter(p => p.country === c).length]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => `<a href="${esCountryPath(c)}">${esc(esCountry(c))}</a> (${n})`).join(" · ")}. <a href="/es/cobertura/">Dónde el índice es flojo, y por qué.</a></p>
<p><a class="btn ghost" href="/es/paises/">Ver por países</a> <a class="btn ghost" href="/map/">The map in English</a></p>
<link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin>
<link rel="preconnect" href="https://tile.openstreetmap.org" crossorigin>
<link rel="dns-prefetch" href="https://server.arcgisonline.com">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
<style>
/* Same fix /map/ got on 23 November, which this page never received: Leaflet's
   own attribution link was told apart from the text beside it by colour alone,
   and in dark mode it sat at about 1.3:1 against the bar. The bar stays light
   in both schemes, which is also what keeps it readable over the tiles. After
   leaflet.min.css on purpose: it loses the specificity tie otherwise. */
.leaflet-container .leaflet-control-attribution{background:#fff;color:#333}
.leaflet-container .leaflet-control-attribution a{color:#0a4ea0;text-decoration:underline}
.leaflet-container .leaflet-control-attribution a:visited{color:#0a4ea0}
.leaflet-container .leaflet-control-attribution a:hover,.leaflet-container .leaflet-control-attribution a:focus-visible{color:#062f61}
.leaflet-popup-content .mploc{color:#5c5c5c}
</style>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js"></script>
<script>
(function(){
  if(!window.L){document.getElementById("map").innerHTML='<p style="padding:20px">El mapa no ha podido cargarse. <a href="/es/paises/">Vea por países</a>.</p>';return;}
  var map=L.map("map",{scrollWheelZoom:false}).setView([12,20],2);
  var calle=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; OpenStreetMap contributors'});
  var sat=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:18,attribution:'Imágenes &copy; Esri, Maxar, Earthstar Geographics'});
  calle.addTo(map);
  L.control.layers({"Mapa":calle,"Satélite":sat},null,{collapsed:false}).addTo(map);
  map.on("click",function(){map.scrollWheelZoom.enable()});
  fetch("/map.json").then(function(r){return r.json()}).then(function(d){
    var c=L.markerClusterGroup({maxClusterRadius:38});
    d.forEach(function(p){
      var m=L.marker([p.y,p.x],{title:p.n});
      m.bindPopup('<div style="min-width:190px"><img src="/'+p.g+'" alt="" style="width:100%;border-radius:8px;display:block;margin-bottom:6px" loading="lazy"><strong>'+p.f+" "+p.n.replace(/</g,"")+'</strong><br><span style="color:#777">'+p.l.replace(/</g,"")+'</span><br><strong>'+p.u.toLocaleString("es-ES",{useGrouping:"always"})+' USD</strong><br><a href="'+p.h+'">Abrir la ficha</a></div>');
      c.addLayer(m);
    });
    map.addLayer(c);
    try{map.fitBounds(c.getBounds().pad(0.1))}catch(e){}
  }).catch(function(){document.getElementById("map").innerHTML='<p style="padding:20px">No se han podido cargar las fichas. <a href="/es/paises/">Vea por países</a>.</p>'});
})();
</script>`,
  });

  /* ── el vocabulario ── */
  {
    const AC = [
      ["Español", "a pie de playa", "Al pie de la playa. Más fuerte que primera línea, porque habla del límite y no de la posición."],
      ["Español", "pie en la arena", "Raro y sin ambigüedad."],
      ["Español", "sin cruzar carreteras", "Sin cruzar ninguna carretera. Lo mejor que un anuncio español puede añadir a primera línea, porque responde a la pregunta que el adjetivo deja abierta."],
      ["Inglés", "absolute beachfront", "La parcela llega a la arena."],
      ["Inglés", "oceanfront", "En costa rocosa es la palabra correcta y la aceptamos: el agua es el límite."],
      ["Portugués", "pé na areia", "Pie en la arena. Los anuncios brasileños que la usan la cumplen."],
      ["Portugués", "frente total ao mar", "Frente total, distinto de frente ao mar, que puede ser solo orientación."],
      ["Italiano", "sulla spiaggia", "Sobre la playa."],
      ["Italiano", "fronte mare", "Frente al mar. Suele ser honesto, pero residence fronte mare puede referirse al bloque y no al piso."],
      ["Rumano", "prima linie la mare", "Primera línea al mar. En el Mar Negro suele ser exacto."],
      ["Turco", "denize sıfır", "Cero al mar. La expresión más clara de esta lista."],
      ["Griego", "epi tis thalassis", "Sobre el mar."],
      ["Francés", "pieds dans l'eau", "Pies en el agua."],
      ["Croata", "prvi red do mora", "Primera fila al mar."],
      ["Alemán", "direkt am Strand", "Directamente en la playa."],
          ["Polaco", "pierwsza linia brzegowa", "Primera línea de costa. Los anuncios polacos que la usan hablan del edificio, y las diecisiete fichas polacas que publicamos la dicen."],
      ["Polaco", "nad samym morzem", "Justo sobre el mar. La palabra que trabaja es samym: nad morzem a secas solo quiere decir en la costa."],
      ["Portugués", "primeira linha de mar", "Primera línea de mar. Más fuerte que frente ao mar, que puede referirse solo a hacia dónde miran las ventanas."],
      ["Rumano", "direct pe plaja", "Directamente en la playa. Hay que leer lo que va delante: una piscina también puede estar en la playa."],
];
    const RE = [
      ["Español", "a 5 minutos de la playa", "Cinco minutos de quién."],
      ["Español", "vistas al mar", "Una vista no es un frente. Es el descarte más frecuente que hacemos."],
      ["Español", "primera línea", "Sola, muchas veces se refiere a la promoción y no a la vivienda. Pregunte a cuál."],
      ["Español", "segunda línea", "El vendedor le está diciendo que no es primera línea. Créale."],
      ["Español", "basta con cruzar la calle", "Entonces hay una calle entre la puerta y la arena, diga lo que diga el titular. Lo vimos bajo un titular de primera línea en Mojácar."],
      ["Español", "a solo unos pasos", "Unos pasos son una distancia, y una distancia declarada manda."],
      ["Inglés", "beach access", "Acceso desde dónde. Toda casa del pueblo tiene acceso a la playa."],
      ["Inglés", "steps from the beach", "Pasos contados por el vendedor, nunca por usted."],
      ["Portugués", "a poucos passos da praia", "A pocos pasos de la playa."],
      ["Italiano", "vista mare", "Vista al mar."],
      ["Griego", "50 metra apo tin thalassa", "50 metros del mar. Una distancia declarada manda sobre cualquier etiqueta."],
      ["Turco", "denize yakın", "Cerca del mar."],
      ["Cualquiera", "complejo en primera línea", "El complejo, no su puerta. Pregunte qué hay entre su vivienda y la arena."],
          ["Cualquiera", "Avenida Beira-Mar", "Una calle puede llamarse como el mar. Una dirección no es una posición, y lo que las distingue es la palabra que va justo delante."],
      ["Portugués", "vista mar sobre a praia", "Vista al mar por encima de una playa. El engaño más común en Portugal: cuatro anuncios pasaron nuestra primera lectura con fórmulas así."],
      ["Portugués", "unidade fracionada", "El precio compra una parte del piso y quince días al año, no el piso."],
      ["Polaco", "blisko plazy", "Cerca de la playa. Cerca es la palabra que usa el vendedor para decir que no está encima."],
      ["Rumano", "la 100 m de plaja", "Una distancia declarada zanja el asunto, diga lo que diga el titular."],
];
    const row = r => `<tr><td data-l="Idioma">${esc(r[0])}</td><td data-l="Expresión"><strong>${esc(r[1])}</strong></td><td data-l="Qué significa">${esc(r[2])}</td></tr>`;
    page("/es/glosario/", {
      title: `Primera línea en 14 idiomas: las palabras que valen y las que no`,
      desc: `Las expresiones exactas que sitúan un inmueble sobre la arena en español, inglés, portugués, italiano, griego, turco y más, y las que suenan igual y no lo son.`,
      crumbs: [H, ["/es/glosario/", "Las palabras"]],
      alt: [{ lang: "en", href: "/glossary/" }, { lang: "es", href: "/es/glosario/" }],
      body: `<h1>Qué significan de verdad las palabras</h1>
<p class="lead">Para construir este índice hemos leído anuncios en catorce idiomas, y lo más útil que hemos aprendido es que cada idioma tiene una expresión que significa que la parcela toca el agua y tres o cuatro que lo parecen y no lo son. Aquí están las dos listas. Nada de esto es opinión nuestra: cada expresión se ha leído en un anuncio real.</p>
<h2 id="aceptamos">Expresiones que aceptamos</h2>
<div class="tbl"><table class="resp"><caption>Sitúan el inmueble en el límite. Aun así leemos el resto de la descripción.</caption><thead><tr><th>Idioma</th><th>Expresión</th><th>Qué significa</th></tr></thead><tbody>${AC.map(row).join("")}</tbody></table></div>
<h2 id="descartamos">Expresiones que descartamos</h2>
<div class="tbl"><table class="resp"><caption>Describen cercanía, una vista o una promoción. Ninguna es un frente.</caption><thead><tr><th>Idioma</th><th>Expresión</th><th>Por qué falla</th></tr></thead><tbody>${RE.map(row).join("")}</tbody></table></div>
<h2>La regla que hay debajo</h2>
<p>Una expresión que describe <em>dónde está usted respecto a la playa</em> es cercanía. Una que describe <em>dónde termina la parcela</em> es un límite. Solo la segunda se puede comprobar, y solo la segunda sobrevive a un plano topográfico. Cuando un anuncio usa las dos, que es lo habitual, la de cercanía es la honesta y la del límite es el marketing.</p>
<p>Y una cosa más: en varios de estos idiomas la expresión fuerte se aplica a la <strong>promoción</strong> y no a la vivienda que se vende. Un bloque búlgaro puede ser <em>parva liniya</em> mientras el piso que usted compra da al aparcamiento. Eso no es mentir, y es la razón por la que leemos la descripción entera y no una frase.</p>
<p><a class="btn" href="/es/que-es-primera-linea/">El criterio que alimentan</a> <a class="btn ghost" href="/es/descartes/">Lo que descartamos</a> <a class="btn ghost" href="/es/como-comprobar-primera-linea/">Compruébelo usted en diez minutos</a></p>`,
    });
  }

  /* ── la comprobación de diez minutos ── */
  page("/es/como-comprobar-primera-linea/", {
    title: `Cómo comprobar en diez minutos si algo es primera línea de verdad`,
    desc: `Seis comprobaciones que cualquiera puede hacer desde un portátil antes de llamar a una agencia: la redacción, el satélite, las sombras, el plano, la ley de costas y las fotos.`,
    crumbs: [H, ["/es/como-comprobar-primera-linea/", "Compruébelo usted"]],
    alt: [{ lang: "en", href: "/how-to-check-a-beachfront-claim/" }, { lang: "es", href: "/es/como-comprobar-primera-linea/" }],
    body: `<h1>Cómo comprobarlo usted en diez minutos</h1>
<p class="lead">No nos necesita. Todo lo que le hacemos a una ficha se puede hacer desde un portátil en unos diez minutos, y si va a gastarse seis cifras merece la pena hacerlo usted. Este es el método entero, por orden de cuánto tiempo le ahorra.</p>

<h2 id="uno">1. Lea la descripción, no la etiqueta</h2>
<p>Busque la frase que sitúa el inmueble. Ignore los filtros, la categoría y el distintivo. Si la única afirmación de primera línea está en el título y la descripción dice algo más suave, la descripción es la que defenderá la agencia por teléfono. <a href="/es/glosario/">Las expresiones que valen, en catorce idiomas, están aquí.</a></p>
<p class="note">Tiempo: 1 minuto. Caza: la mayor parte.</p>

<h2 id="dos">2. Busque un número</h2>
<p>Una distancia declarada gana a cualquier adjetivo de la página. "a 50 m del mar", "0,05 km a la playa", "Mar: 5 m" en una tabla de características. Si el número está, esa es la respuesta, y la palabra primera línea que hay encima es decoración. Descartamos por esto solo varias veces por semana.</p>
<p class="note">Tiempo: 30 segundos. Caza: los falsos con aplomo.</p>

<h2 id="tres">3. Ponga el pueblo en vista satélite</h2>
<p>Abra un mapa, cambie a satélite y mire ese tramo de costa. Busca una sola cosa: una línea continua paralela al agua. Una carretera costera, un paseo marítimo, una vía de tren, un espigón, una reserva de dunas. En casi toda costa urbanizada hay una, y la única pregunta es si el inmueble está del lado de tierra.</p>
<p class="note">Tiempo: 2 minutos. Caza: los bloques del Mediterráneo y del Mar Negro, y casi todo Japón.</p>

<h2 id="cuatro">4. Lea las sombras de las fotos</h2>
<p>Las fotos de agencia se hacen para favorecer, y lo que más favorecen es la distancia al agua. Un plano general desde una terraza con el mar arriba del encuadre suele significar que hay algo en medio. La foto tomada desde el agua mirando hacia la casa es la que zanja el asunto, y un vendedor de primera línea honesto casi siempre la tiene.</p>
<p class="note">Tiempo: 2 minutos. Caza: los que pasan los pasos 1 a 3.</p>

<h2 id="cinco">5. Pida el plano, no el folleto</h2>
<p>El plano enseña dónde termina la parcela. Casi todos los países reservan una franja por encima de la línea de pleamar como dominio público, así que un inmueble puede estar genuinamente sobre la playa y aun así no poseer la arena de delante. Eso normalmente está bien. Lo que no está bien es enterarse después de la señal.</p>
<p class="note">Tiempo: un correo. Caza: las sorpresas caras.</p>

<h2 id="seis">6. Mire la norma de costas de ese país</h2>
<p>La Ley de Costas española, el demanio marittimo italiano, el aigialos griego, el terreno de marinha brasileño, la zona federal mexicana. Todo país costero tiene una y no se parecen entre sí. Decide qué posee, qué puede reconstruir y a veces si lo construido está ahí legalmente. <a href="/es/propiedad-extranjera/">La situación país por país está aquí.</a></p>
<p class="note">Tiempo: 3 minutos. Caza: lo que le costará dinero más adelante en vez de ahora.</p>

<h2>Qué añadimos nosotros</h2>
<p>Solo esto: lo hacemos con cada ficha antes de publicarla, citamos la frase en la que nos apoyamos y publicamos las que no pasaron. <a href="/es/descartes/">Esto último no lo hace nadie más.</a></p>
<p><a class="btn" href="/es/">Buscar en el índice</a> <a class="btn ghost" href="/es/preguntas-al-agente/">Qué preguntar al agente</a></p>`,
  });

  /* ── las preguntas ── */
  {
    const sets = [
      ["En cualquier país y para cualquier inmueble", [
        "¿Qué frase de su propio anuncio sitúa este inmueble en el agua, y me la repite por escrito?",
        "¿Me envía el plano topográfico o la nota simple con el límite de la parcela?",
        "¿Hay carretera, camino, paseo, vía de tren o reserva entre la parcela y la arena? Si la hay, ¿de quién es?",
        "¿Tiene una foto tomada desde el agua mirando hacia el inmueble?",
        "¿Cuál es el coste total hasta escriturar, con todos los impuestos y gastos, en un número?",
        "¿Ha cambiado el precio en los últimos doce meses? ¿Cuál era antes?",
        "¿Por qué vende el propietario?",
      ]],
      ["Donde un extranjero toma el mismo título que un nacional", [
        "¿Cuál es el impuesto anual y la cuota de comunidad, si la hay?",
        "¿Está lo construido en el plano, y coincide con lo inscrito?",
        "¿Tiene cargas el inmueble? En varios países siguen al bien y no al vendedor.",
        "¿Quién es el notario, y puedo nombrar a mi propio abogado sin relación con usted?",
      ]],
      ["Donde hace falta un permiso, un mínimo o una autorización", [
        "¿Qué autorización exacta necesito, quién la emite y cuánto se está tardando ahora?",
        "¿La han obtenido sus tres últimos compradores extranjeros en este municipio? ¿Cuánto tardó cada uno?",
        "¿Supera este inmueble el precio o el tamaño mínimo que se exige a un extranjero aquí?",
        "¿Qué pasa con mi señal si deniegan la autorización? Póngalo en el contrato.",
      ]],
      ["Donde el suelo no puede ser de un extranjero", [
        "¿Qué voy a tener exactamente: un arrendamiento, una sociedad, participaciones o un usufructo? Enséñeme el documento.",
        "¿Cuántos años quedan, qué pasa en la renovación y quién decide?",
        "Si es una sociedad, ¿quién más tiene participaciones y qué puede hacer sin mi acuerdo?",
        "¿Qué dice de esta estructura un abogado local sin relación con usted?",
        "¿Qué mercado de reventa tiene esta estructura? ¿Quién compró la última y por cuánto?",
      ]],
    ];
    page("/es/preguntas-al-agente/", {
      title: `Qué preguntar al agente antes de pagar nada`,
      desc: `Veinte preguntas agrupadas según lo que un extranjero puede tener de verdad en ese país, desde el plano hasta qué pasa con su señal si deniegan una autorización.`,
      crumbs: [H, ["/es/preguntas-al-agente/", "Qué preguntar"]],
      alt: [{ lang: "en", href: "/questions-to-ask-an-agent/" }, { lang: "es", href: "/es/preguntas-al-agente/" }],
      body: `<h1>Qué preguntar antes de que se mueva un euro</h1>
<p class="lead">Ninguna de estas es ingeniosa. Son las preguntas cuya respuesta no encontramos en los anuncios que leímos, que es justo por lo que merece la pena hacerlas. Lleve siempre el primer grupo, y después el que corresponda a lo que puede tener legalmente en ese país, que cada ficha de aquí indica.</p>
${sets.map(([h, qs], i) => `<h2 id="q${i + 1}">${esc(h)}</h2><div class="card">${qs.map(q => `<div class="ok-row"><b>→</b><span>${esc(q)}</span></div>`).join("")}</div>`).join("")}
<h2>La que más importa</h2>
<p>"¿Me lo repite por escrito?" Una agencia que pone la afirmación de primera línea en un correo le está diciendo algo real. Una que no, ya le ha contestado.</p>
<p><a class="btn" href="/es/propiedad-extranjera/">Qué grupo le toca, país por país</a> <a class="btn ghost" href="/es/como-comprobar-primera-linea/">Compruebe primero la afirmación</a></p>`,
    });
  }

  /* ── roca o arena ── */
  {
    const shoreOf = p => {
      const t = `${p.evid || ""} ${p.note || ""} ${p.name || ""}`.toLowerCase();
      if (/cliff|rock shore|rocky shore|on the rocks|\brock\b|\bcove\b|roca|acantilado/.test(t) && !/sand|arena|playa/.test(t)) return "roca";
      if (/sand|beach|playa|praia|spiaggia|areia|arena|plage/.test(t)) return "arena";
      return "sin decir";
    };
    const g = { arena: [], roca: [], "sin decir": [] };
    inv.forEach(p => g[shoreOf(p)].push(p));
    page("/es/roca-o-arena/", {
      title: `Primera línea no siempre quiere decir arena`,
      desc: `De ${inv.length} fichas, ${g.arena.length} hablan de arena, ${g.roca.length} son costa rocosa donde el límite es el agua y ${g["sin decir"].length} no lo dicen nunca.`,
      crumbs: [H, ["/es/roca-o-arena/", "Roca o arena"]],
      alt: [{ lang: "en", href: "/rock-shore-or-sand/" }, { lang: "es", href: "/es/roca-o-arena/" }],
      body: `<h1>Primera línea no siempre quiere decir arena</h1>
<p class="lead">Nuestro criterio acepta la costa rocosa: si el agua es el límite de la parcela, el inmueble está sobre la orilla haya o no playa en ella. Es la regla correcta, y también la que con más facilidad decepciona a quien no leyó con cuidado. Así que aquí está el reparto, sacado de las palabras de los propios vendedores.</p>
<div class="stat">
<div><div class="k">Hablan de arena o playa</div><div class="v">${g.arena.length}</div><div class="s">de ${inv.length} fichas</div></div>
<div><div class="k">Costa rocosa o cala</div><div class="v">${g.roca.length}</div><div class="s">el agua es el límite, no hay playa</div></div>
<div><div class="k">No lo dicen</div><div class="v">${g["sin decir"].length}</div><div class="s">pregunte antes de viajar</div></div>
</div>
${g.roca.length ? `<h2 id="roca">Las de roca</h2>
<p>Todas cumplen el criterio, y ninguna tiene arena a la que salir andando desde el jardín. Si es lo que busca, empiece por aquí. Si no lo es, esta es la lista que conviene saltarse.</p>
${gridEs(g.roca.slice(0, 12))}` : ""}
<h2 id="porque">Por qué las aceptamos</h2>
<p>Porque la alternativa es peor. Un criterio que exigiera arena tiraría fuera la costa de Liguria, casi toda Croacia, el Plemmirio siciliano y media Grecia insular, que están genuinamente sobre el agua, y a cambio dejaría dentro un bloque a cincuenta metros de una playa porque en su folleto aparece la palabra arena. El límite es la prueba honesta. Si ese límite es arena o roca es otra pregunta, y es del comprador.</p>
<h2 id="pregunta">Qué preguntar</h2>
<p>"¿Puedo salir del inmueble a una playa sin cruzar terreno que no es mío?" Es un sí o un no, no se puede contestar con un adjetivo, y ningún vendedor la ha entendido mal nunca.</p>
<p class="note">Clasificamos por las palabras del vendedor, no por una visita. Cuando no lo dicen, lo contamos como no dicho en vez de suponerlo.</p>`,
    });
  }

  /* ── precio por metro de playa ── */
  {
    const wf = inv.filter(p => p.frontage).sort((a, b) => (a.usd / a.frontage) - (b.usd / b.frontage));
    page("/es/precio-por-metro-de-playa/", {
      title: `Cuánto cuesta un metro de playa privada`,
      desc: `La cifra que de verdad pone precio a una parcela en primera línea, publicada para cada ficha de este índice cuyo vendedor declara el frente de playa.`,
      crumbs: [H, ["/es/precio-por-metro-de-playa/", "Precio por metro de playa"]],
      alt: [{ lang: "en", href: "/price-per-metre-of-beach/" }, { lang: "es", href: "/es/precio-por-metro-de-playa/" }],
      body: `<h1>Cuánto cuesta un metro de playa</h1>
<p class="lead">El precio por metro cuadrado construido es la cifra que publican todos los portales. En una parcela de primera línea no significa casi nada: usted no compra el edificio, compra el frente, y el edificio es lo que hay encima. ${wf.length ? `Aquí está la otra cifra, para ${wf.length === 1 ? "la única ficha" : `las ${wf.length} fichas`} de este índice cuyo vendedor declara un frente.` : "Ninguna ficha declara hoy un frente de playa, así que esta página está vacía hasta que alguna lo haga."}</p>
${wf.length ? `<div class="tbl"><table class="resp"><thead><tr><th>Inmueble</th><th>Frente</th><th>Precio</th><th>Por metro</th></tr></thead><tbody>
${wf.map(p => `<tr><td data-l="Inmueble"><a href="${esListingPath(p)}">${esc(p.name_es || p.name)}</a><div class="note">${p.flag} ${esc(p.loc)}</div></td><td data-l="Frente">${p.frontage} m</td><td data-l="Precio">${usd(p.usd)}</td><td data-l="Por metro"><strong>${usd(Math.round(p.usd / p.frontage))}</strong></td></tr>`).join("")}
</tbody></table></div>` : ""}
<h2>Por qué tan pocas</h2>
<p>Porque casi ningún vendedor lo declara. En todo el índice, ${wf.length} de ${inv.length} fichas dan una cifra de frente, y el resto describen la playa sin medirla. Esa ausencia ya es información: quien ha medido el frente suele tener un plano, y quien no lo ha medido suele tener una vista.</p>
<h2>Cómo usarlo</h2>
<p>Pida el frente en metros, por escrito, antes de mirar nada más. Y divida. Convierte una discusión sobre si algo es "de verdad" primera línea en un número comparable, y es la pregunta que mejor separa a un vendedor que conoce su límite de uno que no.</p>
<p class="note">Las cifras de frente son del vendedor, no medidas por nosotros. Cuando da un rango, tomamos el extremo bajo.</p>
<p><a class="btn ghost" href="/es/datos/">Todo esto en datos</a> <a class="btn ghost" href="/es/preguntas-al-agente/">El resto de las preguntas</a></p>`,
    });
  }

  /* ── novedades ── */
  {
    const recent = inv.slice().sort((a, b) => String(b.added).localeCompare(String(a.added))).slice(0, 24);
    const byDate = {};
    recent.forEach(p => (byDate[p.added] = byDate[p.added] || []).push(p));
    page("/es/novedades/", {
      title: `Fichas añadidas recientemente`,
      desc: `Los inmuebles en primera línea más recientes del índice, del más nuevo al más antiguo, con la fecha en que se comprobó cada uno.`,
      crumbs: [H, ["/es/novedades/", "Novedades"]],
      alt: [{ lang: "en", href: "/recently-added/" }, { lang: "es", href: "/es/novedades/" }],
      body: `<h1>Lo último que ha entrado</h1>
<p class="lead">De lo más nuevo a lo más antiguo. Cada ficha se leyó, se citó, se fotografió y se comprobó el enlace en la fecha indicada, y nada llega aquí sin pasar <a href="/es/que-es-primera-linea/">el criterio</a>.</p>
${Object.keys(byDate).sort().reverse().map(d => `<h2>${esc(d)}</h2>${gridEs(byDate[d])}`).join("")}
<p><a class="btn ghost" href="/feed.xml">Suscribirse al feed</a></p>`,
    });
  }

  /* ── los descartes, que hasta hoy solo estaban en inglés ── */
  page("/es/descartes/", {
    title: `${REJECTED.length} inmuebles que decían ser primera línea y no lo eran`,
    desc: `Descartes publicados: ${REJECTED.length} inmuebles anunciados como primera línea que no pasaron nuestra prueba, con las palabras del propio vendedor y el motivo.`,
    crumbs: [H, ["/es/descartes/", "Lo que descartamos"]],
    alt: [{ lang: "en", href: "/rejected/" }, { lang: "es", href: "/es/descartes/" }],
    body: `<h1>${REJECTED.length} inmuebles que se llamaban primera línea</h1>
<p class="lead">Ningún índice publica sus descartes. Nosotros sí, porque los descartes son el argumento. Cada uno de estos se anunciaba como primera línea o frente al mar, y cada uno falló con las palabras de su propio vendedor. Lo que va entre comillas es del vendedor, en el idioma en que lo leímos; el motivo es nuestro y va en español.</p>
<p>Descartar es la mayor parte del trabajo. El 22 de noviembre de 2026 leímos 9.700 anuncios en los tres portales que lo permiten, abrimos 2.900, encontramos 213 que decían dónde está el edificio en vez de qué se ve desde él, y publicamos 63. Menos de uno de cada cien. <a href="/es/metodo/">El embudo completo, paso a paso, está en el método.</a></p>
<div class="tbl"><table class="resp"><thead><tr><th>Inmueble</th><th>Precio</th><th>Por qué no está aquí</th></tr></thead><tbody>
${REJECTED.map(r => `<tr><td data-l="Inmueble">${esc(r.p_es || r.p)}</td><td data-l="Precio">${esc(r.price)}</td><td data-l="Motivo">${esc(r.why_es || r.why)}</td></tr>`).join("")}
</tbody></table></div>
<p class="note" style="margin-top:18px">Nombramos el inmueble y el motivo, nunca al agente concreto. Varios de estos son buenos inmuebles a precios razonables. Sencillamente no están sobre la playa, y este índice solo hace una cosa.</p>
<p><a href="/es/que-es-primera-linea/">El criterio que no pasaron</a> · <a href="/es/glosario/">Las palabras que los delatan</a></p>`,
  });

  /* ── datos abiertos ── */
  page("/es/datos/", {
    title: `Todas las fichas, costes y descartes como datos abiertos`,
    desc: `JSON, CSV y RSS de todo el índice: fichas, costes de compra por país, reglas de propiedad extranjera y los descartes publicados.`,
    crumbs: [H, ["/es/datos/", "Datos abiertos"]],
    alt: [{ lang: "en", href: "/data/" }, { lang: "es", href: "/es/datos/" }],
    body: `<h1>Llévese los datos</h1>
<p class="lead">Todos, gratis, citando la fuente y con enlace. Si está construyendo algo y esto le sirve, úselo. Si necesita un corte que no publicamos, pídalo.</p>
<div class="tbl"><table class="resp"><thead><tr><th>Fichero</th><th>Qué contiene</th><th>Filas</th></tr></thead><tbody>
<tr><td data-l="Fichero"><a href="/listings.json">listings.json</a></td><td data-l="Contenido">Cada ficha con su cita de prueba, precio, tenencia, categoría de propiedad y coordenadas</td><td data-l="Filas">${inv.length}</td></tr>
<tr><td data-l="Fichero"><a href="/listings.csv">listings.csv</a></td><td data-l="Contenido">Lo mismo, aplanado para una hoja de cálculo</td><td data-l="Filas">${inv.length}</td></tr>
<tr><td data-l="Fichero"><a href="/buying-costs.csv">buying-costs.csv</a></td><td data-l="Contenido">Gastos de adquisición de un comprador extranjero, por país, con los componentes</td><td data-l="Filas">${Object.keys(COSTS).length}</td></tr>
<tr><td data-l="Fichero"><a href="/foreign-ownership.csv">foreign-ownership.csv</a></td><td data-l="Contenido">Qué puede tener un extranjero, por país, en tres categorías</td><td data-l="Filas">${OWN_RULES.length}</td></tr>
<tr><td data-l="Fichero"><a href="/rejected.csv">rejected.csv</a></td><td data-l="Contenido">Inmuebles anunciados como primera línea que no pasaron, con el motivo</td><td data-l="Filas">${REJECTED.length}</td></tr>
<tr><td data-l="Fichero"><a href="/map.json">map.json</a></td><td data-l="Contenido">Coordenadas y precio para la capa del mapa</td><td data-l="Filas">${inv.length}</td></tr>
</tbody></table></div>
<h2>Lo único que hay que saber de los precios</h2>
<p>Son precios de venta pedidos, convertidos a dólares a tipos medios con fecha, no precios de transacción. Nadie publica precios de transacción en este mercado, y quien le diga que los tiene está estimando. La cifra del vendedor en su moneda está en cada fila, así que puede rehacer cualquier conversión.</p>
<h2>Licencia</h2>
<p>El uso exige citar a ${BRAND} con enlace. Los precios y las descripciones son de los vendedores y van citados. La investigación, la estructura, la clasificación y los descartes son nuestros.</p>`,
  });

  /* ── informes e índice por país en español (ronda continua, 23 Nov 19:00) ──
     Las cinco páginas inglesas que más se enlazan desde fuera (la más barata en
     cada país, los tres tramos de precio y la cobertura) no tenían gemela
     española, y son exactamente las búsquedas con las que llega un comprador
     hispanohablante: "primera línea de playa por menos de 100.000". Todo sale
     del inventario en cada publicación, como las inglesas. */
  const ownKind = c => { const r = OWN_RULES.find(x => x[1] === c); return r ? r[2] : "conditional"; };
  const byCountryEs = l => { const m = {}; l.forEach(p => (m[p.country] = m[p.country] || []).push(p)); return m; };
  const allInEs = (p, co) => co ? Math.round(p.usd * (1 + (co.lo + co.hi) / 200)) : null;
  const pctEsN = n => String(n).replace(".", ",");
  {
    const url = "/es/la-mas-barata-por-pais/";
    const rows = countries.map(c => {
      const l = inv.filter(p => p.country === c).sort((a, b) => a.usd - b.usd);
      return { c, p: l[0], n: l.length, co: COSTS[c] };
    }).filter(r => r.p).sort((a, b) => a.p.usd - b.p.usd);
    page(url, {
      title: `La primera línea de playa más barata en cada uno de ${countries.length} países`,
      desc: `El precio de entrada de un inmueble que su propio vendedor sitúa en primera línea, en los ${countries.length} países del índice, con los gastos de compra y lo que puede tener un extranjero.`,
      crumbs: [H, [url, "La más barata por país"]],
      alt: [{ lang: "en", href: "/cheapest-beachfront-by-country/" }, { lang: "es", href: url }],
      body: `<h1>La primera línea más barata en cada país</h1>
<p class="lead">Una fila por país: lo mínimo que se paga por un inmueble cuyo vendedor dice, con sus palabras, que está en primera línea, y lo que ese país añade encima en gastos de compra. ${usd(rows[0].p.usd)} es el suelo del índice, y está en ${esc(esCountry(rows[0].c))}.</p>
<div class="tbl"><table class="resp sortable"><thead><tr><th>País</th><th>La más barata comprobada</th><th>Qué es</th><th>Gastos de compra</th><th>Propiedad extranjera</th></tr></thead><tbody>
${rows.map(({ c, p, co }) => {
        const all = allInEs(p, co);
        return `<tr><td data-l="País"><a href="${esCountryPath(c)}">${p.flag} ${esc(esCountry(c))}</a></td><td data-l="La más barata"><strong>${usd(p.usd)}</strong>${all ? `<div class="note">≈ ${usd(all)} con gastos</div>` : ""}</td><td data-l="Qué es"><a href="${esListingPath(p)}">${esc(p.name_es || esType(p.type))}</a><div class="note">${esc(p.loc)}</div></td><td data-l="Gastos">${co ? `${pctEsN(co.lo)}–${pctEsN(co.hi)}%` : "—"}</td><td data-l="Propiedad">${ownChip(ownKind(c))}</td></tr>`;
      }).join("")}
</tbody></table></div>
<h2>Mire la cifra pequeña, no la grande</h2>
<p>La cifra "con gastos" debajo de cada precio es la que sale de su cuenta, y reordena la tabla. Un país que parece barato por el precio pedido y suma un 15% en impuestos sale más caro que otro que parece más caro y suma un 2%. En una compra en primera línea, además, esa segunda cifra es la que nadie le dice hasta el final. Es el punto medio del intervalo de gastos de cada país: <a href="/es/costes/">el desglose está aquí</a>.</p>
<p class="note">"La más barata" quiere decir la más barata que hemos comprobado, no la más barata del país. <a href="/es/cobertura/">Dónde este índice es flojo también se publica.</a></p>`,
    });
  }

  const bandEs = (url, enUrl, label, test, title, lead, body) => {
    const l = inv.filter(test).sort((a, b) => a.usd - b.usd);
    if (!l.length) return;
    const byC = byCountryEs(l);
    const order = Object.keys(byC).sort((a, b) => byC[b].length - byC[a].length);
    page(url, {
      title,
      desc: `${l.length} inmuebles en primera línea ${lead}, en ${order.length} ${order.length === 1 ? "país" : "países"}, con lo que puede tener un extranjero y lo que suman los gastos de compra.`,
      crumbs: [H, [url, label]],
      alt: [{ lang: "en", href: enUrl }, { lang: "es", href: url }],
      body: `<h1>${esc(label)}</h1>
<p class="lead">${l.length} de nuestras ${inv.length} fichas están en primera línea y ${esc(lead)}, repartidas en ${order.length} ${order.length === 1 ? "país" : "países"}. Sale del índice, no de una selección a mano, así que cambia cuando cambia el inventario.</p>
<div class="stat">
<div><div class="k">Fichas</div><div class="v">${l.length}</div></div>
<div><div class="k">La más barata</div><div class="v">${usd(l[0].usd)}</div></div>
<div><div class="k">Mediana</div><div class="v">${usd(median(l.map(p => p.usd)))}</div></div>
<div><div class="k">Países</div><div class="v">${order.length}</div></div>
</div>
<h2>Por país</h2>
<div class="tbl"><table class="resp sortable"><thead><tr><th>País</th><th>En este informe</th><th>La más barata</th><th>Mediana</th><th>Gastos de compra</th><th>Propiedad extranjera</th></tr></thead><tbody>
${order.map(c => {
        const li = byC[c], co = COSTS[c];
        return `<tr><td data-l="País"><a href="${esCountryPath(c)}">${li[0].flag} ${esc(esCountry(c))}</a></td><td data-l="Fichas">${li.length}</td><td data-l="La más barata">${usd(li[0].usd)}</td><td data-l="Mediana">${usd(median(li.map(p => p.usd)))}</td><td data-l="Gastos">${co ? `${pctEsN(co.lo)}–${pctEsN(co.hi)}%` : "—"}</td><td data-l="Propiedad">${ownChip(ownKind(c))}</td></tr>`;
      }).join("")}
</tbody></table></div>
${body}
<h2>Las ${Math.min(12, l.length)} que miraríamos primero</h2>
${gridEs(l.slice(0, 12))}
<p class="note" style="margin-top:18px">Se puede citar con un enlace. Son precios pedidos por el vendedor convertidos a dólares a tipos medios con fecha, no precios de venta: nadie los publica en este mercado.</p>`,
    });
  };

  bandEs("/es/informes/primera-linea-por-menos-de-100000-dolares/", "/reports/beachfront-under-100k/",
    "Primera línea de playa por menos de 100.000 $",
    p => p.usd < 100000,
    `Dónde se compra en primera línea de playa por menos de 100.000 $`,
    "cuestan menos de 100.000 $",
    `<h2>Qué se compra de verdad a este precio</h2>
<p>Casi siempre una de tres cosas. Un estudio o un piso de un dormitorio en un bloque turístico del mar Negro o del mar Rojo, y por eso Bulgaria y Egipto dominan la cuenta: ese producto existe en cantidad, está de verdad sobre la arena y es barato porque la economía turística que lo rodea es de temporada. Un terreno, barato por metro cuadrado y caro en todo lo demás. O un inmueble en un país donde un extranjero no puede tener el suelo, donde parte del precio bajo es el descuento por la estructura con la que hay que comprarlo.</p>
<h2>Lo primero que hay que comprobar</h2>
<p>A este precio el fallo más común no es un engaño, son los gastos de comunidad. Un bloque turístico con piscina, recepción y chiringuito cuesta dinero mantenerlo esté usted o no, y en un piso de 70.000 $ una cuota anual de 1.200 $ es una parte importante de la rentabilidad. Pida las cuentas de los dos últimos años, no la cifra del folleto.</p>
<p class="note">El suelo de este índice es ${usd(cheapest)}. No publicamos nada más barato porque todo lo más barato que decía estar en la playa resultó no estarlo.</p>
<p><a class="btn ghost" href="/es/precio/under-100k/">Todas las fichas de menos de 100.000 $</a> <a class="btn ghost" href="/es/que-se-compra-con-100000-dolares/">Qué se compra con 100.000 $</a></p>`);

  bandEs("/es/informes/primera-linea-por-menos-de-250000-dolares/", "/reports/beachfront-under-250k/",
    "Primera línea de playa por menos de 250.000 $",
    p => p.usd <= 250000,
    `Dónde se compra en primera línea de playa por menos de 250.000 $`,
    "cuestan 250.000 $ o menos",
    `<h2>Lo que casi nunca aparece por debajo de 250.000 $</h2>
<p>Una casa independiente, terminada, en su propia parcela, sobre la arena y en un país donde se puede tener la plena propiedad a su nombre. Cuando vea una anunciada así, es el momento de leer la descripción palabra por palabra y de mirar la foto de satélite.</p>
<p><a class="btn ghost" href="/es/precio/100k-250k/">De 100.000 a 250.000 $</a> <a class="btn ghost" href="/es/costes/">Lo que suman los gastos</a></p>`);

  bandEs("/es/informes/primera-linea-por-mas-de-un-millon/", "/reports/beachfront-over-1m/",
    "Primera línea de playa por más de un millón de dólares",
    p => p.usd >= 1000000,
    `Primera línea de playa por más de un millón de dólares, y qué compra la prima`,
    "cuestan un millón de dólares o más",
    `<h2>Qué cambia por encima del millón</h2>
<p>Dos cosas. La primera es que los vendedores empiezan a dar los metros de frente de playa en vez de describir la playa, lo que suele querer decir que hay un levantamiento hecho y se puede pedir. La segunda es que la diferencia entre estar sobre la arena y estar cerca deja de ser cuestión de gusto y se convierte en la mayor parte del precio: en una parcela así se compra el frente de playa, y la casa es lo que está construido encima.</p>
<h2>Qué no cambia</h2>
<p>La propiedad. La posición de un extranjero en Tailandia o en Indonesia es la misma con diez millones que con setenta mil, y las estructuras que hacen viable un piso barato se ven muy distintas cuando sostienen un activo de ocho cifras. <a href="/es/propiedad-extranjera/">La situación país por país está aquí</a>, y a este nivel compensa pagar a un abogado sin relación con el vendedor para leerla con usted.</p>
<p>Tampoco cambia nuestra prueba: la ficha más cara del índice lleva la misma advertencia que la más barata cuando su propia foto no enseña lo que dice su titular.</p>`);

  /* ── cobertura ── */
  {
    const url = "/es/cobertura/";
    const rows = countries.map(c => [c, inv.filter(p => p.country === c).length]).sort((a, b) => b[1] - a[1]);
    const thin = rows.filter(([, n]) => n <= 3).map(([c]) => c);
    const byRegion = regions.map(r => [r, ctx.byRegion(r)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
    const n = c => inv.filter(p => p.country === c).length;
    page(url, {
      title: `Dónde este índice es flojo, y dónde no`,
      desc: `Un mapa honesto de nuestra propia cobertura: ${inv.length} fichas en ${countries.length} países, los países con tres o menos y los portales que no se dejan leer.`,
      crumbs: [H, [url, "Cobertura"]],
      alt: [{ lang: "en", href: "/coverage/" }, { lang: "es", href: url }],
      body: `<h1>Dónde este índice es flojo</h1>
<p class="lead">${inv.length} fichas en ${countries.length} países. Eso no es cubrir la primera línea del mundo, y un índice que no dice dónde es débil no merece confianza en lo que dice que es fuerte.</p>
<h2>Por región</h2>
<div class="tbl"><table class="resp"><thead><tr><th>Región</th><th>Fichas</th><th>Países</th><th>Desde</th></tr></thead><tbody>
${byRegion.map(([r, l]) => `<tr><td data-l="Región"><a href="${esRegionPath(r)}">${esc(esRegion(r))}</a></td><td data-l="Fichas">${l.length}</td><td data-l="Países">${new Set(l.map(p => p.country)).size}</td><td data-l="Desde">${usd(Math.min(...l.map(p => p.usd)))}</td></tr>`).join("")}
</tbody></table></div>
<h2>Los huecos, sin maquillar</h2>
<p><strong>España tiene ${n("Spain")}, Italia ${n("Italy")} y Grecia ${n("Greece")}.</strong> Son tres de los mercados con más compradores extranjeros y miles de kilómetros de costa, así que esas cifras son un comienzo y no una cobertura. La razón está más abajo, en los portales, no en el mercado. Y hay una segunda: lo que más se anuncia en esas costas vende vistas o cercanía ("a 50 metros", "vistas al mar", "junto al paseo"), y eso no pasa nuestro criterio.</p>
<p><strong>Bulgaria tiene ${n("Bulgaria")} y Egipto ${n("Egypt")}.</strong> Están sobrerrepresentados, no porque sus costas sean mejores, sino porque su oferta es barata, está en portales legibles y es fácil de comprobar. Lea la forma de este índice como un mapa de dónde comprobar es fácil, no de dónde está la buena propiedad.</p>
<p><strong>Japón no tiene ninguna, a propósito.</strong> En casi toda la costa japonesa accesible hay una carretera costera pública o un dique entre la parcela y el agua. <a href="/es/que-es-primera-linea/">Con nuestro criterio eso es un descarte</a>, así que Japón sigue vacío hasta que algo cumpla de verdad.</p>
<p><strong>Aún sin llegar:</strong> la mayoría de las islas del Caribe, el Pacífico más allá de Fiyi, África occidental más allá de Cabo Verde y Gambia, el Adriático más allá de Croacia y Montenegro, Escandinavia más allá de Noruega y Dinamarca, y toda Asia al norte de Vietnam.</p>
<h2>Los portales que se dejan leer y los que no</h2>
<p>Donde este índice es flojo no suele ser porque la costa lo sea, sino porque el portal que tiene los anuncios de ese país no deja leerlos a un programa. Lo honesto es decir cuáles.</p>
<h3>Los que lo permiten por escrito</h3>
<p>Las 63 fichas que entraron el 22 de noviembre de 2026 salieron de <strong>storia.ro</strong> (Rumanía), <strong>imovirtual.com</strong> (Portugal) y <strong>olx.bg</strong> (Bulgaria). Los tres publican <code>Allow: /</code> y <code>Content-Signal: search=yes, ai-input=yes</code>, que es un portal diciendo por escrito que un índice puede leerlo. Por eso son los tres países que más crecieron.</p>
<h3>Los que responden 403 a un lector automático</h3>
<p>Probamos 42. Responden 403 a una petición directa, entre otros, idealista, immobiliare.it, spitogatos, fotocasa, otodom, njuskalo, imobiliare.ro, hepsiemlak, casa.it, bazaraki, vivareal, encuentra24 y lamudi. Desde el 23 de noviembre leemos idealista e immobiliare.it a través de un servicio de lectura que sí reciben, y por eso España e Italia han vuelto a crecer (Vera Playa en Almería, Calabria). Un 403 es una puerta a la que se puede volver a llamar con otra herramienta.</p>
<h3>Los que no leemos porque pidieron que no se les lea</h3>
<p><strong>merrjep.al</strong> prohíbe en su robots.txt "la agregación de precios o de anuncios", que es exactamente lo que es este índice. <strong>Rightmove</strong> también, <strong>subito.it</strong> prohíbe con palabras cualquier acceso automático y xe.gr cierra <code>/property/search</code>. No son puertas que no supimos abrir: son instrucciones. Nos cuesta Albania y deja fuera el mayor portal británico, y preferimos pagar eso a fingir que no leímos el archivo.</p>
<h2>Países con tres fichas o menos</h2>
<p>${thin.map(c => `<a href="${esCountryPath(c)}">${esc(esCountry(c))}</a>`).join(" · ")}</p>
<h2>Si usted puede tapar un hueco</h2>
<p>Preferimos un inmueble comprobado en primera línea en un país que no cubrimos a diez más en Bulgaria. Si vende en una costa que aquí está floja, <a href="/submit/">envíelo</a>: es gratis, y el criterio está publicado para que lo compruebe antes de molestarse.</p>
<p class="note">Se actualiza solo en cada publicación, así que esta página no puede desfasarse del inventario.</p>`,
    });
  }

  /* ── mapa del sitio ── */
  {
    const sec = [
      ["Para empezar", [["/es/", "Buscar"], ["/es/mapa/", "El mapa"], ["/es/paises/", "Todos los países"], ["/es/novedades/", "Novedades"]]],
      ["Antes de comprar", [["/es/que-es-primera-linea/", "Qué cuenta como primera línea"], ["/es/como-comprobar-primera-linea/", "Compruébelo en diez minutos"], ["/es/glosario/", "El vocabulario, 14 idiomas"], ["/es/preguntas-al-agente/", "Qué preguntar al agente"], ["/es/costes/", "Costes de compra"], ["/es/propiedad-extranjera/", "Quién puede comprar"], ["/es/roca-o-arena/", "Roca o arena"], ["/es/precio-por-metro-de-playa/", "Precio por metro de playa"]]],
      ["Informes", [["/es/la-mas-barata-por-pais/", "La más barata en cada país"], ["/es/informes/primera-linea-por-menos-de-100000-dolares/", "Primera línea por menos de 100.000 $"], ["/es/informes/primera-linea-por-menos-de-250000-dolares/", "Primera línea por menos de 250.000 $"], ["/es/informes/primera-linea-por-mas-de-un-millon/", "Primera línea por más de un millón"], ["/es/cobertura/", "Dónde este índice es flojo"]]],
      ["Transparencia", [["/es/descartes/", "Lo que descartamos"], ["/es/metodo/", "Cómo comprobamos"], ["/es/datos/", "Datos abiertos"], ["/es/preguntas/", "Preguntas"]]],
    ];
    page("/es/mapa-del-sitio/", {
      title: `Todas las páginas en español`,
      desc: `Un índice legible de toda la sección en español: las fichas, los países, las guías y los datos.`,
      crumbs: [H, ["/es/mapa-del-sitio/", "Todas las páginas"]],
      alt: [{ lang: "en", href: "/sitemap/" }, { lang: "es", href: "/es/mapa-del-sitio/" }],
      body: `<h1>Todas las páginas en español</h1>
<p class="lead">La versión para máquinas está en <a href="/sitemap.xml">/sitemap.xml</a>. Esta es la de las personas.</p>
${sec.map(([h, ls]) => `<h2>${esc(h)}</h2><ul class="plain">${ls.map(([u, t]) => `<li><a href="${u}">${esc(t)}</a></li>`).join("")}</ul>`).join("")}
<h2>Países</h2>
<p>${countries.map(c => `<a href="${esCountryPath(c)}">${esc(esCountry(c))}</a>`).join(" · ")}</p>
<p class="note" style="margin-top:20px">${inv.length} fichas, ${countries.length} países. Se genera en cada publicación, así que no puede desfasarse.</p>`,
    });
  }
}
export { NAV_ES, FOOTER_ES };
