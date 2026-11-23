/* The sentences in the application template that carry an em dash, and what
   they should say instead.

   Carlos does not want em dashes in the copy, and the template was written
   before that rule. The substitution happens at build time rather than in the
   template, so the template stays byte-identical to what is in the repository,
   which is what lets the build run without re-uploading a 175 KB file.

   Listing names keep theirs: those are the sellers' own titles and changing
   one would change its URL. A dash standing in for a missing value also stays,
   since it is a marker in a table cell and not prose.

   This list lives in its own file because it is the most delicate thing in the
   build and it used to live in the middle of build.mjs. On 23 November the
   template was corrected in one commit while this list still demanded the old
   wording, and every build after it refused for a day. Anything that fragile
   should be editable without moving the whole build script. */

export const NO_DASH = [
  ["counts are literal — every amenity a listing names, counted — so they", "counts are literal, every amenity a listing names counted, so they"],
  ["country we list — and each card carries", "country we list, and each card carries"],
  ["a beachfront plot — which is why", "a beachfront plot, which is why"],
  ["fronts the sea — <i>p", "fronts the sea: <i>p"],
  ["at different times — all fifteen were pulled", "at different times. All fifteen were pulled"],
  ["we have verified — nothing more", "we have verified, nothing more"],
  ["and no contract — your listing links", "and no contract. Your listing links"],
  ["beach\" is rejected — not to be difficult", "beach\" is rejected, not to be difficult"],
  ["in one pass — we already read", "in one pass. We already read"],
  ["listings appear here — the shortlist to contact first", "listings appear here, the shortlist to contact first"],
  ["Add a listing — free", "Add a listing, free"],
  ["or investment advice — coastal-zone rules", "or investment advice. Coastal-zone rules"],
  ["${esc(p.name)} — ${esc(p.loc)}", "${esc(p.name)}, ${esc(p.loc)}"],
  ["published by ${esc(p.src)} — the original listing has the full gallery", "published by ${esc(p.src)}. The original listing has the full gallery"],
  ["Illustration, not a photograph — the seller has published no image", "Illustration, not a photograph. The seller has published no image"],
  ["and your residency — a local lawyer", "and your residency. A local lawyer"],
  ["${esc(p.roi.src)} — not verified by this marketplace", "${esc(p.roi.src)}, not verified by this marketplace"],
  ["your arithmetic — this marketplace publishes no rental", "your arithmetic. This marketplace publishes no rental"],
  ["Facilities — ${p.facN}, by category", "Facilities: ${p.facN}, by category"],
  ["(July 2026), in full — nine categories", "(July 2026), in full: nine categories"],
  ["Facilities — ${p.facN} named on the listing", "Facilities: ${p.facN} named on the listing"],
  ["<b>${money(x.usd)}</b> — ${esc(x.name)}", "<b>${money(x.usd)}</b>, ${esc(x.name)}"],
  ["is pulled, not hidden — and it shows up", "is pulled, not hidden, and it shows up"],
  ["<b>${money(cheapest)}</b> — beat it", "<b>${money(cheapest)}</b>. Beat it"],
  ["de frente para o mar” — feet in the sand", "de frente para o mar”, feet in the sand"],
  ["the seller's own words — in any language — that say", "the seller's own words, in any language, that say"],
  ["get more views — buyers filter on this", "get more views. Buyers filter on this"],
  ["in your panel either way — and if it's rejected", "in your panel either way, and if it's rejected"],
  ["what is being sold — freehold, leasehold", "what is being sold: freehold, leasehold"],
  ["matching it appears — which, in the", "matching it appears, which, in the"],
  ["in the browser tab — no account is created", "in the browser tab. No account is created"],
  ["You are offline — photos and source links", "You are offline. Photos and source links"],
  ["to non-residents at all — check before you count", "to non-residents at all. Check before you count"],
  ["OnlyBeachfrontHomes — the marketplace for beachfront property only", "OnlyBeachfrontHomes: the marketplace for beachfront property only"],
  ["from $34,500 — OnlyBeachfrontHomes", "from $34,500 | OnlyBeachfrontHomes"],
  ["Thanks — flagged for review", "Thanks, flagged for review"],
  ["Facilities on site — tick everything that applies", "Facilities on site, tick everything that applies"],
  ["Tenure — what exactly is being sold?", "Tenure: what exactly is being sold?"],
  ["Submitted by the seller — the verification team confirms", "Submitted by the seller. The verification team confirms"],
  ["Submitted — and it's the cheapest on the marke", "Submitted, and it's the cheapest on the marke"],
  ["`${p.name} — ${p.facN} facilities`", "`${p.name}: ${p.facN} facilities`"],
];

/* Apply the list to the built page, and refuse if it no longer fits.

   The refusal is the point. A sentence may well have been fixed in the
   template since this list was written, and then there is nothing to do and
   nothing wrong. The other case is the dangerous one: neither the dashed
   sentence nor the fixed one is in the template any more, which means the pass
   is aimed at words that do not exist and a real em dash could walk straight
   past it. */
export function applyNoDash(app) {
  for (const [from, to] of NO_DASH) {
    if (app.includes(from)) { app = app.split(from).join(to); continue }
    if (app.includes(to)) continue;
    console.error(`the no-em-dash pass no longer matches: ${from.slice(0, 48)}`);
    process.exit(1);
  }
  return app;
}
