import fs from "node:fs";
/* Shared helpers for the static page generator. */
export const esc = s => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/* Letters NFD does not take apart, so the accent strip above leaves them
   whole and [^a-z0-9] then throws them away: Durasevici became urasevici and
   Constanta became constan-a. A letter that is dropped changes the address a
   page is published at, so each of these says what it should be read as. */
const FOLD = {
  "ł": "l", "đ": "d", "ø": "o", "ß": "ss", "ı": "i",
  "ş": "s", "ţ": "t", "ș": "s", "ț": "t", "æ": "ae",
  "œ": "oe", "þ": "th", "ð": "d", "ħ": "h", "ſ": "s",
};

export const slug = s => String(s == null ? "" : s)
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[łđøßışţșțæœþðħſ]/g, c => FOLD[c])
  /* the trim comes after the cut, not before it: a name cut at 70 characters
     can end on the dash that stood between two words, and a trailing dash in
     an address is the kind of thing a reader notices and nobody fixes */
  .replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-+|-+$/g, "");

export const money = n => "$" + Number(n).toLocaleString("en-US");

export const OWN = {
  direct: ["✓", "Own it directly", "A foreigner takes the same title as a citizen."],
  conditional: ["!", "Conditions apply", "A foreigner can own, but a permit, a threshold or an approval stands in the way."],
  structure: ["⚑", "Company or lease needed", "A foreigner cannot hold the land outright. Ownership runs through a lease or a company."],
};

export const TYPES = [
  { slug: "villas", label: "Villas", match: t => /villa/i.test(t) },
  { slug: "houses", label: "Houses", match: t => /^house/i.test(t) },
  { slug: "apartments", label: "Apartments", match: t => /apartment|condo|penthouse|flat/i.test(t) },
  { slug: "land", label: "Land", match: t => /land|plot/i.test(t) },
  { slug: "resort-units", label: "Resort units", match: t => /resort|hotel|residence in/i.test(t) },
];

export const BANDS = [
  { slug: "under-100k", label: "under $100,000", lo: 0, hi: 100000 },
  { slug: "100k-250k", label: "$100,000 to $250,000", lo: 100000, hi: 250000 },
  { slug: "250k-500k", label: "$250,000 to $500,000", lo: 250000, hi: 500000 },
  { slug: "500k-1m", label: "$500,000 to $1,000,000", lo: 500000, hi: 1000000 },
  { slug: "over-1m", label: "over $1,000,000", lo: 1000000, hi: Infinity },
];

/* One median for the whole site. Until 23 Nov 2026 the country page used the
   lower-middle value in its top cards and the mean of the two middle values
   further down, so a country with an even count showed two different
   "medians" on one page (Spain: $989,280 and $1,016,760). */
export const median = (a, round = true) => { const v = a.slice().sort((x, y) => x - y), n = v.length; if (!n) return null; const m = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; return round ? Math.round(m) : m; };

/* How a set of listings spreads across the five price bands, as bars. Every
   figure is a count of our own listings; linkFor(band) may return a page. */
export function spreadHtml(list, { label = b => b.label, linkFor = () => null, caption = "" } = {}) {
  const rows = BANDS.map(b => [b, list.filter(p => p.usd >= b.lo && p.usd < b.hi).length]);
  const max = Math.max(...rows.map(r => r[1]));
  if (!max) return "";
  return `<div class="spread" role="list">${rows.map(([b, n]) => { const href = n ? linkFor(b) : null, lab = esc(label(b)); return `<div class="sp-row${n ? "" : " sp-zero"}" role="listitem"><span class="sp-l">${href ? `<a href="${href}">${lab}</a>` : lab}</span><span class="sp-bar" aria-hidden="true"><span style="width:${n ? Math.max(4, Math.round(100 * n / max)) : 0}%"></span></span><span class="sp-n">${n}</span></div>`; }).join("")}</div>${caption ? `<p class="note">${caption}</p>` : ""}`;
}

/* Towns as chips with how many listings each has, most first. */
export function placesHtml(list, aria = "Towns") {
  const m = new Map();
  for (const p of list) { const t = p.loc.split(",")[0].trim(); m.set(t, (m.get(t) || 0) + 1); }
  const rows = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return `<ul class="places" aria-label="${esc(aria)}">${rows.map(([t, n]) => `<li>${esc(t)}${n > 1 ? ` <span>${n}</span>` : ""}</li>`).join("")}</ul>`;
}

export const bandOf = p => BANDS.find(b => p.usd >= b.lo && p.usd < b.hi) || BANDS[BANDS.length - 1];
export const typeOf = p => TYPES.find(t => t.match(p.type || "")) || null;

