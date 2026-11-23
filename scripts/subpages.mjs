/* The pages under a country: one per type ("beachfront apartments in
   Bulgaria") and one per price band ("beachfront in Bulgaria under
   $100,000"), where the subset holds at least three listings.

   Those are the searches people actually type, and until the continuous
   round of 23 Nov (14:00 UTC) each of these 73 pages was a heading, one line
   and a grid. Everything added here is computed from the listings on the page
   and the country tables the site already publishes: no copy is written per
   page, and nothing is estimated. Shared by pages.mjs (English) and es.mjs
   (Spanish) so the two sides can never disagree on a figure. */
import { TYPES, BANDS, bandOf, typeOf, countryPath } from "./lib.mjs";
import { esCountryPath } from "./i18n.mjs";

/* Spanish slugs for the type pages. The band slugs are numbers and stay. */
export const TYPE_SLUG_ES = { villas: "villas", houses: "casas", apartments: "apartamentos", land: "terrenos", "resort-units": "en-complejos" };
export const TYPE_ES = { villas: ["villa", "villas"], houses: ["casa", "casas"], apartments: ["apartamento", "apartamentos"], land: ["terreno", "terrenos"], "resort-units": ["unidad en complejo", "unidades en complejos"] };
/* Short forms for titles, where the full label does not fit. */
export const BAND_SHORT = { "under-100k": "under $100k", "100k-250k": "$100k to $250k", "250k-500k": "$250k to $500k", "500k-1m": "$500k to $1m", "over-1m": "over $1m" };
export const BAND_SHORT_ES = { "under-100k": "por menos de 100.000 $", "100k-250k": "de 100.000 a 250.000 $", "250k-500k": "de 250.000 a 500.000 $", "500k-1m": "de 500.000 $ a 1 millón", "over-1m": "por más de 1 millón $" };
/* The first candidate that fits in 65 characters, else the shortest. */
export const fitTitle = (...c) => c.find(t => t.length <= 65) || c.slice().sort((a, b) => a.length - b.length)[0];
export const BAND_ES = { "under-100k": "por menos de 100.000 USD", "100k-250k": "de 100.000 a 250.000 USD", "250k-500k": "de 250.000 a 500.000 USD", "500k-1m": "de 500.000 a 1.000.000 USD", "over-1m": "por más de 1.000.000 USD" };

/* Which subsets of a country get a page: three or more listings, and a real
   subset. A type that is the whole country (Egypt: 17 apartments of 17) would
   be the country page twice; scripts/redirects.mjs sends its old address to
   the country instead. */
export function subsetsOf(all) {
  const out = [];
  for (const t of TYPES) {
    const list = all.filter(p => typeOf(p)?.slug === t.slug).sort((a, b) => a.usd - b.usd);
    if (list.length >= 3 && list.length < all.length) out.push({ kind: "type", key: t.slug, t, list });
  }
  for (const b of BANDS) {
    const list = all.filter(p => bandOf(p).slug === b.slug).sort((a, b2) => a.usd - b2.usd);
    if (list.length >= 3 && list.length < all.length) out.push({ kind: "band", key: b.slug, b, list });
  }
  return out;
}

export const enSubPath = (c, s) => `${countryPath(c)}${s.key}/`;
export const esSubPath = (c, s) => `${esCountryPath(c)}${s.kind === "type" ? TYPE_SLUG_ES[s.key] : s.key}/`;

const median = v => { if (!v.length) return null; const s = v.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2); };

