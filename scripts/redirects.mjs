/* Every address this index has ever published should still answer.

   Two things move a URL. A listing is withheld by data/retired.json, usually
   because it turned out to be the same home as another one; and a listing's
   name contains a letter the old slug dropped, so the page it is published at
   today is not the page it was published at before.

   Both leave a reader on a 404 and leave a search engine with a dead result,
   and neither has to. A retired duplicate knows which listing replaced it, so
   its old address can lead there; a listing whose slug changed shape can be
   asked for its old address directly, because the old rule is written out
   below and can be run alongside the new one.

   The output is public/_redirects, which Cloudflare Pages reads. The file is
   regenerated on every build, so nothing here has to be maintained by hand. */
import fs from "node:fs";
import path from "node:path";
import { slug, listingPath, countryPath, TYPES, typeOf } from "./lib.mjs";
import { esCountry, ES_TYPE_SLUG } from "./i18n.mjs";

/* The slug rule as it stood before the letters that NFD does not decompose
   were folded by hand: ł, đ, ø, ß, ș and ț survived the accent strip and were
   then thrown away by [^a-z0-9]. Kept here, and only here, so an address that
   rule produced can still be recognised. */
const oldSlug = s => String(s == null ? "" : s)
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);

const oldListingPath = p => `/home/${oldSlug(p.country)}/${oldSlug(p.name)}-${p.id}/`;
const oldEsListingPath = p => `/es/casa/${oldSlug(esCountry(p.country))}/${oldSlug(p.name)}-${p.id}/`;
const esListingPath = p => `/es/casa/${slug(esCountry(p.country))}/${slug(p.name)}-${p.id}/`;
const esCountryPath = c => `/es/pais/${slug(esCountry(c))}/`;

export function generateRedirects(ctx) {
  const { root, INVENTORY, RETIRED = [] } = ctx;
  const live = new Map(INVENTORY.map(p => [p.id, p]));
  const seen = new Set();
  const lines = [];
  const add = (from, to) => {
    if (!from || !to || from === to || seen.has(from)) return;
    seen.add(from);
    lines.push(`${from} ${to} 301`);
  };

  /* 1. a listing that is no longer published. Where data/retired.json names
        the listing that replaced it, that is where the old address leads,
        because a reader who followed a link to a duplicate wants the home and
        not an apology. Otherwise the country it was in. */
  let withReplacement = 0;
  for (const r of RETIRED) {
    const rep = r.replacement != null ? live.get(r.replacement) : null;
    if (rep) withReplacement++;
    add(oldListingPath(r), rep ? listingPath(rep) : countryPath(r.country));
    add(listingPath(r), rep ? listingPath(rep) : countryPath(r.country));
    add(oldEsListingPath(r), rep ? esListingPath(rep) : esCountryPath(r.country));
    add(esListingPath(r), rep ? esListingPath(rep) : esCountryPath(r.country));
  }

  /* 2. a listing that is still published, at an address of a different shape
        than the one the old rule gave it. */
  let renamed = 0;
  for (const p of INVENTORY) {
    const was = oldListingPath(p), now = listingPath(p);
    if (was !== now) {
      renamed++;
      add(was, now);
      add(oldEsListingPath(p), esListingPath(p));
    }
  }

  /* 2b. listing 1 was renamed on 1 January 2027; its old addresses, whatever
         the name was, lead to the page it has now. */
  const one = live.get(1);
  if (one) {
    const was = "luxury-beach-residence-residence-in-a-300-ha-beachfront-estate-1/";
    add(`/home/indonesia/${was}`, listingPath(one));
    add(`/es/casa/indonesia/${was}`, esListingPath(one));
  }

  /* 3. a country whose Spanish name was missing, so its Spanish pages went
        out under the English slug. Poland was published as /es/pais/poland/
        and /es/casa/poland/... until its Spanish name was added on
        23 November 2026; those addresses lead to the Spanish ones. */
  const ES_COUNTRY_WAS = { poland: "Poland" };
  for (const [was, c] of Object.entries(ES_COUNTRY_WAS)) {
    const now = slug(esCountry(c));
    if (now === was) continue;
    add(`/es/pais/${was}/`, `/es/pais/${now}/`);
    add(`/es/casa/${was}/*`, `/es/casa/${now}/:splat`);
  }

  /* 4. a type page that was the whole country. Until 23 Nov 2026 a country
        whose listings were all one type (Egypt: 17 apartments of 17) also got
        /country/egypt/apartments/, the same page twice. Those pages are no
        longer built; their address leads to the country. Computed from the
        inventory, so the redirect disappears by itself the day the country
        gets a second type and the page is a real subset again. */
  let wholeType = 0;
  for (const c of [...new Set(INVENTORY.map(p => p.country))]) {
    const all = INVENTORY.filter(p => p.country === c);
    for (const t of TYPES) {
      if (all.length >= 3 && all.every(p => typeOf(p)?.slug === t.slug)) { add(`${countryPath(c)}${t.slug}/`, countryPath(c)); wholeType++; }
    }
  }

  /* 5. the Spanish type pages, published under the English slug until
        23 Nov 2026 (/es/tipo/houses/), now under the Spanish word. */
  for (const t of TYPES) {
    const es = ES_TYPE_SLUG[t.slug];
    /* only where the Spanish page is built (es.mjs needs two listings) */
    const built = INVENTORY.filter(p => typeOf(p)?.slug === t.slug).length >= 2;
    if (es && es !== t.slug && built) add(`/es/tipo/${t.slug}/`, `/es/tipo/${es}/`);
  }

  const out = [
    "# generated by scripts/redirects.mjs on every build, do not edit",
    "# a retired listing leads to the listing that replaced it, or to its country",
    "# a listing whose address changed shape leads to the address it has now",
    ...lines,
  ].join("\n") + "\n";
  fs.writeFileSync(path.join(root, "public/_redirects"), out);
  console.log(`redirects: ${lines.length} old address(es) still answer `
    + `(${withReplacement} retired listing(s) point at the listing that replaced them, `
    + `${renamed} listing(s) moved to a cleaner address, ${wholeType} type page(s) that were the whole country lead to it)`);
  return lines.length;
}
