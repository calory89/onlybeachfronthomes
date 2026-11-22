/* La versión en español del índice. No es una traducción automática de la
   versión inglesa: la frase del vendedor se queda en su idioma original,
   porque es la prueba, y todo lo demás está escrito en español. */
import { esc, slug, OWN, TYPES, BANDS, bandOf, typeOf, countryPath, listingPath, regionPath, bandPath, typePath, SITE, BRAND } from "./lib.mjs";
import { layout, breadcrumbLD } from "./pages.mjs";
import { ES, esCountry, esRegion, esCountryPath, esRegionPath, esBandPath, esTypePath, esListingPath, WRITTEN } from "./i18n.mjs";

const eur = n => Number(n).toLocaleString("es-ES");
const usd = n => eur(n) + " USD";
const MAIL = "hello@onlybeachfronthomes.com";

const NAV_ES = [
  ["/es/", "Buscar"],
  ["/es/mapa/", "Mapa"],
  ["/es/paises/", "Países"],
  ["/es/costes/", "Costes de compra"],
  ["/es/propiedad-extranjera/", "Quién puede comprar"],
  ["/es/que-es-primera-linea/", "Nuestro criterio"],
  ["/", "English"],
];

const FOOTER_ES = `<footer class="ft"><div class="wrap">
<div class="ftgrid">
<div><h2 class="fh">${BRAND}</h2><p class="note">Un índice de inmuebles en primera línea de playa, y solo eso. Cada ficha cita las palabras del propio vendedor que prueban que el mar está delante.</p></div>
<div><h2 class="fh">Buscar</h2><div><a href="/es/mapa/">Mapa de todas las fichas</a></div><div><a href="/es/paises/">Todos los países</a></div><div><a href="/es/precio/under-100k/">Primera línea por menos de 100.000</a></div><div><a href="/es/tipo/land/">Suelo</a></div></div>
<div><h2 class="fh">Antes de comprar</h2><div><a href="/es/costes/">Qué cuesta comprar, por país</a></div><div><a href="/es/propiedad-extranjera/">Qué puede tener un extranjero</a></div><div><a href="/es/preguntas/">Preguntas</a></div><div><a href="/es/metodo/">Cómo comprobamos cada ficha</a></div></div>
<div><h2 class="fh">En inglés</h2><div><a href="/">The index in English</a></div><div><a href="/rejected/">What we turned down</a></div><div><a href="/press/">Press and data</a></div><div><a href="/submit/">Submit a property</a></div><div><a href="/contact/">Contact</a></div></div>
</div>
<p class="note" style="margin-top:22px">No somos una agencia inmobiliaria. No representamos al vendedor y no cobramos comisión al comprador. Cada precio y cada afirmación de una ficha es del vendedor, citada y fechada, con el enlace a donde la leímos. Nada de esto es asesoramiento legal ni fiscal.</p>
</div></footer>`;

