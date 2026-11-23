#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Round 9, 23 November 2026: the Spanish side, the pages that carry the
argument, and accessibility.

Run once on a checkout, by .github/workflows/round9.yml, which then builds,
runs scripts/check.mjs and only commits if both pass. Every change is an exact
string replacement, so it can be read here and it refuses rather than guess if
a file has moved under it. Running it twice changes nothing. It deletes itself
and its workflow in the same commit.

What it changes:
  scripts/build.mjs    reads data/es.json and hangs our Spanish text on the
                       inventory and on the rejections
  scripts/es.mjs       uses it; translates the caveat under a listing sentence
                       by sentence; tenure and the advert's feature list
                       through a dictionary; Spanish names and Spanish reasons
                       on /es/descartes/, with the funnel; the position against
                       atmosphere section on /es/metodo/; the Leaflet
                       attribution fix that /map/ got and /es/mapa/ did not
  scripts/content.mjs  the same section on /methodology/, the funnel on
                       /rejected/, and on /coverage/ which portals can be read,
                       which refuse us and which asked not to be read
  scripts/pages.mjs    a table that scrolls sideways can be reached with a
                       keyboard (axe scrollable-region-focusable, /rejected/
                       at 320 px)
  scripts/check.mjs    counts the pages under /es/ still showing one of our
                       own fields in English, as a warning
  src/template.html    the two price boxes get a real name, not a placeholder
"""
import io, os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
def rd(p): return io.open(os.path.join(ROOT, p), encoding="utf-8").read()
def wr(p, s): io.open(os.path.join(ROOT, p), "w", encoding="utf-8", newline="").write(s)

EDITS = []  # (path, old, new)

# ─────────────────────────────── build.mjs ───────────────────────────────
EDITS.append(("scripts/build.mjs",
"""  for (const r of REJECTED) { if (r.why) r.why = nodash(r.why); if (r.price) r.price = nodash(r.price) }
}
""",
"""  for (const r of REJECTED) { if (r.why) r.why = nodash(r.why); if (r.price) r.price = nodash(r.price) }
}

/* ── data/es.json: the Spanish side of what is ours to write ──
   The seller's sentence is never translated away: it is the evidence, and it
   stays in the language we read it in. Everything the index writes itself (a
   listing's name, the caveat under it, the tenure line, what the advert
   mentions, the reason a property was turned down) belongs in Spanish on a
   Spanish page. Those translations live in one small file instead of inside
   the 380 KB data files, so a reader can audit all of them in one place and
   so a translation never has to wait for a 380 KB file to move. */