/* The figures every sub page shows, from its own listings. */
export function subStats(list, all) {
  const v = list.map(p => p.usd).sort((a, b) => a - b);
  const sized = list.filter(p => p.built > 0);
  const m2 = sized.map(p => p.usd / p.built);
  const allM2 = all.filter(p => p.built > 0).map(p => p.usd / p.built);
  const beds = list.filter(p => p.bd >= 0 && p.bd !== null && p.bd !== undefined && p.bd !== "").map(p => Number(p.bd)).filter(n => Number.isFinite(n));
  const townOf = p => String(p.loc || "").split(",")[0].replace(/\s*\(.*?\)\s*/g, " ").replace(/^near\s+/i, "").trim();
  const towns = Object.entries(list.reduce((o, p) => { const t = townOf(p); if (t) o[t] = (o[t] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  const bySize = sized.slice().sort((a, b) => b.built - a.built)[0] || null;
  const cheapM2 = sized.slice().sort((a, b) => a.usd / a.built - b.usd / b.built)[0] || null;
  return {
    n: list.length, lo: v[0], hi: v[v.length - 1], mid: median(v), allMid: median(all.map(p => p.usd)),
    m2mid: m2.length ? Math.round(median(m2)) : null, m2n: m2.length, allM2mid: allM2.length ? Math.round(median(allM2)) : null,
    ready: list.filter(p => !p.np).length, down: list.filter(p => p.down).length,
    bedsMid: beds.length ? median(beds) : null, towns, bySize, cheapM2,
    newest: list.map(p => p.added || "").sort().pop() || "",
  };
}

/* What to ask before buying each type on a beach. General guidance, written
   once per type; no figure in it, so nothing here can go out of date. */
export const TYPE_CHECK = {
  villas: ["A villa on the beach is mostly a question about the plot. Ask for the survey plan that shows where the boundary meets the sand, whether a public strip or right of way runs between them, and whether the pool and terrace sit inside the setback the coastal law allows. Those three facts decide what you could rebuild after a storm, which is worth more than the finish of the kitchen.",
    "Una villa en primera línea es sobre todo una cuestión de parcela. Pida el plano topográfico que muestra dónde toca el lindero con la arena, si entre los dos pasa una franja pública o una servidumbre de paso, y si la piscina y la terraza están dentro del retranqueo que permite la ley de costas. Esas tres cosas deciden qué se podría reconstruir después de un temporal, y valen más que los acabados de la cocina."],
  houses: ["With a house on the shore, the question is what lies between the wall and the water: a public path, a seawall, a dune, a road. Ask the seller to say which, in writing, and ask the lawyer whether coastal protection rules freeze extensions or rebuilding on that line. Many countries allow you to keep what stands but not to add to it.",
    "En una casa sobre la orilla, la pregunta es qué hay entre la pared y el agua: un paseo público, un espigón, una duna, una carretera. Pida al vendedor que diga cuál, por escrito, y pregunte al abogado si las normas de protección de la costa congelan ampliaciones o reconstrucciones en esa línea. Muchos países dejan conservar lo que hay pero no añadir."],
  apartments: ["A front-line building has flats at the back too. Ask which side the flat faces, which floor it is on, and what the annual maintenance fee covers, because in resort complexes that fee is the cost that surprises buyers most. Ask too whether the complex has a rental desk and whether it is optional.",
    "Un edificio en primera línea también tiene pisos que dan atrás. Pregunte a qué lado da el piso, en qué planta está y qué cubre la cuota anual de mantenimiento, porque en los complejos turísticos es el gasto que más sorprende. Pregunte también si el complejo tiene un servicio de alquiler y si es obligatorio."],
  land: ["A beachfront plot is the purest form of the question this site exists for, and the riskiest. Before any offer, have four things confirmed in writing: the zoning that allows a house, the setback from the shoreline set by the country's coastal law, access to water and power, and a title clear of claims. A plot with none of those confirmed is a view, not a building site.",
    "Un terreno en primera línea es la forma más pura de la pregunta para la que existe este sitio, y la más arriesgada. Antes de ofertar, confirme por escrito cuatro cosas: la calificación que permite construir una casa, el retranqueo desde la orilla que fija la ley de costas del país, el acceso a agua y luz, y un título limpio de cargas. Un terreno sin nada de eso confirmado es una vista, no un solar."],
  "resort-units": ["A unit in a hotel or resort usually comes with a management or rental contract that limits when you can use it and decides what you earn from it. Read that contract before you look at the price, and ask what happens to it if the operator changes.",
    "Una unidad en un hotel o complejo suele venir con un contrato de gestión o de alquiler que limita cuándo puede usarla y decide lo que gana con ella. Lea ese contrato antes de mirar el precio, y pregunte qué pasa con él si cambia el operador."],
};