export const listingPath = p => `/home/${slug(p.country)}/${slug(p.name)}-${p.id}/`;
export const countryPath = c => `/country/${slug(c)}/`;
export const regionPath = r => `/region/${slug(r)}/`;
export const bandPath = b => `/price/${b.slug}/`;
export const typePath = t => `/type/${t.slug}/`;

export const SITE = "https://onlybeachfronthomes.com";
export const BRAND = "OnlyBeachfrontHomes";

/* every page on the site shares one stylesheet, cached once */
export const CSS = `
:root{--page:#f7f6f3;--surface:#fff;--sunk:#f0efeb;--sunk2:#e7e5df;--ink:#111110;--ink2:#4d4c46;--muted:#6b6a62;--line:rgba(17,17,16,.09);--line2:rgba(17,17,16,.15);--s1:#2a78d6;--s1d:#184f95;--s1l:#cde2fb;--s2:#eb6834;--good:#0ca30c;--warn:#fab219;--crit:#d03b3b;--nav1:#08213f;--nav2:#0d366b;--r:14px;--sh1:0 1px 2px rgba(17,17,16,.05);--sh2:0 1px 2px rgba(17,17,16,.05),0 8px 24px rgba(17,17,16,.07)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--page);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
a{color:var(--s1d)}
a:hover{color:var(--s2)}
.skip{position:absolute;left:-9999px}
.skip:focus{left:8px;top:8px;z-index:9;background:#fff;padding:8px 12px;border-radius:8px}
header.nav{background:linear-gradient(180deg,var(--nav1),var(--nav2));color:#fff}
header.nav a{color:#fff;text-decoration:none}
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
.navrow{display:flex;align-items:center;gap:16px;min-height:62px;flex-wrap:wrap}
.logo{font-weight:700;letter-spacing:-.01em;font-size:18px}
.logo span{color:#8fc0f5}
.navlinks{display:flex;gap:14px;flex-wrap:wrap;font-size:14px;margin-left:auto}
.navlinks a{opacity:.86}
.navlinks a:hover{opacity:1;text-decoration:underline}
main{padding:22px 0 56px}
.crumbs{font-size:13px;color:var(--muted);margin:0 0 14px}
.crumbs a{color:var(--ink2)}
h1{font-size:clamp(24px,3.4vw,34px);line-height:1.2;letter-spacing:-.02em;margin:0 0 10px}
h2{font-size:20px;letter-spacing:-.01em;margin:30px 0 10px}
h3{font-size:16px;margin:22px 0 8px}
p{margin:0 0 12px;max-width:72ch}
.lead{font-size:17px;color:var(--ink2);max-width:72ch}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh1);padding:18px;margin:0 0 16px}
.quote{background:var(--sunk);border-left:3px solid var(--s1);border-radius:0 10px 10px 0;padding:12px 14px;font-size:15px;color:var(--ink2);margin:0 0 12px}
.quote cite{display:block;margin-top:6px;font-size:12px;color:var(--muted);font-style:normal}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.tile{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh1);display:flex;flex-direction:column}
.tile:hover{box-shadow:var(--sh2)}
.tile img{width:100%;aspect-ratio:3/2;object-fit:cover;display:block;background:var(--sunk2)}.lbxc{display:inline-block;margin-top:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 14px;font:inherit;font-size:13.5px;font-weight:650;cursor:pointer}.lbx{border:0;padding:0;background:rgba(5,10,20,.9);max-width:100vw;max-height:100vh;width:100vw;height:100vh;overflow:hidden}.lbx::backdrop{background:rgba(5,10,20,.92)}.lbx[open]{display:flex;align-items:center;justify-content:center}.lbx img{max-width:94vw;max-height:84vh;object-fit:contain;border-radius:8px}.lbx button{position:fixed;width:48px;height:48px;border-radius:50%;border:0;background:rgba(255,255,255,.92);color:#0b1b2b;font-size:26px;line-height:1;cursor:pointer}.lbxp{left:12px;top:50%;transform:translateY(-50%)}.lbxq{right:12px;top:50%;transform:translateY(-50%)}.lbxx{right:12px;top:12px}.lbxn{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;color:#fff;background:#0b1b2b;border-radius:999px;padding:4px 12px;font-size:14px;margin:0}.sharebar .favgo{font-weight:700}.lgal{list-style:none;display:flex;gap:8px;overflow-x:auto;padding:0;margin:10px 0 0;scroll-snap-type:x mandatory}.lgal li{flex:0 0 auto;scroll-snap-align:start}.lgal img{width:160px;height:107px;object-fit:cover;border-radius:8px;display:block;background:var(--sunk2)}.lgal a:focus-visible{outline:3px solid var(--focus,#1e6bc9);outline-offset:2px;border-radius:8px}@media print{.lgal{display:none}}.lphoto{width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;object-position:center 40%;border-radius:var(--r);background:var(--sunk2)}
.tile .tb{padding:12px 13px 14px}
.tile .tn{font-weight:650;font-size:15px;line-height:1.3;margin:0 0 4px}
.tile .tn a{text-decoration:none;color:var(--ink)}
.tile .tn a:hover{color:var(--s1d)}
.tile .tl{font-size:13px;color:var(--muted);margin:0 0 8px}
.tile .tp{font-weight:700;font-size:16px}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px 18px;margin:0 0 14px}
.kv .k{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.kv .v{font-size:15px;font-weight:600}
.kv .kvw{grid-column:span 2}.kv .kvw .v{font-weight:500}
@media(max-width:360px){.kv .kvw{grid-column:auto}}
.chip{display:inline-block;font-size:12px;padding:3px 9px;border-radius:999px;background:var(--sunk);border:1px solid var(--line);color:var(--ink2);margin:0 5px 5px 0}
.chip.ok{background:#eafaea;border-color:#bfe8bf;color:#136a13}
.chip.warn{background:#fff6e0;border-color:#f3dba4;color:#7a5600}
.chip.crit{background:#fdeaea;border-color:#f3c0c0;color:#8d2020}
.btn{display:inline-block;background:var(--s1);color:#fff;text-decoration:none;font-weight:600;padding:11px 18px;border-radius:11px;border:1px solid var(--s1d)}
.btn:hover{background:var(--s1d);color:#fff}
.btn.ghost{background:var(--surface);color:var(--ink);border-color:var(--line2)}
.btn.ghost:hover{background:var(--sunk);color:var(--ink)}
table{border-collapse:collapse;width:100%;font-size:14px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
th,td{text-align:left;padding:9px 11px;border-bottom:1px solid var(--line)}
th{background:var(--sunk);font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--ink2)}
tr:last-child td{border-bottom:0}
.tbl{overflow-x:auto}
ul.plain{list-style:none;padding:0;margin:0 0 12px}
ul.plain li{padding:5px 0;border-bottom:1px solid var(--line)}
ul.cols{columns:2;column-gap:28px;padding-left:18px}
.spread{display:grid;gap:6px;margin:4px 0 10px;max-width:640px}.sp-row{display:grid;grid-template-columns:minmax(150px,210px) 1fr 34px;align-items:center;gap:10px;font-size:14px}.sp-zero{color:var(--muted)}.sp-bar{height:12px;background:var(--sunk);border-radius:999px;overflow:hidden}.sp-bar span{display:block;height:100%;background:linear-gradient(90deg,var(--s1),#4fa0f0);border-radius:999px}.sp-n{text-align:right;font-variant-numeric:tabular-nums;font-weight:650}
@media(max-width:520px){.sp-row{grid-template-columns:1fr 30px;row-gap:2px}.sp-bar{grid-column:1/-1;grid-row:2}}
.places{list-style:none;display:flex;flex-wrap:wrap;gap:6px;padding:0;margin:0 0 12px}.places li{font-size:14px;padding:4px 11px;border-radius:999px;background:var(--surface);border:1px solid var(--line2)}.places li span{display:inline-block;min-width:18px;margin-left:3px;padding:0 6px;border-radius:999px;background:var(--sunk);font-size:12px;font-weight:650;text-align:center;font-variant-numeric:tabular-nums}
ul.facts{list-style:none;display:flex;flex-wrap:wrap;gap:7px;padding:0;margin:0 0 14px}ul.facts li{font-size:14px;padding:5px 12px 5px 10px;border-radius:10px;background:var(--surface);border:1px solid var(--line2)}ul.facts li::before{content:"\\2713";color:var(--good);font-weight:700;margin-right:6px}
footer.ft{background:var(--nav1);color:#cfd9e6;padding:30px 0;font-size:14px}
footer.ft a{color:#cfd9e6}
footer.ft .fh{color:#fff;font-size:13px;text-transform:uppercase;letter-spacing:.07em;margin:0 0 8px}
.ftgrid{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
.note{font-size:13px;color:var(--muted)}
.hero{display:grid;gap:20px;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:start}
.hero img{width:100%;border-radius:var(--r);border:1px solid var(--line);display:block}
@media(max-width:760px){.hero{grid-template-columns:1fr}ul.cols{columns:1}}
@media print{
header.nav,footer.ft,.btn,#map,.skip{display:none!important}
body{background:#fff;color:#000;font-size:11pt}
a{color:#000;text-decoration:none}
a[href^="http"]::after{content:" (" attr(href) ")";font-size:8pt;color:#555;word-break:break-all}
.card,.tile,table{box-shadow:none;border-color:#bbb;break-inside:avoid}
h1{font-size:19pt}h2{font-size:13pt;break-after:avoid}
.tbl{overflow:visible}
.grid{display:block}
.tile{page-break-inside:avoid;margin-bottom:8pt}
}
@media(prefers-color-scheme:dark){
:root:not([data-theme="light"]){--page:#14130f;--surface:#1c1b17;--sunk:#232219;--sunk2:#2b2a20;--ink:#f3f1e9;--ink2:#cfccc0;--muted:#a8a598;--line:rgba(243,241,233,.12);--line2:rgba(243,241,233,.2);--s1l:#1d3a5c}
:root:not([data-theme="light"]) body{background:var(--page);color:var(--ink)}
:root:not([data-theme="light"]) a{color:#8fc0f5}
}

/* ── added 22 November 2026 ──
   Accessibility, motion, touch targets, tables that survive a phone, and the
   small components the written pages needed. The muted colour above moved
   from #87857c to #6b6a62 because the old one was 3.3:1 against the page and
   the note text is where half the caveats live. */
:focus-visible{outline:3px solid var(--s1);outline-offset:2px;border-radius:4px}
:where(a,button,summary,input,select,textarea):focus:not(:focus-visible){outline:none}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
html{scroll-behavior:smooth}
:target{scroll-margin-top:16px}
h1,h2,h3,h4{text-wrap:balance}
p,li{text-wrap:pretty}
::selection{background:var(--s1l);color:var(--ink)}
a:visited{color:#6b4a8f}
footer.ft a:visited,header.nav a:visited{color:inherit}
.grid{content-visibility:auto;contain-intrinsic-size:auto 420px}
.crumbs{overflow-x:auto;white-space:nowrap;-webkit-overflow-scrolling:touch;scrollbar-width:none}
  /* The last crumb is the page's own title, and on a phone it is the longest
     thing in the trail and the one thing the reader already knows: the h1 is
     two lines below it. Dropping it stops the trail running off the screen
     and leaves a path that fits. It stays in the structured data either way. */
  .crumbs .here{display:none}
.crumbs::-webkit-scrollbar{display:none}
a{text-underline-offset:2px;text-decoration-thickness:1px}
hr{border:0;border-top:1px solid var(--line);margin:28px 0}
caption{text-align:left;font-size:13px;color:var(--muted);padding:0 0 8px}
tbody tr:nth-child(even) td{background:rgba(17,17,16,.016)}
thead th{position:sticky;top:0;z-index:1}
.tbl{max-width:100%}
details{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:0;margin:0 0 10px}
details>summary{cursor:pointer;padding:13px 15px;font-weight:600;list-style:none;min-height:44px;display:flex;align-items:center;gap:8px}
details>summary::-webkit-details-marker{display:none}
details>summary::before{content:"+";font-weight:700;color:var(--s1d);width:14px}
details[open]>summary::before{content:"−"}
details>div,details>p{padding:0 15px 14px;margin:0}
.btn,.btn.ghost{min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:7px}
.stat{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin:0 0 16px}
.stat>div{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:12px 13px}
.stat .k{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.stat .v{font-size:19px;font-weight:700;letter-spacing:-.01em}
.stat .s{font-size:12px;color:var(--muted)}
.meter{height:9px;border-radius:999px;background:var(--sunk2);overflow:hidden;margin:6px 0}
.meter>span{display:block;height:100%;background:linear-gradient(90deg,var(--s1),var(--s2))}
.bars{display:flex;align-items:flex-end;gap:4px;height:70px;margin:8px 0 4px}
.bars>div{flex:1;background:var(--s1l);border-radius:3px 3px 0 0;min-height:2px;position:relative}
.bars>div>b{position:absolute;inset:auto 0 -18px;font-size:10px;color:var(--muted);text-align:center;font-weight:500}
.jump{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 18px;font-size:13px}
.jump a{background:var(--sunk);border:1px solid var(--line);border-radius:999px;padding:6px 12px;text-decoration:none;color:var(--ink2)}
.jump a:hover{background:var(--sunk2);color:var(--ink)}
.totop{display:inline-block;margin-top:26px;font-size:13px;color:var(--muted)}
.ok-row{display:flex;flex-wrap:wrap;gap:9px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--line)}
.ok-row:last-child{border-bottom:0}
.ok-row b{flex:0 1 auto;min-width:0;color:var(--s1d)}
.ok-row span{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}
mark{background:#fdf2b8;color:inherit;padding:0 2px;border-radius:3px}
@media(max-width:620px){
  .wrap{padding:0 16px}
  .resp thead{position:absolute;left:-9999px}
  .resp tr{display:block;border:1px solid var(--line);border-radius:12px;margin:0 0 10px;background:var(--surface);overflow:hidden}
  .resp td{display:flex;justify-content:space-between;gap:14px;border-bottom:1px solid var(--line);padding:9px 12px}
  .resp td:last-child{border-bottom:0}
  .resp td::before{content:attr(data-l);font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);flex:0 0 42%}
  table{border:0}
}
@media print{
  .quote{border-left:3px solid #000}
  .jump,.totop,.crumbs{display:none!important}
  .stat>div{border:1px solid #bbb}
  details{border:0}details>summary::before{content:""}
  details:not([open])>div{display:block!important}
}
@media(prefers-color-scheme:dark){
  :root:not([data-theme="light"]) tbody tr:nth-child(even) td{background:rgba(243,241,233,.03)}
  :root:not([data-theme="light"]) mark{background:#4a4320;color:#f3f1e9}
  :root:not([data-theme="light"]) a:visited{color:#c3a6e6}
  /* --s1d is a dark blue and dark mode never redefined it, so every piece of
     text that used it sat at about 1.5:1 on the dark surface: 19 axe failures
     on /claim-check/ alone. It stays the button border and the hover fill, so
     it is not redefined; the places that used it as text get a light blue. */
  :root:not([data-theme="light"]) .ok-row b{color:#9cc8f8}
  :root:not([data-theme="light"]) details>summary::before{color:#9cc8f8}
  :root:not([data-theme="light"]) .tile .tn a:hover{color:#bcd9fa}
  :root:not([data-theme="light"]) .chip.ok{background:#12301a;border-color:#2a5a34;color:#9fe0ae}
  :root:not([data-theme="light"]) .chip.warn{background:#352a0c;border-color:#5f4c15;color:#f0cd78}
  :root:not([data-theme="light"]) .chip.crit{background:#3a1616;border-color:#6b2626;color:#f0a3a3}
  :root:not([data-theme="light"]) .bars>div{background:#1d3a5c}
  :root:not([data-theme="light"]) .meter{background:#2b2a20}
}
footer.ft .fh{margin:0 0 8px}

/* ── round 3, 22 November 2026 ──
   Contrast measured with axe on the built pages: footer notes were 2.97:1 on
   the navy, the primary button 4.41:1. Touch targets under 24px on every
   page. A sticky action bar and share control on listings, image first on
   phones, nav that scrolls instead of wrapping into three rows. */
.btn{background:#1d64b8;border-color:#174f92}
.btn:hover{background:#174f92}
footer.ft .note,footer.ft p{color:#c4d0de}
footer.ft a{display:inline-block;padding:4px 0;min-height:28px}
main p a,main li a,main td a{text-decoration:underline}
.crumbs a{display:inline-block;padding:6px 0}
.navlinks a{display:inline-flex;align-items:center;min-height:40px;padding:0 2px}
.jump a{min-height:36px;display:inline-flex;align-items:center}
@media(max-width:760px){
  .navrow{flex-wrap:nowrap;gap:12px}
  .navlinks{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;mask-image:linear-gradient(90deg,#000 85%,transparent);padding-right:24px}
  .navlinks::-webkit-scrollbar{display:none}
  .logo{flex:0 0 auto;font-size:16px}
  .hero{display:flex;flex-direction:column}
  .hero>div:last-child{order:-1;margin:0 -16px}
  .hero>div:last-child img{border-radius:0;border-left:0;border-right:0}
  .hero>div:last-child .note{padding:0 16px}
  .kv .v{word-break:break-word}
}
.price-local{display:block;font-size:13px;font-weight:500;color:var(--muted)}
.actionbar{position:sticky;bottom:0;z-index:5;display:none;gap:8px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:var(--surface);border-top:1px solid var(--line2);box-shadow:0 -6px 18px rgba(17,17,16,.08)}
.actionbar .btn{flex:1 1 0;min-width:0;padding:10px 12px;font-size:15px;white-space:nowrap}
/* The Spanish labels are longer than the English ones, and a nowrap flex item
   does not shrink below its text, so /es/casa/ pages scrolled sideways at
   320 px while the English page did not. Found by the crawl, 23 Nov 2026. */
@media(max-width:400px){.actionbar{padding-left:10px;padding-right:10px;gap:6px}.actionbar .btn{padding:10px 8px;font-size:14px;white-space:normal}.actionbar .ab-price{font-size:14px}}
.langsw{flex:0 0 auto;font-size:13px;font-weight:700;border:1px solid rgba(255,255,255,.35);border-radius:8px;padding:6px 9px;min-height:36px;display:inline-flex;align-items:center}
.calcrow{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 10px}.calcrow label{font-size:13px;color:var(--ink2);display:flex;flex-direction:column;gap:4px}.calcrow input{width:110px;padding:9px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)}
.fbar{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:0 0 12px}.fbar button{font:inherit;font-size:13px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 12px;min-height:36px;cursor:pointer}.fbar button[aria-pressed=true]{background:var(--ink);color:var(--page)}.fbar .fcount{font-size:13px;color:var(--muted);margin-left:4px}
.chero{margin:0 0 14px}.chero img{width:100%;height:clamp(160px,30vw,320px);object-fit:cover;border-radius:var(--r);display:block;background:var(--sunk2)}.chero figcaption{margin-top:6px}
.printonly{display:none}@media print{.printonly{display:block;font-size:9pt;color:#555}.chero img{height:180px}.noprint,.calc,.sharebar,.actionbar,.fbar,.langsw,.lastchk+.btn{display:none!important}.lphoto{max-height:9cm}h2,h3{break-after:avoid}.kv>div,.stat>div,li{break-inside:avoid}a[href^="http"]:after{content:""}}
.pricehead{font-size:22px;margin:0 0 10px}.pricehead .note{font-size:14px}
.actionbar .ab-price{flex:0 0 auto;align-self:center;font-weight:700;font-size:15px}
@media(max-width:760px){.actionbar{display:flex}}
.sharebar{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
.sharebar button,.sharebar a{font:inherit;font-size:14px;background:var(--surface);color:var(--ink);border:1px solid var(--line2);border-radius:999px;padding:7px 12px;min-height:40px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.sharebar button:hover,.sharebar a:hover{background:var(--sunk)}
.sharebar [hidden]{display:none}
.sharebar .shmore{position:relative;margin:0 0 0 auto;padding:0;border:0;display:flex}
.sharebar .shmore>summary{list-style:none;font:inherit;font-size:14px;font-weight:600;background:var(--surface);color:var(--ink);border:1px solid var(--line2);border-radius:999px;padding:7px 14px;min-height:40px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.sharebar .shmore>summary::-webkit-details-marker{display:none}
.sharebar .shmore>summary::before{content:none!important;display:none!important}
.sharebar .shmore[open]>summary{background:var(--sunk)}
.sharebar .shmore>summary::after{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .15s}
.sharebar .shmore[open]>summary::after{transform:translateY(2px) rotate(-135deg)}
.sharebar .shmore>summary:hover{background:var(--sunk)}
.sharebar .shmore>summary:focus-visible{outline:3px solid var(--focus,#1e6bc9);outline-offset:2px}
.sharebar .shmore>div{position:absolute;right:0;top:calc(100% + 6px);z-index:30;display:flex;flex-direction:column;gap:6px;min-width:168px;padding:8px;background:var(--surface);border:1px solid var(--line2);border-radius:14px;box-shadow:0 10px 30px rgba(5,15,30,.18)}
.sharebar .shmore>div a,.sharebar .shmore>div button{justify-content:flex-start;width:100%}
.toast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:var(--ink);color:var(--page);padding:9px 16px;border-radius:999px;font-size:14px;z-index:20;opacity:0;transition:opacity .2s;pointer-events:none}
.toast.on{opacity:1}
.tile .tp .note{display:block;font-weight:500}
.tile img{transition:transform .25s}
.tile:hover img{transform:scale(1.02)}
.tile picture{display:block;overflow:hidden}
.tile .badge-new{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:#eafaea;color:#136a13;border:1px solid #bfe8bf;border-radius:6px;padding:1px 6px;margin:0 0 6px}
.lastchk{font-size:13px;color:var(--muted);margin:-4px 0 12px}
.factsrc{font-size:12px;color:var(--muted)}
.empty{padding:28px;text-align:center;background:var(--sunk);border-radius:var(--r)}
table.sortable th{cursor:pointer;user-select:none}
table.sortable th[aria-sort="ascending"]::after{content:" ▲";font-size:9px}
table.sortable th[aria-sort="descending"]::after{content:" ▼";font-size:9px}
img{max-width:100%;height:auto}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:root{color-scheme:light dark}
@media(prefers-color-scheme:dark){
  :root:not([data-theme="light"]) .tile .badge-new{background:#12301a;border-color:#2a5a34;color:#9fe0ae}
  :root:not([data-theme="light"]) .actionbar{box-shadow:0 -6px 18px rgba(0,0,0,.4)}
}
@media print{.actionbar,.sharebar,.toast{display:none!important}}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) a.btn:not(.ghost){color:#fff}:root:not([data-theme="light"]) a.btn.ghost{color:var(--ink)}}
/* Continuous round, 23 Nov: the static pages catch up with the app. The same
   sun-over-waves mark as the search, and grid tiles that say size and price per
   square metre on the photo, lift on hover and show a focus ring for keyboards. */
.logo{display:inline-flex;align-items:center;gap:9px}
.logo .mk{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9px;background:linear-gradient(150deg,#0d366b,#2a78d6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16),0 2px 6px rgba(0,0,0,.25);flex:0 0 auto}
.logo .lt{color:#fff}.logo .lt span{color:#8fc0f5}
.tile{transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.tile:hover{transform:translateY(-2px)}
.tile:focus-within{outline:3px solid #1e6bc9;outline-offset:2px}
.tile:focus-within a:focus{outline:none}
.tile>a{position:relative;display:block}
.tile .ovs{position:absolute;left:8px;bottom:8px;right:8px;display:flex;flex-wrap:wrap;gap:5px;pointer-events:none}
.tile .ov{font-size:11.5px;font-weight:650;line-height:1;padding:5px 8px;border-radius:999px;background:rgba(255,255,255,.94);color:#14130f;box-shadow:0 1px 3px rgba(0,0,0,.18);font-variant-numeric:tabular-nums}
.tile .ov.ovw{background:#fff6e0;color:#6b4a00}
.tile .ts{font-size:13px;color:var(--ink2);margin:-4px 0 8px;font-variant-numeric:tabular-nums}
.tile .tp{font-variant-numeric:tabular-nums}
@media(prefers-reduced-motion:reduce){.tile,.tile img{transition:none}.tile:hover{transform:none}.tile:hover img{transform:none}}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .tile:hover{border-color:rgba(255,255,255,.22)}:root:not([data-theme="light"]) .tile:focus-within{outline-color:#8fc0f5}}
.fbar .fsort{margin-left:auto;font-size:13px;color:var(--ink2);display:inline-flex;align-items:center;gap:6px}.fbar .fsort select{font:inherit;font-size:13px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 10px;min-height:36px}
@media(max-width:360px){.logo .lt{font-size:15px}.logo{gap:7px}}
`.trim();