let ES_TEXT = {};
{
  ES_TEXT = readJSON("data/es.json") || {};
  const L = ES_TEXT.listings || {}, R = ES_TEXT.rejections || {};
  let done = 0, behind = 0;
  for (const p of INVENTORY) {
    const t = L[p.id];
    if (t) {
      if (!p.name_es && t.name) p.name_es = t.name;
      if (t.evid) p.evid_es = t.evid;
      if (t.note) p.note_es = t.note;
      done++;
    } else if (p.note) behind++;
  }
  let rdone = 0;
  for (const r of REJECTED) {
    const t = R[r.p];
    if (t) { if (t.p) r.p_es = t.p; if (t.why) r.why_es = t.why; rdone++ }
  }
  console.log(`spanish: ${done} listing(s) and ${rdone} of ${REJECTED.length} rejection(s) carry hand-written Spanish; the caveat on the other ${behind} is translated sentence by sentence at build time, and scripts/check.mjs counts the ones that could not be`);
}
"""))

EDITS.append(("scripts/build.mjs",
"""Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES, RISK, RETIRED });""",
"""Object.assign(ctx, { root, INVENTORY, COSTS, OWN_RULES, REJECTED, COORDS, LINK, PRICES, RISK, RETIRED, ES_TEXT });"""))

# ─────────────────────────────── es.mjs ───────────────────────────────
EDITS.append(("scripts/es.mjs",
"""  const { INVENTORY, COSTS, OWN_RULES, REJECTED = [], COORDS, LINK = { results: {} }, PRICES = {}, RISK = { profiles: {}, byCountry: {} }, write, inv, countries, regions, cheapest } = ctx;""",
"""  const { INVENTORY, COSTS, OWN_RULES, REJECTED = [], COORDS, LINK = { results: {} }, PRICES = {}, RISK = { profiles: {}, byCountry: {} }, ES_TEXT = {}, write, inv, countries, regions, cheapest } = ctx;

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
    if ((m = /^Built (\\d{4})$/.exec(s))) return `Construido en ${m[1]}`;
    if ((m = /^Floor: (.+)$/.exec(s))) return `Planta: ${m[1]}`;
    if ((m = /^Floors: (.+)$/.exec(s))) return `Plantas: ${m[1]}`;
    if ((m = /^On the ([a-z]+) floor$/.exec(s)) && FLOOR_ES[m[1]]) return `En la planta ${FLOOR_ES[m[1]]}`;
    if ((m = /^On the (\\d+)(?:st|nd|rd|th) floor$/.exec(s))) return `En la planta ${m[1]}`;
    if ((m = /^Heating: (.+)$/.exec(s))) return `Calefacción: ${F_ES[m[1].toLowerCase()] ? F_ES[m[1].toLowerCase()].toLowerCase() : m[1]}`;
    if ((m = /^Furnishing: (.+)$/.exec(s))) return `Mobiliario: ${F_ES[m[1].toLowerCase()] ? F_ES[m[1].toLowerCase()].toLowerCase() : m[1]}`;
    if ((m = /^HOA (.+)$/.exec(s))) return `Gastos de comunidad: ${m[1].replace(/ a month$/, " al mes").replace(/ a year$/, " al año")}`;
    if ((m = /^(\\d+) bedrooms?, (\\d+) bathrooms?$/.exec(s))) return `${m[1]} dormitorios, ${m[2]} baños`;
    if ((m = /^(\\d+) bedrooms?$/.exec(s))) return `${m[1]} dormitorios`;
    if ((m = /^(\\d+) bathrooms?$/.exec(s))) return `${m[1]} baños`;
    return s;
  };"""))

EDITS.append(("scripts/es.mjs",
"""<blockquote class="quote">${esc(p.evid)}<cite>Palabras del propio vendedor, en ${esc(p.src)}, en su idioma original. Citamos, no parafraseamos.</cite></blockquote>""",
"""<blockquote class="quote">${esc(p.evid_es || p.evid)}<cite>Palabras del propio vendedor, en ${esc(p.src)}, en su idioma original. Citamos, no parafraseamos${p.evid_es ? ", y la traducción es nuestra" : ""}.</cite></blockquote>"""))

EDITS.append(("scripts/es.mjs",
"""${p.tenure ? `<h2>Título y tenencia</h2><p>${esc(p.tenure)}</p>` : ""}""",
"""${p.tenure ? `<h2>Título y tenencia</h2><p>${esc(tenureEs(p.tenure))}</p>` : ""}"""))

EDITS.append(("scripts/es.mjs",
"""${p.note ? `<div class="card"><h3 style="margin-top:0">Lo que no hemos podido confirmar</h3><p style="margin:0">${esc(p.note)}</p></div>` : ""}""",
"""${(p.note_es || p.note) ? `<div class="card"><h3 style="margin-top:0">Lo que no hemos podido confirmar</h3><p style="margin:0">${esc(p.note_es || noteEs(p.note) || p.note)}</p></div>` : ""}"""))

EDITS.append(("scripts/es.mjs",
"""${(p.fac || []).length ? `<h2>Lo que menciona el anuncio</h2><ul class="cols">${p.fac.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}""",
"""${(p.fac || []).length ? `<h2>Lo que menciona el anuncio</h2><ul class="cols">${p.fac.map(f => `<li>${esc(facEs(f))}</li>`).join("")}</ul>` : ""}"""))

# the two JSON-LD descriptions on a Spanish listing page
EDITS.append(("scripts/es.mjs",
"""name: p.name_es || p.name, description: p.evid, url: "https://onlybeachfronthomes.com" + url, image: ["https://onlybeachfronthomes.com/" + p.img""",
"""name: p.name_es || p.name, description: p.evid_es || p.evid, url: "https://onlybeachfronthomes.com" + url, image: ["https://onlybeachfronthomes.com/" + p.img"""))
EDITS.append(("scripts/es.mjs",
"""datePosted: p.added, dateModified: p.added, inLanguage: "es", description: p.evid,""",
"""datePosted: p.added, dateModified: p.added, inLanguage: "es", description: p.evid_es || p.evid,"""))


# the Leaflet attribution fix of 23 November never reached the Spanish map
EDITS.append(("scripts/es.mjs",
"""<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>""",
"""<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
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
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>"""))

# /es/descartes/: Spanish names and Spanish reasons, and the funnel
EDITS.append(("scripts/es.mjs",
"""<p class="lead">Ningún índice publica sus descartes. Nosotros sí, porque los descartes son el argumento. Cada uno de estos se anunciaba como primera línea o frente al mar, y cada uno falló con las palabras de su propio vendedor. El motivo va en el idioma en que lo leímos.</p>""",
"""<p class="lead">Ningún índice publica sus descartes. Nosotros sí, porque los descartes son el argumento. Cada uno de estos se anunciaba como primera línea o frente al mar, y cada uno falló con las palabras de su propio vendedor. Lo que va entre comillas es del vendedor, en el idioma en que lo leímos; el motivo es nuestro y va en español.</p>
<p>Descartar es la mayor parte del trabajo. El 22 de noviembre de 2026 leímos 9.700 anuncios en los tres portales que lo permiten, abrimos 2.900, encontramos 213 que decían dónde está el edificio en vez de qué se ve desde él, y publicamos 63. Menos de uno de cada cien. <a href="/es/metodo/">El embudo completo, paso a paso, está en el método.</a></p>"""))

EDITS.append(("scripts/es.mjs",
"""${REJECTED.map(r => `<tr><td data-l="Inmueble">${esc(r.p)}</td><td data-l="Precio">${esc(r.price)}</td><td data-l="Motivo">${esc(r.why)}</td></tr>`).join("")}""",
"""${REJECTED.map(r => `<tr><td data-l="Inmueble">${esc(r.p_es || r.p)}</td><td data-l="Precio">${esc(r.price)}</td><td data-l="Motivo">${esc(r.why_es || r.why)}</td></tr>`).join("")}"""))

# /es/metodo/ step 1: position against atmosphere, with the funnel
EDITS.append(("scripts/es.mjs",
"""<p>La página del propio vendedor tiene que decir que el inmueble está sobre la playa, la orilla o el agua. Copiamos la frase literal en la ficha y decimos dónde la leímos. Las etiquetas, las casillas y las categorías de un portal nunca se usan como prueba. <a href="/es/que-es-primera-linea/">El criterio completo está aquí.</a></p>""",
"""<p>La página del propio vendedor tiene que decir que el inmueble está sobre la playa, la orilla o el agua. Copiamos la frase literal en la ficha y decimos dónde la leímos. Las etiquetas, las casillas y las categorías de un portal nunca se usan como prueba. <a href="/es/que-es-primera-linea/">El criterio completo está aquí.</a></p>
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
<p>Menos de uno de cada cien. La segunda lectura es la que más cuesta: tiró 68 anuncios que habían pasado la primera, entre ellos cuatro portugueses cuya primera línea resultó ser la del Duero y no la del Atlántico. <a href="/es/descartes/">Los que descartamos se publican con el motivo.</a></p>"""))

# ─────────────────────────────── content.mjs ───────────────────────────────
EDITS.append(("scripts/content.mjs",
"""<p>The seller's own page must say the property is on the beach, the shore or the water. We copy the sentence verbatim onto the listing page and name where we read it. Portal tags, filter checkboxes and category labels are never used as evidence. <a href="/beachfront-criteria/">The full criterion, with the wording we accept and reject, is here.</a></p>""",
"""<p>The seller's own page must say the property is on the beach, the shore or the water. We copy the sentence verbatim onto the listing page and name where we read it. Portal tags, filter checkboxes and category labels are never used as evidence. <a href="/beachfront-criteria/">The full criterion, with the wording we accept and reject, is here.</a></p>
<p>Not every sentence about the sea is the same kind of sentence, and since 22 November 2026 the filter reads the difference. A <strong>claim about position</strong> says where the building stands: <i>prima linie pe plaja</i>, <i>на първа линия</i>, "directly on the beach", "direct access to the sand". If that is false the seller is wrong about a fact, and a fact is something an agent can be asked to put in writing. A <strong>claim about atmosphere</strong> says what it feels like: "by the sea", "sea views", <i>la malul mării</i>, <i>край морето</i>. Those are true of half the town. Only the first kind gets a property in here.</p>
<p>The distinction is not pedantry, it is where the fakes live. <i>La malul mării</i> translates as "on the seashore", which sounds like a position and is not: it is what a Romanian agent writes about anything within sight of the coast. The Polish <i>w pierwszej linii zabudowy</i> translates as "in the first line of buildings", which sounds like a claim about the water and is a planning term that fits the front row of any street. Translate first and the difference is gone, which is why the filter reads the original and why every listing quotes the seller in their own language with our translation labelled as ours.</p>
<h3>What that filter did to one harvest</h3>
<p>The run of 22 November 2026, on the three portals that allow reading, in full:</p>
<div class="tbl"><table class="resp"><thead><tr><th>Step</th><th>Adverts</th></tr></thead><tbody>
<tr><td data-l="Step">Read on the portals</td><td data-l="Adverts">9,700</td></tr>
<tr><td data-l="Step">Worth opening (the title is not a plot or a building site)</td><td data-l="Adverts">2,900</td></tr>
<tr><td data-l="Step">Carrying a claim about position rather than atmosphere</td><td data-l="Adverts">213</td></tr>
<tr><td data-l="Step">Survived a second, stricter reading</td><td data-l="Adverts">145</td></tr>
<tr><td data-l="Step">Below the median price per square metre of that country's verified beachfront</td><td data-l="Adverts">72</td></tr>
<tr><td data-l="Step"><strong>Published</strong></td><td data-l="Adverts"><strong>63</strong></td></tr>
</tbody></table></div>
<p>Fewer than one in a hundred. The second reading is the expensive one: it threw out 68 adverts that had passed the first pass, among them four Portuguese ones whose first line turned out to be the river Douro rather than the Atlantic. <a href="/rejected/">The ones we turned down are published with the reason.</a></p>"""))

EDITS.append(("scripts/content.mjs",
"""<p class="lead">No index publishes its rejections. We do, because the rejections are the argument. Each of these was marketed as beachfront or waterfront, and each failed on the seller's own words.</p>""",
"""<p class="lead">No index publishes its rejections. We do, because the rejections are the argument. Each of these was marketed as beachfront or waterfront, and each failed on the seller's own words.</p>
<p>Turning things down is most of the work. On 22 November 2026 we read 9,700 adverts on the three portals that allow it, opened 2,900, found 213 that said where the building stands rather than what can be seen from it, and published 63. Fewer than one in a hundred. <a href="/methodology/">The whole funnel, step by step, is on the method page.</a></p>"""))

EDITS.append(("scripts/content.mjs",
"""<p><strong>Spain has ${ctx.byCountry("Spain").length}.</strong> Spain alone has thousands of kilometres of coast and a mature market in foreign buyers. Three listings is a placeholder, not coverage. The same goes for Greece at ${ctx.byCountry("Greece").length} and Italy at ${ctx.byCountry("Italy").length}, both of which should be among the deepest countries here.</p>""",
"""<p><strong>Spain has ${ctx.byCountry("Spain").length}.</strong> Spain alone has thousands of kilometres of coast and a mature market in foreign buyers, so ${ctx.byCountry("Spain").length} is a placeholder and not coverage. The same goes for Greece at ${ctx.byCountry("Greece").length} and Italy at ${ctx.byCountry("Italy").length}, both of which should be among the deepest countries here. The reason is the section below rather than the market.</p>"""))

EDITS.append(("scripts/content.mjs",
"""<h2>Countries with three listings or fewer</h2>
<p>${thin.map(c => `<a href="${countryPath(c)}">${esc(c)}</a>`).join(" · ")}</p>""",
"""<h2>The countries we can read, and the ones we cannot</h2>
<p>Where this index is thin it is usually not because the coast is thin. It is because the portal that holds that country's listings will not let a program read it, and the honest thing is to say which ones.</p>
<h3>The three that let us read</h3>
<p>Every one of the 63 listings added on 22 November 2026 came from <strong>storia.ro</strong> (Romania), <strong>imovirtual.com</strong> (Portugal) and <strong>olx.bg</strong> (Bulgaria). All three publish <code>Allow: /</code> and <code>Content-Signal: search=yes, ai-input=yes</code>, which is a portal saying in writing that an index may read it. That is also why Romania, Portugal and Bulgaria are the three countries that grew.</p>
<h3>The ones that will not serve an automated reader</h3>
<p>42 hosts were tried. These answer with 403: <strong>idealista</strong> (Spain and Italy), <strong>immobiliare.it</strong>, <strong>subito.it</strong>, <strong>spitogatos</strong>, fotocasa (which renders one listing per page on the server), otodom, njuskalo, imobiliare.ro, hepsiemlak, casa.it, indomio, bazaraki, vivareal, encuentra24, ddproperty and lamudi. gate-away.com serves a JavaScript challenge instead of a page. That is the whole explanation for Spain, Italy and Greece being among the thinnest countries here and having no source of their own: the four portals that hold most of their beachfront inventory are the four that will not open.</p>
<h3>The ones we will not read, because they asked not to be read</h3>
<p><strong>merrjep.al</strong> forbids "price or listing aggregation" in its robots.txt, which is exactly what this index is. <strong>Rightmove</strong> forbids it too, and xe.gr disallows <code>/property/search</code> and <code>/property/results</code>. Those are not doors we failed to open; they are instructions, and a site that asks not to be aggregated is not aggregated here. It costs us Albania and it keeps the largest British portal out, and we would rather pay that than pretend we did not read the file.</p>
<p class="note">A 403 is a door we may knock on again with a different tool. A robots.txt is not, so a country whose only portal says no stays empty on purpose.</p>
<h2>Countries with three listings or fewer</h2>
<p>${thin.map(c => `<a href="${countryPath(c)}">${esc(c)}</a>`).join(" · ")}</p>"""))

# ─────────────────── pages.mjs: the keyboard and the tables ───────────────────
EDITS.append(("scripts/pages.mjs",
"""  document.querySelectorAll('a[target="_blank"]').forEach(function(a){""",
"""  /* A table wider than its box scrolls sideways, which a mouse and a finger
     can do and a keyboard cannot unless the box itself can take focus. axe
     calls this scrollable-region-focusable and found it on /rejected/ at
     320 px on 23 November 2026, where the table is plain text and so holds
     nothing focusable at all. Only the boxes that actually overflow get a tab
     stop, so no page gains a stop it does not need, and the name comes from
     the heading above the table rather than from a guess. */
  (function(){var es=document.documentElement.lang==='es';
    function mark(){document.querySelectorAll('.tbl').forEach(function(d){
      var over=d.scrollWidth>d.clientWidth+1;
      if(over&&!d.hasAttribute('tabindex')){
        var h=d.previousElementSibling,t='';
        while(h&&!/^H[1-6]$/.test(h.tagName))h=h.previousElementSibling;
        if(h)t=h.textContent.trim().slice(0,70);
        d.setAttribute('tabindex','0');d.setAttribute('role','region');
        d.setAttribute('aria-label',(es?'Tabla, desplazable':'Table, scrollable')+(t?': '+t:''));
      }else if(!over&&d.getAttribute('role')==='region'){
        d.removeAttribute('tabindex');d.removeAttribute('role');d.removeAttribute('aria-label');
      }})}
    mark();addEventListener('resize',mark,{passive:true});
  })();
  document.querySelectorAll('a[target="_blank"]').forEach(function(a){"""))

# ─────────────────────────────── check.mjs ───────────────────────────────
EDITS.append(("scripts/check.mjs",
"""  /* 9 — every listing must have its own page, or it is invisible to search */""",
"""  /* 8d — a Spanish page that is really an English page ─────────────────
     Every page under /es/ is written in Spanish, except where a field came
     straight out of a data file and nobody had translated it yet. That is how
     a reader ends up on a Spanish listing whose caveat is in English. The
     seller's own quoted sentence is exempt, because it is evidence and stays
     in its own language; the giveaways below are only ever ours. A warning
     and not a refusal: the debt is real but it is not a broken page, and the
     number has to be able to go down one round at a time. */
  {
    const marks = [
      ["Lo que no hemos podido confirmar", /(Converted at|The map pin is the portal|publishes no location for the ad|per square metre it sits)/],
      ["Título y tenencia", /(Not stated on the listing|confirm with the agent|Freehold)/],
    ];
    let mixed = 0; const where = [];
    for (const f of pages) {
      if (!f.endsWith("index.html") || !f.slice(pub.length).startsWith(path.sep + "es" + path.sep)) continue;
      const h = fs.readFileSync(f, "utf8");
      for (const [section, rx] of marks) {
        const i = h.indexOf(section);
        if (i < 0) continue;
        if (rx.test(h.slice(i, i + 1200))) { mixed++; if (where.length < 3) where.push(f.slice(pub.length) + " (" + section + ")"); break }
      }
    }
    if (mixed) warn.push(`pages under /es/ still showing a field in English: ${mixed} (${where.join(", ")})`);
    console.log(`spanish side: ${mixed} page(s) under /es/ still show one of our own fields in English`);
  }

  /* 9 — every listing must have its own page, or it is invisible to search */"""))

NOTE_JS = r"""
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
"""

EDITS += [
 ("scripts/es.mjs",
  """    return s;
  };""",
  """    return s;
  };
""" + NOTE_JS.rstrip("\n")),
]




# ─────────────── src/template.html: the price boxes get a name ───────────────
# A placeholder is not an accessible name: it disappears the moment someone
# types, and "Min" on its own does not say min of what. The selects beside
# them already carry aria-label; these two were missed.
EDITS.append(("src/template.html",
"""          <input id="fMin" type="search" placeholder="Min" inputmode="numeric">
          <input id="fMax" type="search" placeholder="Max" inputmode="numeric">""",
"""          <input id="fMin" type="search" placeholder="Min" inputmode="numeric" aria-label="Lowest price, in US dollars">
          <input id="fMax" type="search" placeholder="Max" inputmode="numeric" aria-label="Highest price, in US dollars">"""))


def main():
    done = skipped = 0
    for p, old, new in EDITS:
        s = rd(p)
        if new in s:
            skipped += 1
            continue
        if s.count(old) != 1:
            raise SystemExit("round9: anchor appears %d times in %s, refusing to guess: %s" % (s.count(old), p, old[:100]))
        wr(p, s.replace(old, new, 1))
        done += 1
    print("round9: %d edit(s) applied, %d already in place" % (done, skipped))
    for gone in ("scripts/round9-es-a11y.py", ".github/workflows/round9.yml"):
        f = os.path.join(ROOT, gone)
        if os.path.exists(f):
            os.remove(f); print("round9: removed " + gone)

if __name__ == "__main__":
    main()
