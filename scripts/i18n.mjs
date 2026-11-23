/* Where the Spanish twin of each page lives, so both sides can declare
   hreflang and point at each other. Spanish because the owner is Spanish and
   because Spain, Mexico, Colombia and Argentina are where a large share of the
   people who buy a beach house in another country actually live. */
import fs from "node:fs";
import path from "node:path";
import { slug } from "./lib.mjs";

const root = path.resolve(import.meta.dirname, "..");
export const ES = JSON.parse(fs.readFileSync(path.join(root, "src/i18n-es.json"), "utf8"));

export const esCountry = c => ES.countries[c] || c;
export const esRegion = r => ES.regions[r] || r;

export const esCountryPath = c => `/es/pais/${slug(esCountry(c))}/`;
export const esRegionPath = r => `/es/region/${slug(esRegion(r))}/`;
export const esBandPath = b => `/es/precio/${b.slug}/`;
/* The Spanish type pages went out under the English slug (/es/tipo/houses/)
   until 23 Nov 2026. They take the Spanish word now, the same one the
   per-country subpages already use, and scripts/redirects.mjs answers the old
   addresses with a 301. */
export const ES_TYPE_SLUG = { villas: "villas", houses: "casas", apartments: "apartamentos", land: "terrenos", "resort-units": "en-complejos" };
export const esTypePath = t => `/es/tipo/${ES_TYPE_SLUG[t.slug] || t.slug}/`;
export const esListingPath = p => `/es/casa/${slug(esCountry(p.country))}/${slug(p.name)}-${p.id}/`;

/* the written pages that exist in both languages */
export const WRITTEN = {
  "/": "/es/",
  "/countries/": "/es/paises/",
  "/costs/": "/es/costes/",
  "/ownership/": "/es/propiedad-extranjera/",
  "/beachfront-criteria/": "/es/que-es-primera-linea/",
  "/faq/": "/es/preguntas/",
  "/methodology/": "/es/metodo/",
  "/map/": "/es/mapa/",
  "/glossary/": "/es/glosario/",
  "/how-to-check-a-beachfront-claim/": "/es/como-comprobar-primera-linea/",
  "/claim-check/": "/es/comprobar-anuncio/",
  "/questions-to-ask-an-agent/": "/es/preguntas-al-agente/",
  "/rock-shore-or-sand/": "/es/roca-o-arena/",
  "/price-per-metre-of-beach/": "/es/precio-por-metro-de-playa/",
  "/recently-added/": "/es/novedades/",
  "/rejected/": "/es/descartes/",
  "/data/": "/es/datos/",
  "/sitemap/": "/es/mapa-del-sitio/",
  "/cheapest-beachfront-by-country/": "/es/la-mas-barata-por-pais/",
  "/reports/beachfront-under-100k/": "/es/informes/primera-linea-por-menos-de-100000-dolares/",
  "/reports/beachfront-under-250k/": "/es/informes/primera-linea-por-menos-de-250000-dolares/",
  "/reports/beachfront-over-1m/": "/es/informes/primera-linea-por-mas-de-un-millon/",
  "/coverage/": "/es/cobertura/",
};