/* Nearest airport with scheduled flights, and the nearest large one, measured
   in a straight line from the listing's pin. OurAirports, public domain. The
   road distance is longer; we say so wherever this is shown. */
const AIRPORTS = (() => { try { return JSON.parse(fs.readFileSync(new URL("../src/airports.json", import.meta.url), "utf8")).a; } catch { return []; } })();
const hav = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
export function airportsNear(cc) {
  if (!cc || !AIRPORTS.length) return null;
  let near = null, hub = null;
  for (const [iata, name, city, lat, lon, big] of AIRPORTS) {
    const km = hav(cc.lat, cc.lon, lat, lon);
    if (!near || km < near.km) near = { iata, name, city, km };
    if (big && (!hub || km < hub.km)) hub = { iata, name, city, km };
  }
  if (near) near.km = Math.round(near.km); if (hub) hub.km = Math.round(hub.km);
  return { near, hub: hub && near && hub.iata !== near.iata ? hub : null };
}

/* A small satellite picture centred on the listing's pin: a 3x3 block of Esri
   World Imagery tiles (the same imagery the /map/ page uses, credited the same
   way), cropped to the pin, with a marker. Plain <img>, lazy, no script. */
export function satView(cc, label, credit = "Imagery © Esri, Maxar, Earthstar Geographics") {
  if (!cc || typeof cc.lat !== "number" || typeof cc.lon !== "number") return "";
  const z = 16, n = 2 ** z, lat = Math.max(-85, Math.min(85, cc.lat));
  const xf = (cc.lon + 180) / 360 * n;
  const yf = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  const tx = Math.floor(xf), ty = Math.floor(yf), px = (xf - tx) * 256, py = (yf - ty) * 256;
  const W = 360, Hh = 240, ox = W / 2 - (256 + px), oy = Hh / 2 - (256 + py);
  let tiles = "";
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = ((tx + dx) % n + n) % n, y = ty + dy;
    tiles += `<img src="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}" alt="" width="256" height="256" loading="lazy" decoding="async" style="position:absolute;left:calc(50% + ${Math.round(-(256 + px) + (dx + 1) * 256)}px);top:${Math.round(oy + (dy + 1) * 256)}px;max-width:none">`;
  }
  return `<figure class="satv" style="margin:12px 0"><div role="img" aria-label="${esc(label)}" style="position:relative;width:100%;max-width:${W}px;height:${Hh}px;overflow:hidden;border-radius:var(--r);background:var(--sunk2)">${tiles}<span aria-hidden="true" style="position:absolute;left:calc(50% - 9px);top:${Hh / 2 - 9}px;width:18px;height:18px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px #e4572e"></span></div><figcaption class="note">${esc(credit)}</figcaption></figure>`;
}

