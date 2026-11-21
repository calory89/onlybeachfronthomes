/* Shared helpers for the static page generator. */
export const esc = s => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export const slug = s => String(s == null ? "" : s)
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);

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
:root{--page:#f7f6f3;--surface:#fff;--sunk:#f0efeb;--sunk2:#e7e5df;--ink:#111110;--ink2:#4d4c46;--muted:#87857c;--line:rgba(17,17,16,.09);--line2:rgba(17,17,16,.15);--s1:#2a78d6;--s1d:#184f95;--s1l:#cde2fb;--s2:#eb6834;--good:#0ca30c;--warn:#fab219;--crit:#d03b3b;--nav1:#08213f;--nav2:#0d366b;--r:14px;--sh1:0 1px 2px rgba(17,17,16,.05);--sh2:0 1px 2px rgba(17,17,16,.05),0 8px 24px rgba(17,17,16,.07)}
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
.tile img{width:100%;aspect-ratio:3/2;object-fit:cover;display:block;background:var(--sunk2)}
.tile .tb{padding:12px 13px 14px}
.tile .tn{font-weight:650;font-size:15px;line-height:1.3;margin:0 0 4px}
.tile .tn a{text-decoration:none;color:var(--ink)}
.tile .tn a:hover{color:var(--s1d)}
.tile .tl{font-size:13px;color:var(--muted);margin:0 0 8px}
.tile .tp{font-weight:700;font-size:16px}
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px 18px;margin:0 0 14px}
.kv .k{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.kv .v{font-size:15px;font-weight:600}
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
footer.ft{background:var(--nav1);color:#cfd9e6;padding:30px 0;font-size:14px}
footer.ft a{color:#cfd9e6}
footer.ft h4{color:#fff;font-size:13px;text-transform:uppercase;letter-spacing:.07em;margin:0 0 8px}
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
:root:not([data-theme="light"]){--page:#14130f;--surface:#1c1b17;--sunk:#232219;--sunk2:#2b2a20;--ink:#f3f1e9;--ink2:#cfccc0;--muted:#9c998c;--line:rgba(243,241,233,.12);--line2:rgba(243,241,233,.2);--s1l:#1d3a5c}
:root:not([data-theme="light"]) body{background:var(--page);color:var(--ink)}
:root:not([data-theme="light"]) a{color:#8fc0f5}
}
`.trim();