export function generateEs(ctx) {
  const { INVENTORY, COSTS, OWN_RULES, COORDS, LINK = { results: {} }, PRICES = {}, RISK = { profiles: {}, byCountry: {} }, write, inv, countries, regions, cheapest } = ctx;

  const page = (url, opts) => write(url, layout({
    ...opts, canonical: url, lang: "es", nav: NAV_ES, footer: FOOTER_ES,
    alt: opts.alt || [],
  }));

  const tileEs = p => `<article class="tile">
<a href="${esListingPath(p)}" tabindex="-1" aria-hidden="true"><picture>
<source type="image/avif" srcset="/${p.img.replace(/\.webp$/, "@480")}.avif 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<source type="image/webp" srcset="/${p.img.replace(/\.webp$/, "@480")}.webp 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<img src="/${p.img.replace(/\.webp$/, "@480")}.webp" alt="${esc(p.type)} en la playa de ${esc(p.loc)}" width="380" height="253" loading="lazy" decoding="async">
</picture></a>
<div class="tb">
<h3 class="tn"><a href="${esListingPath(p)}">${esc(p.name)}</a></h3>
<p class="tl">${p.flag} ${esc(p.loc)}</p>
<p class="tp">${usd(p.usd)}</p>
</div></article>`;
  const gridEs = l => `<div class="grid">${l.map(tileEs).join("")}</div>`;
  const ownChip = k => `<span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(ES.own_labels[k])}</span>`;
  const H = ["/es/", "Inicio"];

  /* ── portada ── */
  page("/es/", {
    title: `Casas en primera línea de playa en venta: ${inv.length} fichas en ${countries.length} países`,
    desc: `Un índice de inmuebles en primera línea de playa y solo eso. ${inv.length} fichas en ${countries.length} países desde ${usd(cheapest)}, cada una con la frase del vendedor que prueba que el mar está delante.`,
    crumbs: [], alt: [{ lang: "en", href: "/" }, { lang: "es", href: "/es/" }, { lang: "x-default", href: "/" }],
    body: `<h1>Primera línea de playa, y solo eso</h1>
<p class="lead">${inv.length} inmuebles en ${countries.length} países, desde ${usd(cheapest)}. De cada uno publicamos la frase del propio vendedor que dice que el inmueble está sobre la playa, qué puede tener legalmente un extranjero y cuánto cuesta cerrar la compra. Lo que no publicamos es nada que esté "a cinco minutos de la playa".</p>
<p><a class="btn" href="/es/paises/">Ver los ${countries.length} países</a> <a class="btn ghost" href="/es/mapa/">Abrir el mapa</a> <a class="btn ghost" href="/">Use the full search in English</a></p>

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
<div class="tbl"><table><thead><tr><th>Región</th><th>Fichas</th><th>Países</th><th>Desde</th></tr></thead><tbody>
${regions.map(r => {
      const l = ctx.byRegion(r);
      return `<tr><td><a href="${esRegionPath(r)}">${esc(esRegion(r))}</a></td><td>${l.length}</td><td>${new Set(l.map(p => p.country)).size}</td><td>${usd(Math.min(...l.map(p => p.usd)))}</td></tr>`;
    }).join("")}
</tbody></table></div>
<p class="note" style="margin-top:20px">La búsqueda con filtros, el panel de favoritos y las alertas están en la versión inglesa, que es la aplicación completa. Esta sección en español cubre lo que hay que leer antes de comprar y el inventario entero país por país.</p>`,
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
      return `<h2>${esc(esRegion(r))}</h2><div class="tbl"><table><thead><tr><th>País</th><th>Fichas</th><th>Desde</th><th>Coste de compra</th><th>Propiedad extranjera</th></tr></thead><tbody>${cs.map(c => {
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
      alt: [{ lang: "en", href: countryPath(c) }, { lang: "es", href: url }],
      image: "/" + list[0].img,
      body: `<h1>Primera línea de playa en ${esc(esCountry(c))}</h1>
<p class="lead">${flag} ${list.length} ${list.length === 1 ? "inmueble" : "inmuebles"} sobre la orilla en ${esc(esCountry(c))}, de ${usd(lo)} a ${usd(hi)}. De cada uno citamos las palabras del vendedor que prueban que el mar está delante.</p>
${rule ? `<h2>Qué puede tener un extranjero en ${esc(esCountry(c))}</h2><p>${ownChip(rule[2])}</p><p>${esc(ES.own[c] || rule[3])}</p>` : ""}
${co && esc_ ? `<h2>Qué cuesta comprar en ${esc(esCountry(c))}</h2>
<p>Por encima del precio de venta, un comprador extranjero debe contar con un <strong>${co.lo}% a ${co.hi}%</strong> en gastos de adquisición. Sobre ${usd(300000)} eso son entre ${usd(Math.round(300000 * co.lo / 100))} y ${usd(Math.round(300000 * co.hi / 100))}.</p>
<ul class="plain">${esc_.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
<p class="note">Recurrente: ${esc(esc_.annual)}</p>` : ""}
<h2>Dónde, en la costa</h2><p>${places.map(x => esc(x)).join(" · ")}</p>
<h2>${list.length === 1 ? "La ficha" : "Las fichas"}</h2>
${gridEs(list)}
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

  /* ── regiones, precios y tipos ── */
  for (const r of regions) {
    const list = ctx.byRegion(r), url = esRegionPath(r);
    const cs = [...new Set(list.map(p => p.country))].sort((a, b) => esCountry(a).localeCompare(esCountry(b), "es"));
    page(url, {
      title: `Primera línea de playa en ${esRegion(r)}: ${list.length} fichas`,
      desc: `${list.length} inmuebles en primera línea en ${cs.length} países de ${esRegion(r)}, desde ${usd(Math.min(...list.map(p => p.usd)))}.`,
      crumbs: [H, [url, esRegion(r)]], alt: [{ lang: "en", href: regionPath(r) }, { lang: "es", href: url }],
      image: "/" + list[0].img,
      body: `<h1>Primera línea de playa en ${esc(esRegion(r))}</h1>
<p class="lead">${list.length} inmuebles sobre la orilla en ${cs.length} ${cs.length === 1 ? "país" : "países"}, desde ${usd(Math.min(...list.map(p => p.usd)))}.</p>
<h2>Por país</h2>
<div class="tbl"><table><thead><tr><th>País</th><th>Fichas</th><th>Desde</th><th>Propiedad extranjera</th></tr></thead><tbody>
${cs.map(c => { const l = ctx.byCountry(c), ru = OWN_RULES.find(x => x[1] === c), k = ru ? ru[2] : "conditional";
        return `<tr><td><a href="${esCountryPath(c)}">${l[0].flag} ${esc(esCountry(c))}</a></td><td>${l.length}</td><td>${usd(Math.min(...l.map(p => p.usd)))}</td><td>${ownChip(k)}</td></tr>`; }).join("")}
</tbody></table></div>
<h2>Las ${list.length} fichas</h2>${gridEs(list)}`,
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
<p>${[...new Set(list.map(p => p.country))].sort((a, b2) => esCountry(a).localeCompare(esCountry(b2), "es")).map(c => `<a href="${esCountryPath(c)}">${esc(esCountry(c))}</a>`).join(" · ")}</p>
<h2>Las ${list.length} fichas</h2>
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
<h2>Las ${list.length} fichas</h2>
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
    const facts = [
      ["Precio", `${usd(p.usd)}${p.local ? ` · ${p.local}` : ""}`],
      ["Tipo", p.type],
      p.bd ? ["Dormitorios", p.bd] : null,
      p.ba ? ["Baños", p.ba] : null,
      p.built ? ["Construido", `${p.built} m²`] : null,
      p.land ? ["Parcela", `${p.land} m²`] : null,
      p.frontage ? ["Frente de playa", `${p.frontage} m`] : null,
      p.built ? ["Por m² construido", usd(Math.round(p.usd / p.built))] : null,
      p.frontage ? ["Por metro de frente de playa", usd(Math.round(p.usd / p.frontage))] : null,
      ["Lo vende", p.seller || p.src],
      ["Añadida", p.added],
      allIn ? ["Todo incluido, con gastos", `≈ ${usd(allIn)}`] : null,
    ].filter(Boolean);
    page(url, {
      title: `${p.name}: ${usd(p.usd)} en ${esCountry(p.country)}`,
      desc: `${p.name}: ${p.type} sobre la playa en ${p.loc}, ${esCountry(p.country)}, ${usd(p.usd)}. Con la frase del vendedor que lo prueba.`,
      crumbs: [H, [esRegionPath(p.region), esRegion(p.region)], [esCountryPath(p.country), esCountry(p.country)], [url, p.name]],
      alt: [{ lang: "en", href: listingPath(p) }, { lang: "es", href: url }],
      image: "/" + p.img,
      jsonld: [breadcrumbLD([H, [esCountryPath(p.country), esCountry(p.country)], [url, p.name]])],
      body: `<div class="hero">
<div>
<h1>${esc(p.name)}</h1>
<p class="lead">${p.flag} ${esc(p.loc)}, ${esc(esCountry(p.country))}</p>
<p>${ownChip(p.own)}${p.verified ? '<span class="chip ok">✓ Enlace comprobado</span>' : ""}<span class="chip">${esc(ES.bands[band.slug])}</span></p>
<h2 style="margin-top:18px">Por qué esta cuenta como primera línea</h2>
<blockquote class="quote">${esc(p.evid)}<cite>Palabras del propio vendedor, en ${esc(p.src)}, en su idioma original. Citamos, no parafraseamos.</cite></blockquote>
<p><a class="btn" href="${esc(p.url)}" rel="nofollow noopener" target="_blank">Ver el inmueble en ${esc(p.src)}</a>
<a class="btn ghost" href="/contact/?ref=${p.id}">Pregúntenos por ella</a></p>
</div>
<div><img src="/${p.img}" alt="${esc(p.type)} sobre la playa en ${esc(p.loc)}, ${esc(esCountry(p.country))}" width="760" height="507" fetchpriority="high" decoding="async">
<p class="note" style="margin-top:8px">Foto publicada por ${esc(p.src)}.</p></div>
</div>
<h2>Los números</h2>
<div class="kv">${facts.map(([k, v]) => `<div><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join("")}</div>
${p.tenure ? `<h2>Título y tenencia</h2><p>${esc(p.tenure)}</p>` : ""}
${rule ? `<h2>¿Puede comprarla un extranjero?</h2><p>${ownChip(p.own)}</p><p>${esc(ES.own[p.country] || rule[3])}</p>` : ""}
${p.note ? `<div class="card"><h3 style="margin-top:0">Lo que no hemos podido confirmar</h3><p style="margin:0">${esc(p.note)}</p></div>` : ""}
${co && cesc ? `<h2>Lo que se paga por encima del precio</h2><p>En ${esc(esCountry(p.country))} un comprador extranjero debe contar con un <strong>${co.lo}% a ${co.hi}%</strong> del precio en gastos, que sobre ${usd(p.usd)} son entre ${usd(Math.round(p.usd * co.lo / 100))} y ${usd(Math.round(p.usd * co.hi / 100))}.</p><ul class="plain">${cesc.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul><p class="note">Recurrente: ${esc(cesc.annual)}</p>` : ""}
${(p.fac || []).length ? `<h2>Lo que menciona el anuncio</h2><ul class="cols">${p.fac.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
${lc && (lc.state === "gone" || lc.state === "error") ? `<div class="card"><h3 style="margin-top:0">Este anuncio ya no está</h3><p style="margin:0">Nuestra comprobación diaria no encontró el anuncio del vendedor el ${esc(lc.at)}. La última vez que se confirmó vivo fue el ${esc(lc.last_live || p.added)}. <a href="${esCountryPath(p.country)}">Vea qué más hay en esa costa.</a></p></div>` : (lc && lc.last_live ? `<p class="note">Página del vendedor confirmada viva el ${esc(lc.last_live)} por una comprobación automática que corre cada mañana.</p>` : "")}
${hist.length > 1 ? `<h2>Historial de precio</h2><div class="tbl"><table><thead><tr><th>Registrado</th><th>Precio</th></tr></thead><tbody>${hist.slice().reverse().map(h => `<tr><td>${esc(h.on)}</td><td>${usd(h.usd)}</td></tr>`).join("")}</tbody></table></div>` : ""}
${(() => {
  const k = RISK.byCountry[p.country], pr = k && RISK.profiles[k];
  return pr ? `<h2>Qué hace esta costa</h2><p>${esc(pr.es)}</p>` : "";
})()}

<h2>Compruebe usted mismo la orilla</h2>
<p>Antes de contactar con nadie, mire la imagen de satélite. Si hay una carretera pública, un dique o una reserva de dunas entre la parcela y el agua se ve en segundos, y es lo que con más probabilidad le hará cambiar de opinión.</p>
<p><a class="btn ghost" href="/es/mapa/">Abrir el mapa</a>
<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.loc + ", " + p.country)}" rel="nofollow noopener" target="_blank">Vista satélite de ${esc(p.loc.split(",")[0])}</a></p>

<h2>Dónde seguir mirando</h2>
<p><a href="${esCountryPath(p.country)}">Todo en ${esc(esCountry(p.country))}</a> · <a href="${esRegionPath(p.region)}">${esc(esRegion(p.region))}</a> · <a href="${esBandPath(band)}">Primera línea ${esc(ES.bands[band.slug])}</a> · <a href="${listingPath(p)}">This listing in English</a></p>
${sim.length ? `<h2>Parecidas</h2>${gridEs(sim)}` : ""}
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
<div class="tbl"><table><thead><tr><th>País</th><th>Coste de compra</th><th>Sobre 300.000</th><th>Recurrente</th></tr></thead><tbody>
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
<p><a class="btn ghost" href="/es/paises/">Ver por países</a> <a class="btn ghost" href="/map/">The map in English</a></p>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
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
      m.bindPopup('<div style="min-width:190px"><img src="/'+p.g+'" alt="" style="width:100%;border-radius:8px;display:block;margin-bottom:6px" loading="lazy"><strong>'+p.f+" "+p.n.replace(/</g,"")+'</strong><br><span style="color:#777">'+p.l.replace(/</g,"")+'</span><br><strong>'+p.u.toLocaleString("es-ES")+' USD</strong><br><a href="'+p.h+'">Abrir la ficha</a></div>');
      c.addLayer(m);
    });
    map.addLayer(c);
    try{map.fitBounds(c.getBounds().pad(0.1))}catch(e){}
  }).catch(function(){document.getElementById("map").innerHTML='<p style="padding:20px">No se han podido cargar las fichas. <a href="/es/paises/">Vea por países</a>.</p>'});
})();
</script>`,
  });
}