/* Pin-to-coast distance per listing, written by scripts/coastline.py index
   (Natural Earth 1:10m coastline, so a sanity check, not a survey). */
const COAST_KM = (() => { try { return JSON.parse(fs.readFileSync(new URL("../data/coast_km.json", import.meta.url), "utf8")); } catch { return {}; } })();
export const coastKm = id => (id in COAST_KM ? COAST_KM[id] : undefined);

/* The big photograph at the top of a listing page is the page's largest
   paint, and it was always the full file (up to 1,200 px) even on a phone
   that draws it 340 px wide. Every listing also has the @480 variant the
   cards use, so the page now offers both and lets the browser pick. The
   sizes follow the layout: the column is the full width up to 799 px and
   at most 478 px beside the facts from 800 px up. The
   width of the full file is read from its own WebP header, because the
   photographs range from 525 to 1,200 px and a srcset that lies about a
   width makes the browser pick the wrong one. Files narrower than 600 px
   gain nothing from the small variant and keep a plain src. */
const PUB = new URL("../public/", import.meta.url);
const WIDTHS = new Map();
export function webpWidth(rel) {
  if (WIDTHS.has(rel)) return WIDTHS.get(rel);
  let w = null;
  try {
    const fd = fs.openSync(new URL(rel, PUB), "r"), b = Buffer.alloc(30);
    fs.readSync(fd, b, 0, 30, 0); fs.closeSync(fd);
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const k = b.toString("ascii", 12, 16);
      if (k === "VP8 ") w = b.readUInt16LE(26) & 0x3fff;
      else if (k === "VP8L") w = 1 + (((b[22] & 0x3f) << 8) | b[21]);
      else if (k === "VP8X") w = 1 + b.readUIntLE(24, 3);
    }
  } catch (e) { w = null; }
  WIDTHS.set(rel, w);
  return w;
}
export function heroSrcset(rel) {
  const w = webpWidth(rel), small = String(rel).replace(/\.webp$/, "@480.webp");
  if (!w || w < 600 || small === rel || !fs.existsSync(new URL(small, PUB))) return "";
  return ` srcset="/${small} 480w, /${rel} ${w}w" sizes="(max-width: 599px) calc(100vw - 32px), (max-width: 799px) 100vw, 480px"`;
}

/* The photograph that leads a country or coast page. It used to be the
   cheapest listing's main photo, which on many pages was a kitchen, a
   bedroom or a watermarked render: the first thing a visitor from a search
   saw was not the sea. data/sea-photos.json is our own reading, by eye, of
   every main photo; the lead is now the cheapest listing whose photo shows
   the sea (a live advert first), and the caption says which rule picked it.
   Nothing about which homes are listed, or their order, depends on it. */
const SEA = (() => { try { return JSON.parse(fs.readFileSync(new URL("../data/sea-photos.json", import.meta.url), "utf8")); } catch { return { sea: [], watermarked: [] }; } })();
const SEA_IDS = new Set(SEA.sea || []);
export const seaPhotoData = () => SEA;
export const seaPhoto = p => SEA_IDS.has(p.id);
const SEA_GAL = SEA.sea_gallery || {};
const PADDED = new Set(SEA.padded || []);
export function leadPhoto(list) {
  const byPrice = list.slice().sort((a, b) => a.usd - b.usd);
  const cheapest = byPrice[0];
  /* Rightmove listings are not chosen to lead a page while the decision on
     that source is open; bars baked into a file look broken at full width. */
  const ok = p => SEA_IDS.has(p.id) && !PADDED.has(p.id) && !/rightmove/i.test(p.src || "");
  let pick = byPrice.find(p => ok(p) && !p.down) || byPrice.find(ok);
  if (pick) return { p: pick, img: pick.img, cheapest: pick === cheapest, sea: true };
  /* no main photo on the page shows the sea: one of the listing's other
     photographs may, and that is still the seller's own picture */
  pick = byPrice.find(p => SEA_GAL[p.id] && (p.gal || []).includes(SEA_GAL[p.id]) && !/rightmove/i.test(p.src || ""));
  if (pick) return { p: pick, img: SEA_GAL[pick.id], cheapest: pick === cheapest, sea: true };
  const plain = byPrice.find(p => !/rightmove/i.test(p.src || "")) || cheapest;
  return { p: plain, img: plain.img, cheapest: plain === cheapest, sea: false };
}
/* The lead is drawn the full width of the column (at most 1,048 px) and
   320 px high, so a phone gets the @480 variant and a desktop the full file. */
export function leadFigure(img, alt, caption) {
  const w = webpWidth(img), small = String(img).replace(/\.webp$/, "@480.webp");
  const ss = w && w >= 600 && small !== img && fs.existsSync(new URL(small, PUB)) ? ` srcset="/${small} 480w, /${img} ${w}w" sizes="(max-width: 1111px) calc(100vw - 32px), 1048px"` : "";
  return `<figure class="chero"><img src="/${img}"${ss} alt="${alt}" width="1080" height="360" fetchpriority="high" decoding="async"><figcaption class="note">${caption}</figcaption></figure>`;
}
