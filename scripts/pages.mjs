/* Generates every static page on the site from src/data.js.
   Until 22 November 2026 the whole marketplace lived at one URL, with the
   listings behind #/home/<id>. A hash is not a page: Google saw one page for
   165 listings. This file turns the inventory into real, indexable pages. */
import fs from "node:fs";
import path from "node:path";
import {
  esc, slug, money, OWN, TYPES, BANDS, bandOf, typeOf,
  listingPath, countryPath, regionPath, bandPath, typePath,
  SITE, BRAND, CSS, airportsNear , median, spreadHtml, placesHtml, heroSrcset, leadPhoto, leadFigure,
} from "./lib.mjs";
import { esCountryPath, esRegionPath, esBandPath, esTypePath, esListingPath } from "./i18n.mjs";
import { countryAlts } from "./defr.mjs";
import { subsetsOf, subStats, enSubPath, esSubPath, BAND_SHORT, fitTitle, TYPE_CHECK } from "./subpages.mjs";

/* ─────────── page shell ─────────── */
/* exported at the bottom of the file for the Spanish generator */

const NAV = [
  ["/", "Search"],
  ["/map/", "Map"],
  ["/countries/", "Countries"],
  ["/costs/", "Buying costs"],
  ["/ownership/", "Who can own"],
  ["/beachfront-criteria/", "Our criterion"],
  ["/glossary/", "The words"],
];

let STAMP = "";
const COASTS = [
    ["Costa del Sol", "Spain", /estepona|marbella|mijas|benalm|fuengirola|manilva|casares|duquesa|san pedro de alc|sotogrande|torreguadiaro|calahonda|riviera del sol|elviria|torrequebrada|cancelada|monteros/i],
    ["Costa Blanca", "Spain", /torrevieja|orihuela|la mata|villajoyosa|benidorm|denia|j[aá]vea|altea|calpe|guardamar|pilar de la horadada|alicante/i],
    ["Mallorca", "Spain", /mallorca|majorca/i],
    ["Corfu", "Greece", /corfu/i],
    ["Crete", "Greece", /crete|kriti/i],
    ["The Cyclades", "Greece", /paros|santorini|syros|mykonos|naxos|cyclades/i],
    ["Sardinia", "Italy", /sardinia|sardegna/i],
    ["Sicily", "Italy", /sicily|sicilia/i],
    ["The Algarve", "Portugal", /algarve|faro|vilamoura|quarteira|lagos|albufeira|loul[eé]|dunas douradas/i],
    ["Bay of Kotor", "Montenegro", /kotor|tivat|lepetane|dobrota|herceg novi|đenovi|djenovi|lu[sš]tica|kostanjica/i],
    ["Budva Riviera", "Montenegro", /budva|be[cč]i[cć]i|rafailovi/i],
    ["Paphos coast", "Cyprus", /paphos|peyia|coral bay|kissonerga|chlorakas|polis/i],
    ["Ayia Napa and Protaras", "Cyprus", /ayia napa|agia napa|protaras|ayia triada|agia triada|ayia thekla/i],
    ["Limassol", "Cyprus", /limassol|agios tychonas|parekklisia/i],
    ["Koh Samui", "Thailand", /samui/i],
    ["Phuket and Phang Nga", "Thailand", /phuket|phang ?nga|natai|panwa/i],
    ["Sal", "Cape Verde", /\bsal\b|santa maria/i],
    ["Barbados West Coast", "Barbados", /st james|st peter|paynes bay|holetown|speightstown|carlton|weston|westmoreland|prospect|fitts|mount standfast/i],
    ["Barbados South Coast", "Barbados", /christ ?church|worthing|oistins|maxwell|dover|st lawrence/i],
    ["Hurghada", "Egypt", /hurghada/i],
    ["Sunny Beach and Nessebar", "Bulgaria", /sunny beach|nessebar|nesebar|sveti vlas|ravda|elenite|aheloy/i],
    ["Cabarete", "Dominican Republic", /cabarete/i],
    ["Punta Cana and Cap Cana", "Dominican Republic", /punta cana|cap cana|b[aá]varo|juanillo|los corales/i],
    /* added 23 Nov (round 4): every one of these already holds at least three
       verified homes whose own address names a town on it */
    ["Obzor and Byala", "Bulgaria", /obzor|byala|shkorpilovtsi|irakli/i],
    ["Pomorie", "Bulgaria", /pomorie/i],
    ["Sozopol and the south coast", "Bulgaria", /sozopol|primorsko|tsarevo|kiten|lozenets|chernomorets|sinemorets|ahtopol/i],
    ["Balchik and Kavarna", "Bulgaria", /balchik|kavarna|albena|kranevo|tyulenovo/i],
    ["Varna and Golden Sands", "Bulgaria", /\bvarna|golden sands|zlatni|sveti konstantin|st\.? constantine/i],
    ["Mamaia and Navodari", "Romania", /mamaia|n[aă]vodari/i],
    ["Costinesti", "Romania", /costine[sș]ti/i],
    ["West Pomeranian coast", "Poland", /zachodniopomorskie/i],
    ["Gdansk Pomerania coast", "Poland", /(^|[^o])pomorskie/i],
    ["Calabria", "Italy", /calabria/i],
    ["Abruzzo", "Italy", /abruzzo/i],
    ["The Peloponnese", "Greece", /peloponnese|argolis|corinthia|messinia/i],
    ["Madeira", "Portugal", /madeira/i],
    ["Palawan", "Philippines", /palawan/i],
    ["Pattaya and Rayong", "Thailand", /pattaya|jomtien|sattahip|bang saray|rayong/i],
    ["Hua Hin and Cha-am", "Thailand", /hua hin|cha-am/i],
    ["Coronado and Rio Hato", "Panama", /coronado|r[ií]o hato|gorgona|chame|farall[oó]n/i],
    ["The French Riviera", "France", /\bvar\b|alpes-maritimes/i],
    /* added 23 Nov (continuous round 17:00): Vera Playa and Roquetas de Mar */
    ["Costa de Almería", "Spain", /almer[ií]a/i],
  ];
const COAST_ES = { "Costa del Sol": "Costa del Sol", "Costa Blanca": "Costa Blanca", "Mallorca": "Mallorca", "Corfu": "Corfú", "Crete": "Creta", "The Cyclades": "Las Cícladas", "Sardinia": "Cerdeña", "Sicily": "Sicilia", "The Algarve": "El Algarve", "Bay of Kotor": "Bahía de Kotor", "Budva Riviera": "Riviera de Budva", "Paphos coast": "Costa de Pafos", "Ayia Napa and Protaras": "Ayia Napa y Protaras", "Limassol": "Limasol", "Koh Samui": "Koh Samui", "Phuket and Phang Nga": "Phuket y Phang Nga", "Sal": "Isla de Sal", "Barbados West Coast": "Costa oeste de Barbados", "Barbados South Coast": "Costa sur de Barbados", "Hurghada": "Hurgada", "Sunny Beach and Nessebar": "Sunny Beach y Nesebar", "Cabarete": "Cabarete", "Punta Cana and Cap Cana": "Punta Cana y Cap Cana", "Obzor and Byala": "Obzor y Byala", "Pomorie": "Pomorie", "Sozopol and the south coast": "Sozopol y la costa sur", "Balchik and Kavarna": "Balchik y Kavarna", "Varna and Golden Sands": "Varna y Golden Sands", "Mamaia and Navodari": "Mamaia y Navodari", "Costinesti": "Costinesti", "West Pomeranian coast": "Costa de Pomerania Occidental", "Gdansk Pomerania coast": "Costa de Pomerania (Gdansk)", "Calabria": "Calabria", "Abruzzo": "Abruzos", "The Peloponnese": "Peloponeso", "Madeira": "Madeira", "Palawan": "Palawan", "Pattaya and Rayong": "Pattaya y Rayong", "Hua Hin and Cha-am": "Hua Hin y Cha-am", "Coronado and Rio Hato": "Coronado y Río Hato", "The French Riviera": "Costa Azul", "Costa de Almería": "Costa de Almería" };
const coastPath = n => `/coast/${slug(n)}/`;
const coastPathEs = n => `/es/costa/${slug(COAST_ES[n] || n)}/`;
const coastsFor = (inv, country) => COASTS.filter(([n, c, rx]) => c === country && inv.filter(p => p.country === c && rx.test(p.loc + " " + p.name)).length >= 3).map(x => x[0]);
function layout({ title, desc, canonical, body, jsonld = [], crumbs = [], image, noindex = false, alt = [], lang = "en", nav = NAV, footer, preload }) {
  const og = image ? (image.startsWith("http") ? image : SITE + image) : SITE + "/img/social.jpg";
  const alternates = alt.length
    ? alt.map(a => `<link rel="alternate" hreflang="${a.lang}" href="${esc(SITE + a.href)}">`).join("\n") + "\n"
    : "";
  /* Google shows about 60 characters of a title and 155 to 160 of a
     description. 622 titles and 641 descriptions ran past that on 23 November,
     so the brand suffix gives way first, and a long description is cut at a
     word, never in the middle of one. Social cards keep the full text. */
  const SUFFIX = " | " + BRAND;
  /* SEO layer, applied to every page any generator writes (present and
     future): titles fit in 60, descriptions sit between 70 and 160, every
     indexable page carries JSON-LD (a WebPage at least) and a BreadcrumbList
     when it has crumbs, and og:locale follows the page language. */
  /* What a street is called, in the languages this index publishes in. */
  const STREET = /^(rua|avenida|avinguda|alameda|travessa|pra[c\u00e7]eta|largo|estrada|calle|carrer|paseo|plaza|avenue|street|road|via|viale|piazza|corso|strada|soseaua|bulevardul|str\.|bd\.|aleja|ulica|ul\.)\b/i;
  const serpTitle = (() => {
    let t = title.length > 60 && title.endsWith(SUFFIX) ? title.slice(0, -SUFFIX.length) : title;
    if (t.length <= 60) return t;
    t = t.replace(/^Beachfront property for sale in /, "Beachfront homes in ").replace(/^Beachfront property /, "Beachfront ").replace(/ \(\d+ listings\)/, "").replace(/^Primera línea de playa en venta en /, "Primera línea en ").replace(/^Casas en primera línea de playa en /, "Primera línea en ").replace(/ en primera línea de playa/, " en primera línea");
    if (t.length <= 60) return t;
    /* a listing title ending "…: 94.975 USD en Cabo Verde" can lose the
       country (it is in the breadcrumb, the URL and the description) */
    t = t.replace(/(\d[\d.,]* ?(?:USD|\$|€|EUR)) en [^:,|]+$/, "$1");
    if (t.length <= 60) return t;
    /* Over 70 and still whole: every page on this site is beachfront, so the
       words that say so are the cheapest to lose in a title (they stay in the
       h1). The Spanish side already does the same with "en primera línea".
       Only past 70, so titles that fit are left exactly as they were. */
    if (t.length > 70) t = t.replace(/ on the (?:first line|front row|frontline)(?=,)/i, "").replace(/ with front-line beach access(?=,)/i, "").replace(/(\w) beachfront (house|villa|apartment)/i, "$1 $2").replace(/^(.{20,}?), south coast near /, "$1, near ");
    /* Past this point a title is not cut: cutting turned distinct listings
       into identical titles (same building, same street). Google shows the
       first ~60 characters, so names are written with the distinctive part first. */
    /* Last resort, and the one that matters for a listing: the title reads
       "name, place, street, $price" and the figure at the end is the part a
       searcher is looking for. Google shows about sixty characters, so the
       figure was the first thing it cut. Keep the start of the name and the
       figure, and drop the middle of it. */
    if (t.length > 60) {
      const parts = t.split(", ");
      /* The part before the figure is the one that tells two listings apart:
         "Navodari (56 m2)" against "Navodari (54 m2)". Dropping it to make
         room gave two different homes the same title, which the duplicate
         check refused, and rightly. So the middle goes and the ends stay. */
      if (parts.length > 3) {
        const out = [parts[0], parts[parts.length - 2], parts[parts.length - 1]].join(", ");
        if (out.length < t.length) t = out;
      } else if (parts.length === 3 && STREET.test(parts[1])) {
        /* three parts, and the middle one is a street: "4-bedroom maisonette
           on the first line, Rua Simplicio dos Passos Gouveia, Sao Martinho:
           1.697.250 USD". The street is in the h1, the breadcrumb and the
           URL; what a reader scanning results needs is the town and the
           figure. The test matters: where the middle is "Navodari (60 m2)" it
           is the only thing telling that listing from the one next door, and
           dropping it gave two of them the same title. */
        const out = [parts[0], parts[2]].join(", ");
        if (out.length < t.length) t = out;
      }
      /* Still too long, and the long part is the description at the front:
         "Apartamento esquinero de 2 dormitorios en planta 19, comunidad Bahia
         en primera linea, Nueva Gorgona: 325.000 USD". Shorten the front, word
         by word, and keep the place and the figure, which are both what the
         reader is looking for and what tells two listings apart. */
      const again = t.split(", ");
      if (t.length > 66 && again.length > 1) {
        const rest = ", " + again.slice(1).join(", ");
        let head = again[0];
        while (head.length > 24 && (head.length + rest.length) > 66) {
          const cut = head.replace(/\s+\S+$/, "");
          if (cut === head) break;
          head = cut;
        }
        if (head.length >= 24 && head.length < again[0].length) t = head + rest;
      }
    }
    return t;
  })();
  const serpDesc = (() => {
    if (desc && desc.length < 70) desc = desc.replace(/\s*$/, "") + ({ es: " Primera línea verificada, con la cita del vendedor.", de: " Geprüfte erste Strandlinie, mit dem Zitat des Verkäufers.", fr: " Première ligne vérifiée, avec la citation du vendeur." }[lang] || " Verified beachfront, quoted from the seller's own listing.");
    if (!desc || desc.length <= 160) return desc;
    const head = desc.slice(0, 158), stop = head.lastIndexOf(". ");
    if (stop >= 100) return head.slice(0, stop + 1);
    return head.slice(0, 157).replace(/[\s,;:.\u2013-]+\S*$/, "").replace(/[\s,;:]+$/, "") + "\u2026";
  })();
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(serpTitle)}</title>
<meta name="description" content="${esc(serpDesc)}">
<link rel="canonical" href="${esc(SITE + canonical)}">
${alternates}
${noindex ? '<meta name="robots" content="noindex,follow">\n' : '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">\n'}<meta name="theme-color" content="#f7f6f3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14130f" media="(prefers-color-scheme: dark)">
<meta name="format-detection" content="telephone=no">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2308213f'/%3E%3Cpath d='M0 21h32v11H0z' fill='%23e8d9a8'/%3E%3Cpath d='M0 19c4 0 4 2 8 2s4-2 8-2 4 2 8 2 4-2 8-2v2c-4 0-4 2-8 2s-4-2-8-2-4 2-8 2-4-2-8-2z' fill='%232a78d6'/%3E%3C/svg%3E">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:url" content="${esc(SITE + canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(og)}">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:image:alt" content="${esc(title)}">
${(() => { const L = { en: "en_GB", es: "es_ES", de: "de_DE", fr: "fr_FR" }; const others = alt.map(a => L[a.lang]).filter(x => x && x !== L[lang]); return `<meta property="og:locale" content="${L[lang] || "en_GB"}">` + [...new Set(others.length ? others : [lang === "es" ? "en_GB" : "es_ES"])].map(x => `\n<meta property="og:locale:alternate" content="${x}">`).join(""); })()}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(og)}">
<link rel="preconnect" href="https://www.googletagmanager.com" crossorigin>
<link rel="dns-prefetch" href="https://www.clarity.ms">
<link rel="stylesheet" href="/site.css">
${preload ? `<link rel="preload" as="image" href="${esc(preload)}" fetchpriority="high">\n` : ""}<link rel="manifest" href="/site.webmanifest">
<link rel="alternate" type="application/rss+xml" title="New beachfront listings" href="/feed.xml">
${(() => { const ld = jsonld.slice(); const types = ld.flatMap(j => j["@graph"] ? j["@graph"].map(g => g["@type"]) : [j["@type"]]); if (!noindex && crumbs.length > 1 && !types.includes("BreadcrumbList")) ld.push(breadcrumbLD(crumbs)); if (!noindex && types.filter(t => t !== "BreadcrumbList").length === 0) ld.push({ "@context": "https://schema.org", "@type": "WebPage", "@id": SITE + canonical + "#page", url: SITE + canonical, name: serpTitle, description: serpDesc, inLanguage: lang, isPartOf: { "@type": "WebSite", "@id": SITE + "/#site", name: BRAND, url: SITE + "/" }, primaryImageOfPage: og, dateModified: new Date().toISOString().slice(0, 10) }); return ld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n"); })()}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="nav"><div class="wrap"><div class="navrow">
<a class="logo" href="${lang === "es" ? "/es/" : "/"}"><span class="mk" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17"><circle cx="12" cy="8.6" r="3.9" fill="#ffd27a"/><path d="M2.5 15c2.4 0 2.4-1.6 4.75-1.6S9.6 15 12 15s2.4-1.6 4.75-1.6S19.1 15 21.5 15M2.5 19.4c2.4 0 2.4-1.6 4.75-1.6s2.35 1.6 4.75 1.6 2.4-1.6 4.75-1.6 2.35 1.6 4.75 1.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg></span><span class="lt">Only<span>Beachfront</span>Homes</span></a>
<nav class="navlinks" aria-label="Main">${nav.filter(([h, t]) => !(h === "/" && t === "English" && alt.some(x => x.lang === "en"))).map(([h, t]) => `<a href="${h}"${h === canonical ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>${(() => { const o = alt.find(x => x.lang !== lang && (x.lang === "es" || x.lang === "en")); return o ? `<a class="langsw" href="${esc(o.href)}" hreflang="${o.lang}" lang="${o.lang}">${o.lang === "es" ? "ES" : "EN"}</a>` : ""; })()}
</div></div></header>
<main id="main"><div class="wrap">
<p class="printonly">${esc(SITE + canonical)} · printed from ${BRAND}</p>
${crumbs.length ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.slice(0, -1).map(c => `<a href="${c[0]}">${esc(c[1])}</a>`).join(" › ")}<span class="here">${crumbs.length > 1 ? " › " : ""}${esc(crumbs[crumbs.length - 1][1])}</span></nav>` : ""}
${body}
<p class="totop"><a href="#main">Back to the top of this page</a></p>
</div></main>
${footer || `<footer class="ft"><div class="wrap">
<div class="ftgrid">
<div><h2 class="fh">${BRAND}</h2><p class="note">A marketplace for beachfront property only. Every listing quotes the seller's own words proving the sea is in front of it.</p></div>
<div><h2 class="fh">Browse</h2><div><a href="/countries/">All countries</a></div><div><a href="/coast/">By stretch of coast</a></div><div><a href="/map/">The map</a></div><div><a href="/recently-added/">Recently added</a></div><div><a href="/budget/">What fits my budget</a></div><div><a href="/price-watch/">Price watch</a></div><div><a href="/beachfront-index/">Beachfront index</a></div><div><a href="/beachfront-living-index/">Beachfront Living Index</a></div><div><a href="/what-100k-buys-on-the-beach/">What $100,000 buys</a></div><div><a href="/claim-check/">Check a listing yourself</a></div><div><a href="/price/under-100k/">Under $100,000</a></div><div><a href="/type/villas/">Villas</a></div><div><a href="/type/land/">Land</a></div><div><a href="/sitemap/">Every page</a></div></div>
<div><h2 class="fh">Know before you buy</h2><div><a href="/how-to-check-a-beachfront-claim/">Check a claim in ten minutes</a></div><div><a href="/glossary/">The vocabulary, 14 languages</a></div><div><a href="/questions-to-ask-an-agent/">What to ask the agent</a></div><div><a href="/costs/">Buying costs by country</a></div><div><a href="/ownership/">Who can own what</a></div><div><a href="/rock-shore-or-sand/">Rock shore or sand</a></div><div><a href="/rejected/">What we turned down</a></div><div><a href="/faq/">Questions</a></div></div>
<div><h2 class="fh">En español</h2><div><a href="/es/" hreflang="es">El índice en español</a></div><div><a href="/de/" hreflang="de">Deutsch</a> · <a href="/fr/" hreflang="fr">Français</a></div><div><a href="/es/costes/" hreflang="es">Costes de compra por país</a></div><div><a href="/es/propiedad-extranjera/" hreflang="es">Qué puede tener un extranjero</a></div><div><a href="/es/que-es-primera-linea/" hreflang="es">Nuestro criterio</a></div></div>
<div><h2 class="fh">About</h2><div><a href="/about/">Who runs this</a></div><div><a href="/methodology/">How we check</a></div><div><a href="/how-we-make-money/">How we make money</a></div><div><a href="/for-agencies/">For agencies</a></div><div><a href="/submit/">Submit a property</a></div><div><a href="/contact/">Contact</a></div></div>
</div>
${STAMP ? `<p class="note" style="margin-top:22px">${STAMP}</p>` : ""}
<p class="note" style="margin-top:22px">We are not an estate agency. We do not represent sellers and we take no commission from buyers. Every price and every claim on a listing page is the seller's, quoted and dated, with a link to where we read it.</p>
</div></footer>`}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-FJKJE77K4V"></script>
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('js',new Date());gtag('config','G-FJKJE77K4V');
/* Cloudflare Zaraz adds a second Clarity tag (wqn50nb6kp) after ours. Without this, Clarity's own duplicate guard misses it and throws "reading 'unshift'" on every page. This keeps the loaded flag when clarity.js swaps its function, so the second tag stands down as Clarity intends. */
(function(w){var f;try{Object.defineProperty(w,'clarity',{configurable:true,get:function(){return f},set:function(n){if(typeof n=='function'&&f&&(f.t||f.v)&&!n.t&&!n.v){n.t=1}f=n}})}catch(e){}})(window);
(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","z4eqcmaic7");
/* Which listing sends someone to a seller, and which page makes them ask us a
   question. Without these two events there is no way to tell which of the 165
   listings is doing any work. */
document.addEventListener('click',function(e){
  var a=e.target&&e.target.closest?e.target.closest('a'):null;if(!a)return;
  var h=a.getAttribute('href')||'';
  if(/^https?:/.test(h)&&h.indexOf('onlybeachfronthomes.com')<0){
    gtag('event','seller_click',{link_url:h.slice(0,120),page_path:location.pathname});
  } else if(h.indexOf('/contact/')===0||h.indexOf('/submit/')===0){
    gtag('event','lead_intent',{page_path:location.pathname});
  }
},true);
/* share, copy, print on listing pages; click-to-sort on tables marked sortable */
(function(){
  function toast(t){var d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.appendChild(d);requestAnimationFrame(function(){d.classList.add('on')});setTimeout(function(){d.classList.remove('on');setTimeout(function(){d.remove()},300)},1800)}
  document.addEventListener('keydown',function(e){if(e.key==='Escape')document.querySelectorAll('details.shmore[open]').forEach(function(d){d.open=false;var su=d.querySelector('summary');su&&su.focus()})});
  document.addEventListener('click',function(e){
    document.querySelectorAll('details.shmore[open]').forEach(function(d){if(!d.contains(e.target)||(e.target.closest&&e.target.closest('.shmore>div [data-act],.shmore>div a')))d.open=false});
    var b=e.target.closest&&e.target.closest('[data-act]');if(!b)return;
    var act=b.getAttribute('data-act'),u=location.href.split('#')[0],t=document.title;
    if(act==='share'){ if(navigator.share){navigator.share({title:t,url:u}).catch(function(){})} else act='copy'; gtag('event','share',{method:'native'}); }
    if(act==='copy'){ (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast(document.documentElement.lang==='es'?'Enlace copiado':'Link copied')},function(){prompt('Copy this link',u)}); gtag('event','share',{method:'copy'}); }
    if(act==='print'){ window.print(); }
    if(act==='cmp'){ var cid=+b.getAttribute('data-id'); try{var c=JSON.parse(localStorage.getItem('obh.cmp')||'[]'),ci=c.indexOf(cid);if(ci>-1)c.splice(ci,1);else{c.push(cid);if(c.length>4)c.shift()}localStorage.setItem('obh.cmp',JSON.stringify(c));paintCmp();var es=document.documentElement.lang==='es';toast(ci>-1?(es?'Quitada de la comparación':'Removed from the comparison'):c.length<2?(es?'Añadida. Abre otra ficha y pulsa Comparar':'Added. Open another listing and press Compare'):(es?'Añadida: ya puedes comparar '+c.length:'Added: you can compare '+c.length+' now'));gtag('event','compare_add')}catch(e){} }
    if(act==='save'){ var id=+b.getAttribute('data-id'); try{var o=JSON.parse(localStorage.getItem('obh.v2')||'{}'),f=o.fav||[],i=f.indexOf(id);if(i>-1)f.splice(i,1);else f.push(id);o.fav=f;localStorage.setItem('obh.v2',JSON.stringify(o));paintSave();toast(i>-1?(document.documentElement.lang==='es'?'Quitada de guardadas':'Removed from your shortlist'):(document.documentElement.lang==='es'?'Guardada en tu lista, en este navegador':'Saved to your shortlist, in this browser'));gtag('event','save_listing')}catch(e){} }
    if(act==='copyq'){ var q=b.getAttribute('data-q'); (navigator.clipboard?navigator.clipboard.writeText(q):Promise.reject()).then(function(){toast(document.documentElement.lang==='es'?'Preguntas copiadas':'Questions copied')},function(){prompt('Copy',q)}); }
  });
  function paintSave(){try{var f=(JSON.parse(localStorage.getItem('obh.v2')||'{}').fav)||[];document.querySelectorAll('[data-act=save]').forEach(function(b){var on=f.indexOf(+b.getAttribute('data-id'))>-1;b.setAttribute('aria-pressed',String(on));b.textContent=(on?'★ ':'☆ ')+(document.documentElement.lang==='es'?(on?'Guardada':'Guardar'):(on?'Saved':'Save'))});document.querySelectorAll('.sharebar').forEach(function(sb){var a=sb.querySelector('.favgo');if(!a){a=document.createElement('a');a.className='favgo';a.href='/#shortlist';sb.appendChild(a)}a.hidden=!f.length;a.textContent=(document.documentElement.lang==='es'?'Mi lista ':'My shortlist ')+'('+f.length+')'})}catch(e){}}
  paintSave();
  function paintCmp(){try{var c=JSON.parse(localStorage.getItem('obh.cmp')||'[]'),es=document.documentElement.lang==='es';document.querySelectorAll('[data-act=cmp]').forEach(function(b){var on=c.indexOf(+b.getAttribute('data-id'))>-1;b.setAttribute('aria-pressed',String(on));b.textContent=es?(on?'En comparación':'Comparar'):(on?'In comparison':'Compare')});document.querySelectorAll('.cmpgo').forEach(function(a){a.hidden=c.length<2;a.href='/?cmp='+c.join(',');a.textContent=(es?'Comparar ':'Compare ')+c.length})}catch(e){}}
  paintCmp();
  document.querySelectorAll('.calc').forEach(function(c){
    var P=+c.dataset.price,mid=(+c.dataset.lo + +c.dataset.hi)/200,o=c.querySelector('.calcout');
    function f(n){return '$'+Math.round(n).toLocaleString('en-US')}
    function run(){var d=+c.querySelector('[name=dep]').value/100,r=+c.querySelector('[name=rate]').value/1200,n=+c.querySelector('[name=yrs]').value*12;
      var loan=P*(1-d),pay=r?loan*r/(1-Math.pow(1+r,-n)):loan/n,cash=P*d+P*mid;
      o.innerHTML=c.dataset.es?('Al firmar necesita unos <strong>'+f(cash)+'</strong> (entrada más gastos). Préstamo de '+f(loan)+', unos <strong>'+f(pay)+' al mes</strong> durante '+(n/12)+' años.'):('Cash on completion about <strong>'+f(cash)+'</strong> (deposit plus purchase costs). Loan '+f(loan)+', about <strong>'+f(pay)+' a month</strong> over '+(n/12)+' years.')}
    c.addEventListener('input',run);run();
  });
  document.querySelectorAll('[data-filter-grid]').forEach(function(bar){
    var g=document.getElementById(bar.getAttribute('data-filter-grid'));if(!g)return;
    bar.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
      bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed','false')});b.setAttribute('aria-pressed','true');
      var t=b.dataset.t||'',mx=+(b.dataset.max||0),rd=b.dataset.ready,n=0;
      g.querySelectorAll('.tile').forEach(function(el){var ok=(!t||el.dataset.type===t)&&(!mx||+el.dataset.usd<=mx)&&(!rd||!el.dataset.np);el.hidden=!ok;if(ok)n++});
      var c=bar.querySelector('.fcount');if(c)c.textContent=document.documentElement.lang==='es'?(n===1?'1 visible':n+' visibles'):n+' shown'});
  });
  document.querySelectorAll('[data-sort-grid]').forEach(function(sel){
    var g=document.getElementById(sel.getAttribute('data-sort-grid'));if(!g)return;if(!g.classList.contains('grid'))g=g.querySelector('.grid');if(!g)return;
    var orig=[].slice.call(g.children);
    sel.addEventListener('change',function(){var v=sel.value,desc=v.charAt(0)==='-',k=desc?v.slice(1):v,list=orig.slice();
      if(k){list.sort(function(a,b){var x=a.dataset[k]||'',y=b.dataset[k]||'';if(k!=='added'){x=+x||Infinity;y=+y||Infinity}var c=x<y?-1:x>y?1:0;return desc?-c:c})}
      list.forEach(function(el){g.appendChild(el)});try{gtag('event','static_sort',{v:v||'default'})}catch(e){}});
  });
  document.querySelectorAll('table.sortable').forEach(function(tb){
    tb.querySelectorAll('th').forEach(function(th,i){
      th.tabIndex=0;th.setAttribute('role','columnheader');
      function go(){var asc=th.getAttribute('aria-sort')!=='ascending';tb.querySelectorAll('th').forEach(function(x){x.removeAttribute('aria-sort')});th.setAttribute('aria-sort',asc?'ascending':'descending');
        var body=tb.tBodies[0],rows=[].slice.call(body.rows);
        rows.sort(function(a,b){var x=a.cells[i].getAttribute('data-v')||a.cells[i].textContent,y=b.cells[i].getAttribute('data-v')||b.cells[i].textContent;var nx=parseFloat(String(x).replace(/[^\\d.-]/g,'')),ny=parseFloat(String(y).replace(/[^\\d.-]/g,''));var c=(!isNaN(nx)&&!isNaN(ny))?nx-ny:String(x).localeCompare(String(y));return asc?c:-c});
        rows.forEach(function(r){body.appendChild(r)})}
      th.addEventListener('click',go);th.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
    });
  });
  (function(){var main=document.querySelector('.lphoto'),gal=[].slice.call(document.querySelectorAll('.lgal a'));if(!main||!gal.length)return;
    var es=document.documentElement.lang==='es',src=[main.getAttribute('src')].concat(gal.map(function(a){return a.getAttribute('href')})),alts=[main.alt].concat(gal.map(function(a){var i=a.querySelector('img');return i?i.alt:''})),k=0;
    var d=document.createElement('dialog');d.className='lbx';d.setAttribute('aria-label',es?'Fotos':'Photos');
    d.innerHTML='<img alt=""><p class="lbxn" aria-live="polite"></p><button type="button" class="lbxp" aria-label="'+(es?'Foto anterior':'Previous photo')+'">‹</button><button type="button" class="lbxx" aria-label="'+(es?'Cerrar':'Close')+'">×</button><button type="button" class="lbxq" aria-label="'+(es?'Foto siguiente':'Next photo')+'">›</button>';
    document.body.appendChild(d);var im=d.querySelector('img'),nn=d.querySelector('.lbxn');
    function show(i){k=(i+src.length)%src.length;im.src=src[k];im.alt=alts[k]||'';nn.textContent=(k+1)+' / '+src.length}
    function open(i){show(i);if(d.showModal)d.showModal();else d.setAttribute('open','');try{gtag('event','gallery_open',{n:src.length})}catch(e){}}
    d.querySelector('.lbxp').onclick=function(){show(k-1)};d.querySelector('.lbxq').onclick=function(){show(k+1)};d.querySelector('.lbxx').onclick=function(){d.close()};
    d.addEventListener('click',function(e){if(e.target===d)d.close()});
    d.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')show(k-1);if(e.key==='ArrowRight')show(k+1)});
    var x0=null;d.addEventListener('touchstart',function(e){x0=e.touches[0].clientX},{passive:true});d.addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)show(k+(dx<0?1:-1));x0=null});
    gal.forEach(function(a,i){a.addEventListener('click',function(e){if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();open(i+1)})});
    main.tabIndex=0;main.setAttribute('role','button');main.style.cursor='zoom-in';main.setAttribute('aria-label',(es?'Ver las ':'See all ')+src.length+(es?' fotos':' photos'));
    main.addEventListener('click',function(){open(0)});main.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open(0)}});
    var c=document.createElement('button');c.type='button';c.className='lbxc';c.textContent=(es?'Ver las ':'See all ')+src.length+(es?' fotos':' photos');c.onclick=function(){open(0)};main.insertAdjacentElement('afterend',c);
  })();
  /* A table wider than its box scrolls sideways, which a mouse and a finger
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
  document.querySelectorAll('a[target="_blank"]').forEach(function(a){if(!a.querySelector('.vh')){var s=document.createElement('span');s.className='vh';s.textContent=document.documentElement.lang==='es'?' (se abre en otra pestaña)':' (opens in a new tab)';a.appendChild(s)}});
})();
</script>
</body>
</html>`;
}

const breadcrumbLD = crumbs => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[1], item: SITE + c[0] })),
});

/* ─────────── reusable blocks ─────────── */

const small = img => img.replace(/\.webp$/, "@480");
/* What a reader scans a grid for, in the order they scan it: size, then the
   price of a square metre against its neighbours. Both are the seller's own
   figures; nothing here is estimated. Added 23 Nov (continuous round). */
export const ppmOf = p => (p.built > 0 && p.usd > 0) ? Math.round(p.usd / p.built) : 0;
const specEn = p => { const b = []; if (p.bd === 0) b.push("Studio"); else if (p.bd > 0) b.push(p.bd + " bed"); if (p.ba > 0) b.push(p.ba + " bath"); if (p.built > 0) b.push(p.built + " m²"); return b.length ? `<p class="ts">${b.join(" · ")}</p>` : ""; };
const overEn = p => { const o = []; const m = ppmOf(p); if (m) o.push(`<span class="ov">${money(m)}/m²</span>`); if (p.np) o.push(`<span class="ov ovw">Off-plan or new build</span>`); return o.length ? `<span class="ovs">${o.join("")}</span>` : ""; };
const tile = p => `<article class="tile" data-usd="${p.usd}" data-type="${esc((typeOf(p) || {}).slug || "other")}" data-added="${esc(p.added || "")}"${ppmOf(p) ? ` data-ppm="${ppmOf(p)}"` : ""}${p.np ? ' data-np="1"' : ""}>
<a href="${listingPath(p)}" tabindex="-1" aria-hidden="true"><picture>
<source type="image/avif" srcset="/${small(p.img)}.avif 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<source type="image/webp" srcset="/${small(p.img)}.webp 480w, /${p.img} 1200w" sizes="(max-width:760px) 100vw, 300px">
<img src="/${small(p.img)}.webp" alt="${esc(p.type + " on the beach at " + p.loc + ", " + p.country)}" width="380" height="253" loading="lazy" decoding="async">
</picture>${overEn(p)}</a>
<div class="tb">
${(Date.now() - Date.parse(p.added || "2000-01-01")) < 14 * 864e5 ? '<span class="badge-new">New</span>' : ""}
<h3 class="tn"><a href="${listingPath(p)}">${esc(p.name)}</a></h3>
${p.featured ? '<p><span class="chip warn">Featured placement, paid for</span></p>' : ""}
${p.down ? `<p><span class="chip">Seller's advert down since ${esc(p.down)}</span></p>` : ""}
<p class="tl">${p.flag} ${esc(p.loc)}</p>
${specEn(p)}
<p class="tp">${money(p.usd)}${p.local && !/^from/i.test(p.local) ? ` <span class="note">${esc(p.local)}</span>` : ""}</p>
</div></article>`;

/* Index pages cap at 90 tiles so none passes the 160 KB page budget as the
   inventory grows; the full set is one click away in the search. */
const grid = list0 => { const list = list0.slice().sort((a, b) => (a.down ? 1 : 0) - (b.down ? 1 : 0)); return list.length > 90
  ? `<div class="grid">${list.slice().sort((a, b) => a.usd - b.usd).slice(0, 90).map(tile).join("")}</div><p class="note">Showing the 90 most affordable of ${list.length}. <a href="/">All of them are in the search</a>, with every filter.</p>`
  : `<div class="grid">${list.map(tile).join("")}</div>`; };

function costBlock(country, COSTS) {
  const c = COSTS[country];
  if (!c) return "";
  return `<h2>What it costs to buy in ${esc(country)}</h2>
<p>On top of the asking price, a foreign buyer should expect <strong>${c.lo}% to ${c.hi}%</strong> in acquisition costs.</p>
<ul class="plain">${c.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
<p class="note">Recurring: ${esc(c.annual)}</p>`;
}

/* A listing's own ownership note often restates the country rule in other
   words ("No restrictions on foreign ownership of Spanish property; non-EU
   buyers simply need an NIE number" under "No restrictions. Non-EU buyers need
   only an NIE number."). Printing both reads as padding. */
export function sameGist(a, b) {
  const w = t => new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(x => x.length > 3));
  if (/\b(this|here|the listing|the seller)\b/i.test(a)) return false; /* says something about this home */
  const A = w(a), B = w(b); if (!A.size) return true;
  let k = 0; for (const x of A) if (B.has(x)) k++;
  return k / A.size >= 0.6;
}

function ownBlock(country, OWN_RULES) {
  const r = OWN_RULES.find(x => x[1] === country);
  if (!r) return "";
  const [, , kind, text] = r;
  const [, label] = OWN[kind];
  const cls = kind === "direct" ? "ok" : kind === "conditional" ? "warn" : "crit";
  return `<h2>What a foreigner can actually own in ${esc(country)}</h2>
<p><span class="chip ${cls}">${esc(label)}</span></p>
<p>${esc(text)}</p>`;
}

/* ─────────── the generator ─────────── */

export function generate({ root, INVENTORY, COSTS, OWN_RULES, REJECTED, LINK = { results: {} }, PRICES = {}, RISK = { profiles: {}, byCountry: {} }, COORDS = { byId: {} } }) {
  STAMP = `Index rebuilt ${new Date().toISOString().slice(0, 10)}: ${INVENTORY.length} listings in ${new Set(INVENTORY.map(p => p.country)).size} countries, every one quoting the seller.`;
  const out = [];              /* every path written, for the sitemap */
  const write = (urlPath, html, { inSitemap = true, lastmod } = {}) => {
    const file = urlPath.endsWith("/") ? path.join(root, "public", urlPath, "index.html") : path.join(root, "public", urlPath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    if (inSitemap) out.push({ loc: urlPath, lastmod });
  };

  const inv = INVENTORY.slice().sort((a, b) => a.usd - b.usd);
  const countries = [...new Set(inv.map(p => p.country))].sort();
  const regions = [...new Set(inv.map(p => p.region))].sort();
  const byCountry = c => inv.filter(p => p.country === c);
  const byRegion = r => inv.filter(p => p.region === r);
  const cheapest = Math.min(...inv.map(p => p.usd));
  const today = new Date().toISOString().slice(0, 10);
  const liveTypes = new Set(TYPES.filter(t => inv.filter(p => typeOf(p)?.slug === t.slug).length >= 2).map(t => t.slug));
  const lastmodOf = p => p.added || today;

  /* A few things every page wanted and nothing computed.
     shoreOf reads the seller's own wording rather than guessing: a buyer who
     turns up expecting sand and finds rock has been misled by us, not by them.
     distKm is the ordinary great-circle distance, used for "what else is near". */
  const shoreOf = p => {
    const t = `${p.evid || ""} ${p.note || ""} ${p.name || ""}`.toLowerCase();
    if (/\bcliff|rock shore|rocky shore|on the rocks|rock|cove\b/.test(t) && !/\bsand/.test(t)) return "rock";
    if (/\bsand|beach|playa|praia|spiaggia|areia|arena|plage\b/.test(t)) return "sand";
    return "not stated";
  };
  const coordOf = p => (COORDS.byId || {})[p.id] || (COORDS.byId || {})[String(p.id)] || null;
  const distKm = (a, b) => {
    const A = coordOf(a), B = coordOf(b);
    if (!A || !B) return null;
    const R = 6371, r = Math.PI / 180;
    const dLat = (B.lat - A.lat) * r, dLon = (B.lon - A.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(h)));
  };
  const daysSince = d => {
    const t = Date.parse(d);
    return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null;
  };
  const pct = (v, arr) => Math.round(100 * arr.filter(x => x < v).length / Math.max(1, arr.length));

  /* one stylesheet for the whole static side */
  fs.writeFileSync(path.join(root, "public/site.css"), CSS);
  /* Security and caching headers for Cloudflare Pages. Photos keep their
     file name for the life of a listing, so a month of caching is safe. */
  /* IndexNow: Bing, Yandex, Seznam and Naver read this key to accept pings */
  fs.writeFileSync(path.join(root, "public/obhc255adaa30d3461793d08337.txt"), "obhc255adaa30d3461793d08337");
  fs.writeFileSync(path.join(root, "public/_headers"), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  X-Frame-Options: SAMEORIGIN
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self' https:; upgrade-insecure-requests
  Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.clarity.ms https://cdnjs.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; img-src 'self' data: blob: https:; connect-src 'self' https://cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.clarity.ms https://api.indexnow.org; font-src 'self' data:; frame-src https://www.google.com
/img/*
  Cache-Control: public, max-age=2592000
/site.css
  Cache-Control: public, max-age=3600, stale-while-revalidate=86400
/inv/*
  Cache-Control: public, max-age=31536000, immutable
/inventory.json
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=600, stale-while-revalidate=3600
/listings.json
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=900
/map.json
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=300, stale-while-revalidate=3600
/feed.xml
  Content-Type: application/rss+xml; charset=utf-8
/admin/*
  X-Robots-Tag: noindex, nofollow
`);

  /* ── 1. a page per listing ── */
  for (const p of inv) {
    const url = listingPath(p);
    const band = bandOf(p), ty = typeOf(p);
    const cost = COSTS[p.country];
    const rule = OWN_RULES.find(x => x[1] === p.country);
    const [icon, ownLabel, ownExplain] = OWN[p.own] || OWN.conditional;
    const allIn = cost ? Math.round(p.usd * (1 + (cost.lo + cost.hi) / 200)) : null;
    const similar = inv.filter(x => x.id !== p.id && (x.country === p.country || bandOf(x).slug === band.slug)).slice(0, 3);
    const crumbs = [["/", "Home"], [regionPath(p.region), p.region], [countryPath(p.country), p.country], [url, p.name]];

    /* Everything below is arithmetic on the inventory we already have. None of
       it is an estimate: it says where this property sits among the ones we
       have actually verified, which is the only comparison we can honestly make. */
    const here = byCountry(p.country);
    const hereUsd = here.map(x => x.usd);
    const rank = here.filter(x => x.usd < p.usd).length + 1;
    const cheapestHere = rank === 1 && here.length > 1;
    const dearestHere = rank === here.length && here.length > 1;
    const bandOrder = inv.filter(x => x.country === p.country);
    const idx = bandOrder.findIndex(x => x.id === p.id);
    const prev = idx > 0 ? bandOrder[idx - 1] : null;
    const next = idx >= 0 && idx < bandOrder.length - 1 ? bandOrder[idx + 1] : null;
    const shore = shoreOf(p);
    const age = daysSince(p.added);
    const near = inv
      .filter(x => x.id !== p.id && coordOf(x) && coordOf(p))
      .map(x => [x, distKm(p, x)])
      .filter(([, d]) => d != null && d <= 400)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 4);
    const perM2 = p.built ? Math.round(p.usd / p.built) : null;
    const m2Here = here.filter(x => x.built).map(x => Math.round(x.usd / x.built));
    const ask = {
      direct: ["The nota simple, title deed or land register extract, showing the plot boundary",
               "The survey plan, so you can see where the plot stops and public land starts",
               "Whether any part of the garden sits on a maritime or dune reserve",
               "What the annual property tax and any community charge actually are"],
      conditional: ["Which permit or approval a foreign buyer needs here, and who issues it",
                    "How long that approval has taken for this agency's last three foreign buyers",
                    "Whether the property clears any minimum-price threshold that applies to foreigners",
                    "The survey plan, so you can see where the plot stops and public land starts"],
      structure: ["Exactly what you will hold: a lease, a company, or shares, and for how long",
                  "What happens at renewal, who decides, and on what terms",
                  "Who the other shareholders or the lessor are, and what they can do without you",
                  "What a local lawyer with no relationship to the seller says about the structure"],
    }[p.own] || [];
    const title = `${p.name}, ${money(p.usd)} | ${BRAND}`;
    const evShort = (() => { const e = p.evid.replace(/[“”"]/g, ""); if (e.length <= 110) return e; const cut = e.slice(0, 110); return cut.slice(0, cut.lastIndexOf(" ")) + "…"; })();
    const desc = `${p.name}. ${p.type} on the beach at ${p.loc}, ${p.country}, ${money(p.usd)}${p.bd ? `, ${p.bd} bed` : ""}. The seller says: ${evShort}`;
    const cc = coordOf(p);
    const geoQ = cc ? `${cc.lat},${cc.lon}` : `${p.loc}, ${p.country}`;
    const lc0 = (LINK.results || {})[p.id];

    const facts = [
      ["Price", money(p.usd)],
      p.local && !/^USD /.test(p.local) ? ["Price as listed", p.local] : null,
      ["Type", p.type],
      p.bd ? ["Bedrooms", p.bd] : null,
      p.ba ? ["Bathrooms", p.ba] : null,
      p.built ? ["Built", `${p.built} m² (${Math.round(p.built * 10.764).toLocaleString("en-US")} ft²)`] : null,
      p.land ? ["Plot", `${p.land.toLocaleString("en-US")} m² (${Math.round(p.land * 10.764).toLocaleString("en-US")} ft²)`] : null,
      p.frontage ? ["Beach frontage", `${p.frontage} m`] : null,
      p.metres != null ? ["To the water", `${p.metres} m, the seller's figure`] : null,
      p.built ? ["Per m² built", money(Math.round(p.usd / p.built))] : null,
      p.frontage ? ["Per m² of beach front", money(Math.round(p.usd / p.frontage))] : null,
      (() => { const ap = airportsNear(cc); if (!ap) return null; const f = x => `${x.city || x.name} (${x.iata}), ${x.km} km`; return ["Nearest airport", `${f(ap.near)}${ap.hub ? `; nearest large airport ${f(ap.hub)}` : ""}, in a straight line`]; })(),
      ["Listed by", p.seller || p.src],
      ["Added", p.added],
      allIn ? ["All in, with costs", `≈ ${money(allIn)}`] : null,
    ].filter(Boolean);

    const body = `<div class="hero">
<div>
<h1>${esc(p.name)}</h1>
<p class="lead">${p.flag} ${esc(p.loc)}, ${esc(p.country)}</p>
<p class="pricehead"><strong>${money(p.usd)}</strong>${p.local && !/^USD /.test(p.local) ? ` <span class="note">${esc(p.local)}</span>` : ""}${p.bd ? ` · ${p.bd} bed` : ""}${p.built ? ` · ${p.built} m²` : ""}</p>
<p>${p.featured ? '<span class="chip warn">Featured placement, paid for</span>' : ""}<span class="chip ${p.own === "direct" ? "ok" : p.own === "conditional" ? "warn" : "crit"}">${icon} ${esc(ownLabel)}</span>${p.down ? `<span class="chip crit">Seller's advert gone since ${esc(p.down)}</span>` : p.verified ? '<span class="chip ok">✓ Link checked</span>' : ""}${p.np ? '<span class="chip warn">Off-plan or new build</span>' : ""}<span class="chip">${esc(band.label)}</span></p>
<h2 style="margin-top:18px">Why this one counts as beachfront</h2>
<blockquote class="quote">${esc(p.evid)}<cite>The seller's own words, on ${esc(p.src)}. We quote, we do not paraphrase.</cite></blockquote>
<p><a class="btn" href="${esc(p.url)}" rel="nofollow noopener" target="_blank">${p.down ? `The seller's page on ${esc(p.src)} (gone on ${esc(p.down)})` : `See this property on ${esc(p.src)}`}</a>
<a class="btn ghost" href="/contact/?ref=${p.id}">Ask us about it</a></p>
<div class="sharebar" data-share="${esc(p.name)}"><button type="button" data-act="save" data-id="${p.id}" aria-pressed="false">☆ Save</button><button type="button" data-act="share">Share</button><button type="button" data-act="copy">Copy link</button><button type="button" data-act="cmp" data-id="${p.id}" aria-pressed="false">Compare</button><a class="cmpgo" hidden href="/">Compare</a><details class="shmore"><summary>More</summary><div><a href="https://wa.me/?text=${encodeURIComponent(p.name + " " + SITE + url)}" rel="nofollow noopener" target="_blank">WhatsApp</a><!--email_off--><a href="mailto:?subject=${encodeURIComponent(p.name)}&body=${encodeURIComponent(SITE + url)}">Email</a><!--/email_off--><button type="button" data-act="print">Print</button></div></details></div>
${lc0 && lc0.last_live ? `<p class="lastchk">Seller's page last confirmed live on ${esc(lc0.last_live)}.</p>` : ""}
</div>
<div><img class="lphoto" src="/${p.img}"${heroSrcset(p.img)} alt="${esc(p.type + " on the beach at " + p.loc + ", " + p.country)}" width="760" height="507" fetchpriority="high" decoding="async">
${(p.gal || []).length ? `<ul class="lgal" aria-label="More photos">${p.gal.map((g, i) => `<li><a href="/${g}" target="_blank" rel="noopener"><img src="/${g.replace(/\.webp$/, "@480.webp")}" alt="Photo ${i + 2} of ${p.gal.length + 1}: ${esc(p.type)} at ${esc(p.loc.split(",")[0])}" width="160" height="107" loading="lazy" decoding="async"></a></li>`).join("")}</ul>` : ""}
<p class="note" style="margin-top:8px">Photo published by ${esc(p.src)}${p.note ? "" : "."}</p></div>
</div>

<nav class="jump" aria-label="On this page">
<a href="#numbers">The numbers</a><a href="#owning">Who can own it</a><a href="#costs">What you pay on top</a><a href="#sure">How sure are we</a><a href="#shoreline">Check the shoreline</a><a href="#next">Where to look next</a>
</nav>

<h2 id="glance">At a glance</h2>
<div class="stat">
<div><div class="k">Asking</div><div class="v">${money(p.usd)}</div><div class="s">${esc(p.local || "price as published")}</div></div>
<div><div class="k">What the shore is</div><div class="v">${shore === "sand" ? "Sand" : shore === "rock" ? "Rock" : "Not stated"}</div><div class="s">${shore === "sand" ? "the seller's words say sand or beach" : shore === "rock" ? "the water is the boundary, not a beach" : "the listing does not say"}</div></div>
${here.length > 1 ? `<div><div class="k">Among our ${here.length} in ${esc(p.country)}</div><div class="v">${cheapestHere ? "The cheapest" : dearestHere ? "The dearest" : `${rank}${rank % 10 === 1 && rank % 100 !== 11 ? "st" : rank % 10 === 2 && rank % 100 !== 12 ? "nd" : rank % 10 === 3 && rank % 100 !== 13 ? "rd" : "th"} of ${here.length}`}</div><div class="s">dearer than ${pct(p.usd, hereUsd)}% of what we list there</div></div>` : ""}
${here.length > 2 ? (() => { const v = hereUsd, med = median(hereUsd), d = Math.round(100 * (p.usd - med) / med); return `<div><div class="k">Against the ${esc(p.country)} median</div><div class="v">${d === 0 ? "At the median" : (d > 0 ? "+" : "") + d + "%"}</div><div class="s">median of our ${v.length} there: ${money(med)}</div></div>`; })() : ""}
${perM2 ? `<div><div class="k">Per m² built</div><div class="v">${money(perM2)}</div><div class="s">${m2Here.length > 1 ? `${pct(perM2, m2Here)}% of our ${esc(p.country)} listings are cheaper per m²` : "the only one here we can price per m²"}</div></div>` : ""}
${p.frontage ? `<div><div class="k">Beach frontage</div><div class="v">${p.frontage} m</div><div class="s">${money(Math.round(p.usd / p.frontage))} a metre</div></div>` : ""}
${age != null ? `<div><div class="k">On this index</div><div class="v">${age === 0 ? "Added today" : age === 1 ? "1 day" : `${age} days`}</div><div class="s">since ${esc(p.added)}</div></div>` : ""}
</div>
${here.length > 2 ? `<p class="note">Where it sits on price among the ${here.length} ${esc(p.country)} listings we have verified:</p>
<div class="meter"><span style="width:${Math.max(3, pct(p.usd, hereUsd))}%"></span></div>
<p class="note">${money(Math.min(...hereUsd))} at the left, ${money(Math.max(...hereUsd))} at the right. This is our inventory, not the ${esc(p.country)} market.</p>` : ""}

<h2 id="numbers">The numbers</h2>
<div class="kv">${facts.map(([k, v]) => `<div${String(v).length > 44 ? ' class="kvw"' : ""}><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join("")}</div>

${p.tenure ? `<h2>Title and tenure</h2><p>${esc(p.tenure)}</p>` : ""}
${rule ? `<h2 id="owning">Can a foreigner own this?</h2><p><strong>${esc(ownLabel)}.</strong> ${esc(ownExplain)}</p><p>${esc(rule[3])}</p>` : ""}
${p.ownNote && !(rule && sameGist(p.ownNote, rule[3])) ? `<p>${esc(p.ownNote)}</p>` : ""}
${ask.length ? `<h3>What to ask before you pay anything</h3><div class="card">${ask.map(q => `<div class="ok-row"><b>→</b><span>${esc(q)}</span></div>`).join("")}<p style="margin:10px 0 0"><button type="button" class="btn ghost" data-act="copyq" data-q="${esc("About your listing: " + p.url + "\n\n" + ask.map((q, i) => (i + 1) + ". " + q + "?").join("\n"))}">Copy these questions for the agent</button></p></div>` : ""}
${cost ? `<h3 id="calc">What it costs you, with a mortgage</h3><div class="card calc" data-price="${p.usd}" data-lo="${cost.lo}" data-hi="${cost.hi}">
<div class="calcrow"><label>Deposit % <input type="number" name="dep" value="30" min="0" max="100" inputmode="decimal"></label><label>Interest % <input type="number" name="rate" value="4.5" min="0" max="20" step="0.1" inputmode="decimal"></label><label>Years <input type="number" name="yrs" value="20" min="1" max="40" inputmode="numeric"></label></div>
<p class="calcout" aria-live="polite"></p><p class="note" style="margin:0">Purchase costs at the midpoint of ${cost.lo} to ${cost.hi}%. A foreign buyer's lender will often want 30 to 50% down; this is arithmetic, not an offer.</p></div>` : ""}
${p.note ? `<div class="card"><h3 style="margin-top:0">What we could not confirm</h3><p style="margin:0">${esc(p.note)}</p></div>` : ""}
${cost ? `<h2 id="costs">What you pay on top</h2><p>A foreign buyer in ${esc(p.country)} should budget <strong>${cost.lo}% to ${cost.hi}%</strong> of the price in acquisition costs, which on ${money(p.usd)} is roughly ${money(Math.round(p.usd * cost.lo / 100))} to ${money(Math.round(p.usd * cost.hi / 100))}.</p><ul class="plain">${cost.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul><p class="note">Recurring: ${esc(cost.annual)}</p>` : ""}
${(p.fac || []).length ? `<h2>What the listing names</h2><ul class="facts">${p.fac.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}

${(() => {
  const lc = (LINK.results || {})[p.id];
  const hist = (PRICES[p.id] || []);
  const bits = [];
  if (lc) {
    if (lc.state === "gone" || lc.state === "error")
      bits.push(`<div class="card"><h3 style="margin-top:0">This advert has come down</h3><p style="margin:0">Our daily check could not find the seller's listing on ${esc(lc.at)}. It was last confirmed live on ${esc(lc.last_live || p.added)}. The property may be sold, withdrawn or simply moved. <a href="/contact/?ref=${p.id}">Tell us</a> if you know which, and look at <a href="${countryPath(p.country)}">what else is on that coast</a>.</p></div>`);
    else if (lc.last_live)
      bits.push(`<p class="note">Seller's page confirmed live on ${esc(lc.last_live)} by an automated check that runs every morning.${lc.evidence === false ? " The wording we quote was not found on the page that day, so treat the quote as of the date we recorded it." : ""}</p>`);
  }
  if (hist.length > 1) {
    const first = hist[0], last = hist[hist.length - 1];
    const dir = last.usd > first.usd ? "up" : "down";
    bits.push(`<h2>Price history</h2><p>We have published this property at ${hist.length} different prices since ${esc(first.on)}, and it has gone ${dir} ${money(Math.abs(last.usd - first.usd))} in that time.</p><div class="tbl"><table class="sortable"><thead><tr><th>Recorded</th><th>Asking</th></tr></thead><tbody>${hist.slice().reverse().map(h => `<tr><td>${esc(h.on)}</td><td>${money(h.usd)}${h.local ? ` <span class="note">${esc(h.local)}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>`);
  }
  return bits.join("\n");
})()}

<h2 id="sure">How sure are we?</h2>
<p><span class="chip ${p.note ? "warn" : "ok"}">${p.note ? "Confidence: medium" : "Confidence: high"}</span>
${p.road ? '<span class="chip crit">A public road runs between the plot and the sand</span>' : ""}</p>
<p>${p.note
  ? "High would mean the seller's wording is unambiguous, the photograph clearly shows the property, and nothing material is missing from the listing. This one carries the caveat above, so we call it medium and we publish the caveat rather than hide it."
  : "The seller's wording is unambiguous, the photograph is a real picture of the property, and nothing material is missing from the listing. If you find otherwise, tell us and the listing changes or goes."}</p>
<p class="note">Proof of what the seller said, in case the listing changes or disappears:
<a href="https://web.archive.org/web/${esc(p.url)}" rel="nofollow noopener" target="_blank">the Internet Archive's copy of this page</a>.
We archive every listing we publish, so the quote above stays checkable after the advert comes down.</p>

${(() => {
  const key = RISK.byCountry[p.country];
  const prof = key && RISK.profiles[key];
  return prof ? `<h2>What the coast does here</h2><p>${esc(prof.en)}</p>` : "";
})()}

<h2 id="shoreline">Check the shoreline yourself</h2>
<p>Before you contact anyone, look at the satellite image. Whether a public road, a seawall or a dune reserve sits between the plot and the water is visible in seconds, and it is the single thing most likely to change your mind.</p>
<p><a class="btn ghost" href="/map/">Open the map</a>
<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(geoQ)}" rel="nofollow noopener" target="_blank">Satellite view of ${esc(p.loc.split(",")[0])}</a>
${cc ? `<a class="btn ghost" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(geoQ)}" rel="nofollow noopener" target="_blank">Street view, where it exists</a>
<a class="btn ghost" href="https://www.openstreetmap.org/?mlat=${cc.lat}&mlon=${cc.lon}#map=16/${cc.lat}/${cc.lon}" rel="nofollow noopener" target="_blank">OpenStreetMap</a>
<a class="btn ghost" href="https://coastal.climatecentral.org/map/14/${cc.lon}/${cc.lat}/?theme=sea_level_rise&map_type=year&basemap=roadmap&contiguous=true&elevation_model=best_available&forecast_year=2050&pathway=ssp3rcp70&percentile=p50&refresh=true&return_level=return_level_1&rl_model=gtsr&slr_model=ipcc_2021_med" rel="nofollow noopener" target="_blank">Coastal flood risk in 2050 (Climate Central)</a>` : ""}</p>
${cc ? `<p class="note">The pin is at ${cc.lat.toFixed(4)}, ${cc.lon.toFixed(4)}. Where the portal only gives an area, the pin is the area and not the plot.</p>` : ""}

<h2 id="next">Where to look next</h2>
<p>${COASTS.filter(([n, c, rx]) => c === p.country && rx.test(p.loc + " " + p.name) && coastsFor(inv, c).includes(n)).map(([n]) => `<a href="${coastPath(n)}">Beachfront on ${esc(n)}</a> · `).join("")}<a href="${countryPath(p.country)}">All beachfront property in ${esc(p.country)}</a> · <a href="${regionPath(p.region)}">${esc(p.region)}</a> · <a href="${bandPath(band)}">Beachfront ${esc(band.label)}</a>${ty && liveTypes.has(ty.slug) ? ` · <a href="${typePath(ty)}">${esc(ty.label)}</a>` : ""}</p>
${prev || next ? `<p class="note">By price in ${esc(p.country)}: ${prev ? `<a href="${listingPath(prev)}">← ${esc(prev.name)} at ${money(prev.usd)}</a>` : "nothing cheaper here"}${prev && next ? " · " : ""}${next ? `<a href="${listingPath(next)}">${esc(next.name)} at ${money(next.usd)} →</a>` : "nothing dearer here"}</p>` : ""}
${near.length ? `<h3>Nearest others we have verified</h3><ul class="plain">${near.map(([x, d]) => `<li><a href="${listingPath(x)}">${esc(x.name)}</a> <span class="note">${esc(x.loc)} · about ${d} km away · ${money(x.usd)}</span></li>`).join("")}</ul><p class="note">Straight-line distance between the two towns, not a drive.</p>` : ""}
${(() => { const same = inv.filter(x => x.id !== p.id && (x.seller || x.src) === (p.seller || p.src) && (p.seller || "").length > 3 && !/^(agent|developer|owner)$/i.test(p.seller || "")).slice(0, 4); return same.length ? `<h3>Also listed by ${esc(p.seller)}</h3><ul class="plain">${same.map(x => `<li><a href="${listingPath(x)}">${esc(x.name)}</a> <span class="note">${x.flag} ${esc(x.loc)} · ${money(x.usd)}</span></li>`).join("")}</ul>` : ""; })()}
${similar.length ? `<div class="noprint"><h2>Similar</h2>${grid(similar)}</div>` : ""}
<div class="actionbar" aria-label="Quick actions"><span class="ab-price">${money(p.usd)}</span><a class="btn" href="${esc(p.url)}" rel="nofollow noopener" target="_blank">Seller's listing</a><a class="btn ghost" href="/contact/?ref=${p.id}">Ask</a></div>
<p class="note">In other currencies, at the reference rates of 19 November 2026: about €${Math.round(p.usd / 1.0992).toLocaleString("en-US")} or £${Math.round(p.usd / 1.31).toLocaleString("en-US")}. The seller's own figure is the one that counts.</p>
<p class="note"><a href="/contact/?ref=${p.id}&issue=report">Report a problem with this listing</a>: sold, wrong price, not on the beach, broken link.</p>
<p class="note" style="margin-top:22px">Listing ${p.id}. Researched by ${esc(p.by || "editorial research")}, link last checked ${esc(p.added)}. If anything here is out of date, <a href="/contact/?ref=${p.id}">tell us</a> and we will fix or remove it.</p>`;

    write(url, layout({
      title, desc, canonical: url, crumbs, image: "/" + p.img, body, preload: "/" + p.img,
      alt: [{ lang: "en", href: url }, { lang: "es", href: esListingPath(p) }],
      jsonld: [
        breadcrumbLD(crumbs),
        {
          "@context": "https://schema.org", "@type": "Residence",
          "@id": SITE + url + "#residence",
          name: p.name, description: p.evid, url: SITE + url, image: [SITE + "/" + p.img, ...(p.gal || []).map(g => SITE + "/" + g)],
          address: { "@type": "PostalAddress", addressLocality: p.loc, addressCountry: p.country },
          ...(p.bd ? { numberOfBedrooms: p.bd } : {}),
          ...(p.ba ? { numberOfBathroomsTotal: p.ba } : {}),
          ...(p.land ? { lotSize: { "@type": "QuantitativeValue", value: p.land, unitCode: "MTK" } } : {}),
          additionalProperty: [
            { "@type": "PropertyValue", name: "Beachfront evidence", value: p.evid },
            ...(p.frontage ? [{ "@type": "PropertyValue", name: "Beach frontage", value: p.frontage, unitCode: "MTR" }] : []),
            ...(p.metres != null ? [{ "@type": "PropertyValue", name: "Distance to the water (seller)", value: p.metres, unitCode: "MTR" }] : []),
            { "@type": "PropertyValue", name: "Foreign ownership", value: OWN[p.own] ? OWN[p.own][1] : p.own },
          ],
          ...(coordOf(p) ? { geo: { "@type": "GeoCoordinates", latitude: coordOf(p).lat, longitude: coordOf(p).lon } } : {}),
          ...(p.built ? { floorSize: { "@type": "QuantitativeValue", value: p.built, unitCode: "MTK" } } : {}),
          ...(p.bd ? { numberOfRooms: p.bd } : {}),
          offers: { "@type": "Offer", price: p.usd, priceCurrency: "USD", availability: p.down ? "https://schema.org/Discontinued" : "https://schema.org/InStock", url: p.url, ...(p.down ? {} : { priceValidUntil: today }), seller: { "@type": "Organization", name: p.seller || p.src } },
        },
        {
          "@context": "https://schema.org", "@type": "RealEstateListing",
          name: p.name, url: SITE + url, image: SITE + "/" + p.img, datePosted: p.added || today,
          dateModified: lastmodOf(p) || p.added || today, mainEntity: { "@id": SITE + url + "#residence" },
          description: p.evid, inLanguage: "en",
          offers: { "@type": "Offer", price: p.usd, priceCurrency: "USD", url: SITE + url },
        },
      ],
    }), { lastmod: lastmodOf(p) });
  }

  /* ── 2. a page per country, which doubles as the country guide ── */
  for (const c of countries) {
    /* Anything paid for goes first and says so on the item. That is the whole
       deal: position can be bought, silence cannot. */
    const list = byCountry(c).slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    const url = countryPath(c);
    const flag = list[0].flag, region = list[0].region;
    const lo = Math.min(...list.map(p => p.usd)), hi = Math.max(...list.map(p => p.usd));
    const places = [...new Set(list.map(p => p.loc.split(",")[0].trim()))];
    const crumbs = [["/", "Home"], [regionPath(region), region], [url, c]];
    const types = subsetsOf(list).filter(x => x.kind === "type").map(x => x.t);
    const countryFaq = (() => {
      const r = OWN_RULES.find(x => x[1] === c), co = COSTS[c];
      const qs = [
        [`Can a foreigner buy beachfront property in ${c}?`, r ? r[3] : `See the ${c} page for what a foreign buyer can hold.`],
        [`What is the cheapest beachfront property in ${c}?`, `${money(lo)}. That is the cheapest we have verified, not the cheapest in the country, and it is ${esc(list.reduce((m, x) => x.usd < m.usd ? x : m).type.toLowerCase())} at ${esc(list.reduce((m, x) => x.usd < m.usd ? x : m).loc)}.`],
        co ? [`What does it cost to buy in ${c} on top of the price?`, `Between ${co.lo}% and ${co.hi}% of the price in acquisition costs. On the cheapest listing here that is ${money(Math.round(lo * co.lo / 100))} to ${money(Math.round(lo * co.hi / 100))}. Recurring: ${co.annual}`] : null,
        [`How do you know these are really beachfront?`, `Each listing quotes the sentence from the seller's own page that places the property on the shore. A portal's beachfront tag is never used as evidence, and properties that failed the test are published at /rejected/.`],
      ].filter(Boolean);
      return { qs, ld: { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } };
    })();
    const lead = leadPhoto(list), heroP = lead.p;
    const body = `${leadFigure(lead.img, esc(heroP.type + " on the beach at " + heroP.loc + ", " + c), `<a href="${listingPath(heroP)}">${esc(heroP.name)}</a>, ${lead.cheapest ? `the most affordable we list in ${esc(c)}` : !lead.sea ? `${money(heroP.usd)}` : `${money(heroP.usd)}: the most affordable home we list in ${esc(c)} whose photos show the sea`}. Photo published by ${esc(heroP.src)}.`)}
<h1>Beachfront property for sale in ${esc(c)}</h1>
<p class="lead">${flag} ${list.length} ${list.length === 1 ? "property" : "properties"} on the shore in ${esc(c)}, from ${money(lo)} to ${money(hi)}. Every one of them quotes the seller's own words proving the sea is in front of it, and says what a foreigner can legally hold.</p>
<p><a class="btn ghost" href="/?country=${encodeURIComponent(c)}">Filter these on the map and search</a></p>
${(() => {
  const G = {
    "Barbados": "Three coasts, three markets. The West Coast, St James and St Peter, faces the calm Caribbean and carries the island's highest prices. The South Coast around Worthing, Maxwell and Oistins is livelier and has most of the affordable beachfront condos. The East Coast, Bath and Bathsheba, faces the Atlantic: dramatic, quieter, and not a swimming coast. Beaches in Barbados are public, so a listing's private beach means private access to a public beach, not sand that belongs to you.",
    "United Arab Emirates": "Almost all beachfront here is an apartment in a tower or a villa inside a master community: Palm Jumeirah, Jumeirah Beach Residence, Emaar Beachfront and Dubai Harbour, La Mer, and Al Marjan Island in Ras Al Khaimah. A private beach means the building's or the community's beach, shared with the other owners. Check the service charge per square foot, which is where the running cost lives.",
    "Antigua and Barbuda": "Antigua's beachfront clusters on the west and north coasts, around Jolly Harbour, Ffryes Bay, Hodges Bay and Dickenson Bay. Beaches are public, so beachfront here means access and outlook, not exclusive sand. The Alien Landholding Licence is the cost that surprises foreign buyers; price it before you offer.",
    "Grenada": "Grenada's beachfront market is the south-west peninsula, Grand Anse, Lance aux Épines and Westerhall, plus Carriacou to the north. Beaches are public. Budget for the Alien Landholding Licence, which is a percentage of the price and is granted before completion.",
    "Saint Lucia": "The coastal strip known as the Queen's Chain is reserved land along much of the Saint Lucian shore, so ask the lawyer exactly where the plot boundary stops. The market splits between the north, Rodney Bay and Cap Estate, and the south-west around Soufrière and the Pitons.",
    "Germany": "Germany's beachfront is the Baltic and North Sea coast. Beaches are public, dunes are protected coastal defence, and new building close to the shore is tightly restricted, which is why genuine waterfront here is rare and mostly older stock or apartments.",
  };
  return G[c] ? `<h2>Before you look at ${esc(c)}</h2><p>${esc(G[c])}</p>` : "";
})()}
${(() => {
  const v = list.map(p => p.usd).sort((x, y) => x - y), mid = median(v);
  const m2 = list.filter(p => p.built).map(p => p.usd / p.built).sort((x, y) => x - y);
  const newest = list.slice().sort((x, y) => (y.added || "").localeCompare(x.added || ""))[0];
  return `<div class="stat">
<div><div class="k">Cheapest</div><div class="v">${money(v[0])}</div></div>
<div><div class="k">Median</div><div class="v">${money(mid)}</div><div class="s">half are below this</div></div>
${m2.length >= 3 ? `<div><div class="k">Median per m² built</div><div class="v">${money(Math.round(m2.length % 2 ? m2[(m2.length - 1) / 2] : (m2[m2.length / 2 - 1] + m2[m2.length / 2]) / 2))}</div><div class="s">across ${m2.length} with a stated size · <a href="/what-100k-buys-on-the-beach/">what $100,000 buys</a></div></div>` : ""}
<div><div class="k">Ready to move in</div><div class="v">${list.filter(p => !p.np).length} of ${list.length}</div><div class="s">${(() => { const d = list.filter(p => p.down).length; const n = list.filter(p => p.np).length; return [n ? `${n} off-plan or new build` : "none sold off-plan", d ? `${d} advert${d === 1 ? "" : "s"} gone on the last daily check` : ""].filter(Boolean).join(", "); })()}</div></div>
<div><div class="k">Newest here</div><div class="v" style="font-size:15px"><a href="${listingPath(newest)}">${esc(newest.name.length > 48 ? newest.name.slice(0, 46) + "…" : newest.name)}</a></div><div class="s">added ${esc(newest.added || "")}</div></div>
</div>`;
})()}
${ownBlock(c, OWN_RULES)}
${costBlock(c, COSTS)}
<h2>How the prices spread</h2>
${(() => {
  const subs = subsetsOf(list);
  const withFront = list.filter(p => p.frontage);
  const perFront = withFront.length ? Math.round(withFront.reduce((a, p) => a + p.usd / p.frontage, 0) / withFront.length) : null;
  return `${spreadHtml(list, { linkFor: b => { const s = subs.find(x => x.kind === "band" && x.key === b.slug); return s ? enSubPath(c, s) : null; } })}
<div class="kv">
<div><div class="k">Dearest</div><div class="v">${money(hi)}</div></div>
${perFront ? `<div><div class="k">Average per metre of beach front</div><div class="v">${money(perFront)}</div><div class="s">across ${withFront.length} that state a frontage</div></div>` : ""}
</div>
<p class="note">These describe the ${list.length} ${list.length === 1 ? "property" : "properties"} we have verified in ${esc(c)}, not the whole market.${perFront ? " We publish price per metre of beach frontage because it is the figure that actually prices a beachfront plot, and no portal in this niche publishes it." : ""}</p>`;
})()}

<h2>Where on the coast</h2>
${placesHtml(list, `Towns in ${c} and how many listings each has`)}
${coastsFor(inv, c).length ? `<p><strong>By stretch of coast:</strong> ${coastsFor(inv, c).map(n => `<a href="${coastPath(n)}">${esc(n)}</a>`).join(" · ")}</p>` : ""}
<h2>The ${list.length === 1 ? "listing" : "listings"}</h2>
${list.length >= 6 ? (() => { const ts = TYPES.filter(t => list.some(p => (typeOf(p) || {}).slug === t.slug)); const caps = [250000, 500000, 1000000].filter(m => list.some(p => p.usd <= m) && list.some(p => p.usd > m)); return `<div class="fbar" data-filter-grid="cgrid" role="group" aria-label="Filter these listings"><button type="button" aria-pressed="true">All</button>${ts.length > 1 ? ts.map(t => `<button type="button" data-t="${t.slug}" aria-pressed="false">${esc(t.label)}</button>`).join("") : ""}${caps.map(m => `<button type="button" data-max="${m}" aria-pressed="false">Under ${money(m)}</button>`).join("")}${list.some(p => p.np) && list.some(p => !p.np) ? `<button type="button" data-ready="1" aria-pressed="false">Ready to move in</button>` : ""}<span class="fcount" aria-live="polite"></span><label class="fsort">Sort <select data-sort-grid="cgrid"><option value="">As listed</option><option value="usd">Price, low to high</option><option value="-usd">Price, high to low</option><option value="ppm">Price per m², lowest</option><option value="-added">Newest on the index</option></select></label></div>`; })() : ""}
${(() => { const bl = BANDS.map(b2 => [b2, list.filter(p => bandOf(p).slug === b2.slug).length]).filter(([, n]) => n >= 3 && n < list.length); return bl.length ? `<p class="note">By price: ${bl.map(([b2, n]) => `<a href="${countryPath(c)}${b2.slug}/">${esc(b2.label)}</a> (${n})`).join(" · ")}</p>` : ""; })()}
<p><a class="btn ghost" href="/map/?c=${encodeURIComponent(c)}">See the ${list.length} in ${esc(c)} on the map</a></p>
<div id="cgrid">${grid(list.slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.usd - b.usd))}</div>
${types.length ? `<h2>By type</h2><p>${types.map(t => `<a href="${url}${t.slug}/">${esc(t.label)} in ${esc(c)}</a>`).join(" · ")}</p>` : ""}
${(() => {
  const key = RISK.byCountry[c];
  const prof = key && RISK.profiles[key];
  if (!prof) return "";
  return `<h2>What the coast does</h2>
<p>${esc(prof.en)}</p>
<p class="note">We publish this because it is the question a beachfront buyer should ask first and the one a brochure never answers. It is general information about this coastline, not an assessment of any individual property.</p>`;
})()}

<h2>How we picked these</h2>
<p>A property only appears here if the seller's own page says, in its own words, that it sits on the beach or the shore. A portal's "beachfront" tag does not count: those tags are applied by the portal, not by whoever is selling, and they are wrong often enough to be worthless. "Five minutes from the beach", "walking distance" and "sea views" are all rejections. Where a public road or a seawall runs between the plot and the sand, we say so or we leave the property out.</p>
<p>We also check that the link answers, that the photo is a real downloaded image rather than a placeholder, and that the price clears our floor. <a href="/methodology/">The full method is here</a>, and <a href="/rejected/">the properties we turned down are published too</a>.</p>
<h2>Questions about buying here</h2>
${countryFaq.qs.map(([q, a]) => `<details><summary>${esc(q)}</summary><div><p>${esc(a)}</p></div></details>`).join("")}`;
    write(url, layout({
      title: `Beachfront property for sale in ${c} (${list.length} listings) | ${BRAND}`,
      desc: `${list.length} beachfront ${list.length === 1 ? "property" : "properties"} in ${c}, ${money(lo)} to ${money(hi)}. What a foreigner can own, what closing costs are, and the seller's own proof the sea is in front.`,
      canonical: url, crumbs, image: "/" + lead.img, body,
      alt: countryAlts(c),
      jsonld: [breadcrumbLD(crumbs), countryFaq.ld, {
        "@context": "https://schema.org", "@type": "ItemList", name: `Beachfront property in ${c}`,
        numberOfItems: list.length,
        itemListElement: list.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + listingPath(p), name: p.name })),
      }],
    }));

  }

  /* ── 3. a page per region ── */
  for (const r of regions) {
    const list = byRegion(r);
    const url = regionPath(r);
    const cs = [...new Set(list.map(p => p.country))].sort();
    const crumbs = [["/", "Home"], [url, r]];
    write(url, layout({
      title: `Beachfront property for sale in ${r} | ${BRAND}`,
      desc: `${list.length} beachfront properties across ${cs.length} countries in ${r}, from ${money(Math.min(...list.map(p => p.usd)))}.`,
      canonical: url, crumbs, noindex: list.length < 3, image: "/" + leadPhoto(list).img,
      alt: [{ lang: "en", href: url }, { lang: "es", href: esRegionPath(r) }],
      body: `${(() => { const lead = leadPhoto(list), hp = lead.p; return leadFigure(lead.img, esc(hp.type + " on the beach at " + hp.loc + ", " + hp.country), `<a href="${listingPath(hp)}">${esc(hp.name)}</a> (${esc(hp.country)}), ${lead.cheapest ? `the most affordable we list in ${esc(r)}` : !lead.sea ? `${money(hp.usd)}` : `${money(hp.usd)}: the most affordable home we list in ${esc(r)} whose photos show the sea`}. Photo published by ${esc(hp.src)}.`); })()}
<h1>Beachfront property for sale in ${esc(r)}</h1>
<p class="lead">${list.length} properties on the shore across ${cs.length} ${cs.length === 1 ? "country" : "countries"}, from ${money(Math.min(...list.map(p => p.usd)))}.</p>
<h2>By country</h2>
<div class="tbl"><table class="sortable"><thead><tr><th>Country</th><th>Listings</th><th>From</th><th>Can a foreigner own?</th></tr></thead><tbody>
${cs.map(c => {
        const l = byCountry(c), rule = OWN_RULES.find(x => x[1] === c);
        const k = rule ? rule[2] : "conditional";
        return `<tr><td><a href="${countryPath(c)}">${l[0].flag} ${esc(c)}</a></td><td>${l.length}</td><td>${money(Math.min(...l.map(p => p.usd)))}</td><td><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
      }).join("")}
</tbody></table></div>
${(() => {
  const v = list.map(p => p.usd).sort((a, b2) => a - b2);
  const med = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  const band = {};
  BANDS.forEach(b2 => { band[b2.slug] = list.filter(p => bandOf(p).slug === b2.slug).length });
  const max = Math.max(1, ...Object.values(band));
  return `<h2>What it costs across ${esc(r)}</h2>
<div class="stat">
<div><div class="k">Cheapest</div><div class="v">${money(v[0])}</div></div>
<div><div class="k">Median</div><div class="v">${money(med)}</div></div>
<div><div class="k">Dearest</div><div class="v">${money(v[v.length - 1])}</div></div>
<div><div class="k">Countries</div><div class="v">${cs.length}</div></div>
</div>
<p class="note">How the ${list.length} listings spread across the price bands:</p>
<div class="bars">${BANDS.map(b2 => `<div style="height:${Math.round(100 * band[b2.slug] / max)}%" title="${esc(b2.label)}: ${band[b2.slug]}"><b>${band[b2.slug]}</b></div>`).join("")}</div>
<p class="note" style="margin-top:22px">${BANDS.map(b2 => esc(b2.label)).join(" · ")}</p>`;
})()}
${list.length > 60 ? `<h2>The 60 most affordable of ${list.length} listings in ${esc(r)}</h2>
<p>Every country above has its own page with all of its listings.</p>
${grid([...list].sort((a, b) => a.usd - b.usd).slice(0, 60))}` : `<h2>All ${list.length} listings in ${esc(r)}</h2>
${grid(list)}`}`,
      jsonld: [breadcrumbLD(crumbs)],
    }), { inSitemap: list.length >= 3 });
  }

  /* ── 3b. a page per stretch of coast, where we hold at least three ──
     People search "frontline villa Costa del Sol", not "Spain". The coast is
     matched on the seller's own location text, so a listing only lands on a
     coast page when its address names a town on that coast. */
  const coastOf = {};
  for (const [name, country, rx] of COASTS) {
    const list = inv.filter(p => p.country === country && rx.test(p.loc + " " + p.name)).sort((a, b) => a.usd - b.usd);
    if (list.length < 3) continue;
    list.forEach(p => { (coastOf[p.id] = coastOf[p.id] || []).push(name) });
    const url = coastPath(name);
    const crumbs = [["/", "Home"], [countryPath(country), country], [url, name]];
    /* "on the Costa del Sol", "on Madeira", but "in Pomorie" and "in Calabria" */
    const IN = /^(Obzor and Byala|Pomorie|Balchik and Kavarna|Varna and Golden Sands|Mamaia and Navodari|Costinesti|Calabria|Abruzzo|The Peloponnese|Pattaya and Rayong|Hua Hin and Cha-am|Coronado and Rio Hato|Limassol|Hurghada|Cabarete|Punta Cana and Cap Cana|Sunny Beach and Nessebar|Ayia Napa and Protaras|Phuket and Phang Nga|Sardinia|Sicily|The Algarve|The Cyclades|Bay of Kotor)$/.test(name);
    const onN = (IN ? "in " : "on ") + (/^The /.test(name) ? "the " + name.slice(4) : /^(Costa|Bay of)/.test(name) || / coast$/i.test(name) ? "the " + name : name);
    const v = list.map(p => p.usd), mid = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
    /* Everything below is computed from the listings on this coast and the
       country tables already on the site: no copy written per coast. */
    const m2 = list.filter(p => p.built).map(p => p.usd / p.built).sort((x, y) => x - y);
    const m2mid = m2.length ? Math.round(m2.length % 2 ? m2[(m2.length - 1) / 2] : (m2[m2.length / 2 - 1] + m2[m2.length / 2]) / 2) : null;
    const ready = list.filter(p => !p.np).length, down = list.filter(p => p.down).length;
    const sandN = list.filter(p => shoreOf(p) === "sand").length, rockN = list.filter(p => shoreOf(p) === "rock").length;
    const townOf = p => String(p.loc || "").split(",")[0].replace(/\s*\(.*?\)\s*/g, " ").replace(/^near\s+/i, "").trim();
    const towns = Object.entries(list.reduce((o, p) => { const t = townOf(p); if (t) o[t] = (o[t] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const bandsHere = BANDS.map(b2 => [b2, list.filter(p => bandOf(p).slug === b2.slug).length]).filter(([, n]) => n);
    const co = COSTS[country], rule = OWN_RULES.find(x => x[1] === country);
    const faq = [
      [`What is the cheapest beachfront home for sale ${onN}?`, `${list[0].name}, at ${money(v[0])}. It is the cheapest of the ${list.length} homes we have verified ${onN}; the median is ${money(mid)}.`],
      rule ? [`Can a foreigner buy beachfront property ${onN}?`, `${OWN[rule[2]][1]}. ${rule[3]}`] : null,
      co ? [`What does buying ${onN} cost on top of the price?`, `Expect ${co.lo}% to ${co.hi}% of the price in acquisition costs in ${country}: ${co.items.join("; ")}.`] : null,
      [`Which towns ${onN} have beachfront homes for sale?`, towns.map(([t, n]) => `${t} (${n})`).join(", ") + "."],
    ].filter(Boolean);
    const desc0 = `${list.length} verified beachfront homes ${onN}, ${country}: from ${money(v[0])}, median ${money(mid)}${m2mid ? `, ${money(m2mid)} per m²` : ""}. The seller's own words put each one on the shore.`;
    write(url, layout({
      title: `Beachfront property for sale ${onN} (${list.length}) | ${BRAND}`,
      desc: desc0.length > 160 ? `${list.length} verified beachfront homes ${onN}, ${country}, from ${money(v[0])}, median ${money(mid)}. Seller's own proof for each.` : desc0,
      canonical: url, crumbs, image: "/" + leadPhoto(list).img,
      alt: [{ lang: "en", href: url }, { lang: "es", href: coastPathEs(name) }],
      body: `${(() => { const lead = leadPhoto(list), hp = lead.p; return leadFigure(lead.img, esc(hp.type + " on the beach at " + hp.loc + ", " + country), `<a href="${listingPath(hp)}">${esc(hp.name)}</a>, ${lead.cheapest ? `the cheapest we list ${esc(onN)}` : !lead.sea ? `${money(hp.usd)}` : `${money(hp.usd)}: the cheapest home we list ${esc(onN)} whose photos show the sea`}. Photo published by ${esc(hp.src)}.`); })()}
<h1>Beachfront property ${esc(onN)}</h1>
<p class="lead">${list[0].flag} ${list.length} homes we have verified ${esc(onN)}, from ${money(v[0])} to ${money(v[v.length - 1])}, median ${money(mid)}. Every one quotes the seller's own sentence that puts it on the beach.</p>
<p><a href="${countryPath(country)}">Everything in ${esc(country)}</a> · <a href="/map/?c=${encodeURIComponent(country)}">On the map</a> · <a href="/costs/">What you pay on top</a> · <a href="/coast/">Other coasts</a></p>
<div class="stat">
<div><div class="k">Cheapest</div><div class="v">${money(v[0])}</div></div>
<div><div class="k">Median</div><div class="v">${money(mid)}</div><div class="s">half are below this</div></div>
${m2mid ? `<div><div class="k">Median per m² built</div><div class="v">${money(m2mid)}</div><div class="s">across ${m2.length} with a stated size · <a href="/what-100k-buys-on-the-beach/">what $100,000 buys</a></div></div>` : ""}
<div><div class="k">Ready to move in</div><div class="v">${ready} of ${list.length}</div><div class="s">${[list.length - ready ? `${list.length - ready} off-plan or new build` : "none sold off-plan", down ? `${down} advert${down === 1 ? "" : "s"} gone on the last daily check` : ""].filter(Boolean).join(", ")}</div></div>
<div><div class="k">Shore</div><div class="v">${sandN} sand</div><div class="s">${rockN ? `${rockN} rock, ` : ""}${list.length - sandN - rockN} not stated by the seller</div></div>
</div>
<p class="note"><strong>Towns:</strong> ${towns.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}${bandsHere.length > 1 ? `<br><strong>By price:</strong> ${bandsHere.map(([b2, n]) => `${esc(b2.label)} (${n})`).join(" · ")}` : ""}</p>
<h2>The ${list.length} homes, cheapest first</h2>
${grid(list)}
<h2>Questions about buying ${esc(onN)}</h2>
${faq.map(([q, a2]) => `<h3>${esc(q)}</h3>\n<p>${esc(a2)}</p>`).join("\n")}
<p class="note">A listing appears here when the seller's own address names a town ${esc(onN)}. The coast is our grouping, not the seller's. Ownership and cost figures are the ${esc(country)} rows of <a href="/ownership/">who can own</a> and <a href="/costs/">buying costs</a>.</p>`,
      jsonld: [breadcrumbLD(crumbs),
        { "@context": "https://schema.org", "@type": "ItemList", numberOfItems: list.length, itemListElement: list.slice(0, 30).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + listingPath(p), name: p.name })) },
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a2]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a2 } })) }],
    }));
  }

  {
    const live = COASTS.map(([n, c, rx]) => [n, c, inv.filter(p => p.country === c && rx.test(p.loc + " " + p.name))]).filter(x => x[2].length >= 3);
    write("/coast/", layout({
      title: `Beachfront property by stretch of coast | ${BRAND}`,
      desc: `${live.length} stretches of coast where we hold at least three verified beachfront homes, from the Costa del Sol to Koh Samui.`,
      canonical: "/coast/", crumbs: [["/", "Home"], ["/coast/", "Coasts"]],
      alt: [{ lang: "en", href: "/coast/" }, { lang: "es", href: "/es/costa/" }],
      body: `<h1>Beachfront property by stretch of coast</h1>
<p class="lead">Where we hold at least three verified homes on the same coast. Countries are on <a href="/countries/">their own page</a>.</p>
<p>Every column sorts. The median per m² uses the built area each seller states, and needs three listings that give one; <a href="/what-100k-buys-on-the-beach/">what $100,000 buys on each coast</a> turns it into floor space.</p>
<div class="tbl"><table class="sortable"><thead><tr><th>Coast</th><th>Country</th><th>Homes</th><th>From</th><th>Median</th><th>Median per m²</th><th>Ready to move in</th></tr></thead><tbody>
${live.sort((a, b) => b[2].length - a[2].length).map(([n, c, l]) => { const s2 = l.map(p => p.usd).sort((a, b) => a - b), k = s2.length, med = k % 2 ? s2[(k - 1) / 2] : Math.round((s2[k / 2 - 1] + s2[k / 2]) / 2); const a2 = l.filter(p => p.built > 0).map(p => p.usd / p.built).sort((a, b) => a - b), j = a2.length, m2 = j >= 3 ? Math.round(j % 2 ? a2[(j - 1) / 2] : (a2[j / 2 - 1] + a2[j / 2]) / 2) : 0; return `<tr><td><a href="${coastPath(n)}">${esc(n)}</a></td><td>${l[0].flag} ${esc(c)}</td><td>${l.length}</td><td data-v="${s2[0]}">${money(s2[0])}</td><td data-v="${med}">${money(med)}</td><td data-v="${m2}">${m2 ? money(m2) : "n/a"}</td><td data-v="${l.filter(p => !p.np).length}">${l.filter(p => !p.np).length} of ${l.length}</td></tr>`; }).join("")}
</tbody></table></div>`,
      jsonld: [breadcrumbLD([["/", "Home"], ["/coast/", "Coasts"]])],
    }));
  }

  /* ── 4. a page per price band ── */
  for (const b of BANDS) {
    const list = inv.filter(p => bandOf(p).slug === b.slug);
    if (!list.length) continue;
    const url = bandPath(b);
    const crumbs = [["/", "Home"], [url, `Beachfront ${b.label}`]];
    const cs = [...new Set(list.map(p => p.country))].sort();
    write(url, layout({
      title: `Beachfront property ${b.label} | ${BRAND}`,
      desc: `${list.length} beachfront properties ${b.label}, in ${cs.length} countries. Every one with the seller's own proof the sea is in front of it.`,
      canonical: url, crumbs, image: "/" + list[0].img,
      alt: [{ lang: "en", href: url }, { lang: "es", href: esBandPath(b) }],
      body: `<h1>Beachfront property ${esc(b.label)}</h1>
<p class="lead">${list.length} properties on the shore ${esc(b.label)}, spread across ${cs.length} countries. The cheapest beachfront we can prove anywhere is ${money(cheapest)}.</p>
<p><a class="btn ghost" href="/?min=${b.lo}${b.hi === Infinity ? "" : "&max=" + b.hi}">Filter this band in the search</a>${({ "under-100k": ["/reports/beachfront-under-100k/", "Where beachfront still costs under $100,000"], "100k-250k": ["/reports/beachfront-under-250k/", "Where you can buy beachfront under $250,000"], "over-1m": ["/reports/beachfront-over-1m/", "What the premium buys over $1,000,000"] })[b.slug] ? ` <a class="btn ghost" href="${({ "under-100k": "/reports/beachfront-under-100k/", "100k-250k": "/reports/beachfront-under-250k/", "over-1m": "/reports/beachfront-over-1m/" })[b.slug]}">Read the report</a>` : ""} <a class="btn ghost" href="/cheapest-beachfront-by-country/">The cheapest in each country</a></p>
${(() => {
  const v = list.map(p => p.usd).sort((a, b2) => a - b2);
  const med = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  const own = { direct: 0, conditional: 0, structure: 0 };
  list.forEach(p => { own[p.own] = (own[p.own] || 0) + 1 });
  const sand = list.filter(p => shoreOf(p) === "sand").length;
  return `<div class="stat">
<div><div class="k">Listings</div><div class="v">${list.length}</div><div class="s">in ${cs.length} ${cs.length === 1 ? "country" : "countries"}</div></div>
<div><div class="k">Cheapest</div><div class="v">${money(v[0])}</div></div>
<div><div class="k">Median</div><div class="v">${money(med)}</div></div>
<div><div class="k">Dearest</div><div class="v">${money(v[v.length - 1])}</div></div>
<div><div class="k">You can own it outright</div><div class="v">${own.direct || 0}</div><div class="s">of ${list.length}, the rest need a permit or a structure</div></div>
<div><div class="k">Describe sand</div><div class="v">${sand}</div><div class="s">the others are rock shore or do not say</div></div>
</div>`;
})()}
<h2>Which countries, and how many</h2>
<div class="tbl"><table class="resp"><thead><tr><th>Country</th><th>In this band</th><th>From</th><th>Foreign ownership</th></tr></thead><tbody>
${cs.map(c => {
        const l = list.filter(p => p.country === c);
        const r = OWN_RULES.find(x => x[1] === c), k = r ? r[2] : "conditional";
        return `<tr><td data-l="Country"><a href="${countryPath(c)}">${l[0].flag} ${esc(c)}</a></td><td data-l="In this band">${l.length >= 3 && l.length < inv.filter(x => x.country === c).length ? `<a href="${countryPath(c)}${b.slug}/">${l.length}</a>` : l.length}</td><td data-l="From">${money(Math.min(...l.map(p => p.usd)))}</td><td data-l="Ownership"><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
      }).join("")}
</tbody></table></div>
<h2>What this money actually buys on a beach</h2>
<p>${b.slug === "under-100k" ? "Almost always a studio or a one-bedroom flat in a resort block, or a plot with no services. At this price a finished detached house on its own land, on the sand, in a country where you can hold freehold in your own name, effectively does not exist. When you see one advertised, that is the moment to read the description word for word." : b.slug === "100k-250k" ? "The top of the resort-apartment market and the bottom of the house market. This is where a small house on a coast with a thinner foreign-buyer market starts to appear, and where the ownership question starts to matter more than the price." : b.slug === "250k-500k" ? "A house rather than a flat, on most of the coasts here. It is also the band where the gap between an honest frontage and a marketed one costs the most, because the premium for the word beachfront is already in the price." : b.slug === "500k-1m" ? "A villa with its own plot, and the first band where sellers routinely state a beach frontage in metres. Ask for that figure: at this price it is reasonable to expect a survey plan rather than a brochure." : "At this level you are buying the frontage and the building is incidental. Expect a stated frontage, a survey plan and a lawyer, and treat any listing that cannot produce all three as a listing with something to hide."}</p>
<h2>The ${list.length} listings</h2>${grid(list)}
<p class="note" style="margin-top:20px">Prices are the seller's asking price converted to US dollars. Acquisition costs are extra and vary from 1% to 21% depending on the country: <a href="/costs/">the table is here</a>.</p>`,
      jsonld: [breadcrumbLD(crumbs)],
    }));
  }

  /* ── 4b. under each country: a page per type and per price band ──
     The searches people type ("beachfront apartments for sale in Bulgaria",
     "beachfront in Greece under $250,000"). Since the continuous round of
     23 Nov 14:00 UTC each one carries its own figures, how they compare with
     the whole country, the other ways into the same country, a computed FAQ
     and a Spanish twin. Everything is computed by scripts/subpages.mjs. */
  for (const c of countries) {
    const all = byCountry(c), region = all[0].region, subs = subsetsOf(all);
    const co = COSTS[c], rule = OWN_RULES.find(x => x[1] === c);
    for (const s of subs) {
      const list = s.list, st = subStats(list, all), u2 = enSubPath(c, s);
      const isT = s.kind === "type";
      const what = isT ? `Beachfront ${s.t.label.toLowerCase()}` : `Beachfront property`;
      const where = isT ? `in ${c}` : `in ${c} ${s.b.label}`;
      const label = isT ? s.t.label : s.b.label;
      const cr2 = [["/", "Home"], [regionPath(region), region], [countryPath(c), c], [u2, isT ? s.t.label : s.b.label]];
      const noun = isT ? s.t.label.toLowerCase() : (list.length === 1 ? "home" : "homes");
      const rel = st.allMid && list.length < all.length ? (st.mid < st.allMid ? `below the ${money(st.allMid)} median of all ${all.length} we hold in ${c}` : st.mid > st.allMid ? `above the ${money(st.allMid)} median of all ${all.length} we hold in ${c}` : `the same as the median for all ${all.length} in ${c}`) : "";
      const faq = [
        [`What is the cheapest ${isT ? `beachfront ${s.t.label.toLowerCase().replace(/s$/, "")}` : "beachfront home"} for sale ${where}?`, `${list[0].name}, at ${money(list[0].usd)}, in ${list[0].loc}. It is the cheapest of the ${list.length} we have verified ${where}; the median is ${money(st.mid)}.`],
        st.m2mid ? [`What does beachfront cost per square metre ${where}?`, `A median of ${money(st.m2mid)} per m² built, across the ${st.m2n} listings here that state a size${st.allM2mid && list.length < all.length ? `, against ${money(st.allM2mid)} for every listing in ${c}` : ""}.${st.cheapM2 ? ` The lowest is ${st.cheapM2.name} at ${money(Math.round(st.cheapM2.usd / st.cheapM2.built))} per m².` : ""}`] : null,
        rule ? [`Can a foreigner buy ${isT ? s.t.label.toLowerCase() : "property"} on the beach in ${c}?`, `${OWN[rule[2]][1]}. ${rule[3]}`] : null,
        co ? [`What does buying in ${c} cost on top of the price?`, `Between ${co.lo}% and ${co.hi}% of the price in acquisition costs: ${co.items.join("; ")}. On the median here, ${money(st.mid)}, that is ${money(Math.round(st.mid * co.lo / 100))} to ${money(Math.round(st.mid * co.hi / 100))}.`] : null,
        [`Where in ${c} are they?`, st.towns.map(([t, n]) => `${t} (${n})`).join(", ") + "."],
      ].filter(Boolean);
      const desc0 = `${list.length} verified ${what.toLowerCase()} ${where}: from ${money(st.lo)}, median ${money(st.mid)}${st.m2mid ? `, ${money(st.m2mid)}/m²` : ""}. The seller's own words put each on the shore.`;
      const whereS = isT ? where : `in ${c} ${BAND_SHORT[s.key]}`;
      const title0 = fitTitle(`${what} for sale ${where} (${list.length}) | ${BRAND}`, `${what} for sale ${where} (${list.length})`, `${what} for sale ${whereS} (${list.length})`, `${what} ${whereS} (${list.length})`, `Beachfront ${whereS} (${list.length})`);
      write(u2, layout({
        title: title0,
        desc: desc0.length > 160 ? `${list.length} verified ${what.toLowerCase()} ${where}, from ${money(st.lo)}, median ${money(st.mid)}.` : desc0,
        canonical: u2, crumbs: cr2, image: "/" + list[0].img,
        alt: [{ lang: "en", href: u2 }, { lang: "es", href: esSubPath(c, s) }],
        body: `<h1>${esc(what)} for sale ${esc(where)}</h1>
<p class="lead">${all[0].flag} ${list.length} of the ${all.length} listings we have verified in ${esc(c)}${isT ? ` are ${esc(s.t.label.toLowerCase())}` : ` ask ${esc(s.b.label)}`}, from ${money(st.lo)} to ${money(st.hi)}. The median is ${money(st.mid)}${rel ? `, ${esc(rel)}` : ""}.</p>
<div class="stat">
<div><div class="k">Cheapest</div><div class="v">${money(st.lo)}</div><div class="s">${esc(list[0].loc)}</div></div>
<div><div class="k">Median</div><div class="v">${money(st.mid)}</div><div class="s">half are below this</div></div>
${st.m2mid ? `<div><div class="k">Median per m² built</div><div class="v">${money(st.m2mid)}</div><div class="s">across ${st.m2n} with a stated size${st.allM2mid && list.length < all.length ? `; ${money(st.allM2mid)} for all of ${esc(c)}` : ""}</div></div>` : ""}
<div><div class="k">Ready to move in</div><div class="v">${st.ready} of ${list.length}</div><div class="s">${[list.length - st.ready ? `${list.length - st.ready} off-plan or new build` : "none sold off-plan", st.down ? `${st.down} advert${st.down === 1 ? "" : "s"} gone on the last daily check` : ""].filter(Boolean).join(", ")}</div></div>
${st.bedsMid !== null && s.key !== "land" ? `<div><div class="k">Typical size</div><div class="v">${st.bedsMid === 0 ? "Studio" : `${st.bedsMid} bed`}</div><div class="s">the median bedroom count</div></div>` : ""}
</div>
<p class="note"><strong>Towns:</strong> ${st.towns.map(([t, n]) => `${esc(t)} (${n})`).join(" · ")}</p>
<nav class="jump" aria-label="Other ways into ${esc(c)}"><a href="${countryPath(c)}">All ${all.length} in ${esc(c)}</a>${subs.filter(x => x !== s).map(x => `<a href="${enSubPath(c, x)}">${esc(x.kind === "type" ? x.t.label : x.b.label)} (${x.list.length})</a>`).join("")}</nav>
<h2>The ${list.length} ${esc(noun)}, cheapest first</h2>
${grid(list)}
<h2>Questions about ${esc(what.toLowerCase())} ${esc(where)}</h2>
${faq.map(([q, a2]) => `<h3>${esc(q)}</h3>\n<p>${esc(a2)}</p>`).join("\n")}
<p class="note" style="margin-top:20px">Asking prices converted to US dollars. A listing is here only when the seller's own page says, in its own words, that the building is on the beach. ${isT && liveTypes.has(s.key) ? `<a href="${typePath(s.t)}">${esc(s.t.label)} in every country</a> · ` : ""}${!isT ? `<a href="${bandPath(s.b)}">${esc(s.b.label)} in every country</a> · ` : ""}<a href="/costs/">Buying costs</a> · <a href="/ownership/">Who can own</a> · <a href="/methodology/">How we check</a></p>`,
        jsonld: [breadcrumbLD(cr2),
          { "@context": "https://schema.org", "@type": "ItemList", name: `${what} for sale ${where}`, numberOfItems: list.length, itemListElement: list.slice(0, 30).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + listingPath(p), name: p.name })) },
          { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a2]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a2 } })) }],
      }));
    }
  }

  /* ── 5. a page per type ── */
  for (const t of TYPES) {
    const list = inv.filter(p => typeOf(p)?.slug === t.slug);
    if (list.length < 2) continue;
    const url = typePath(t);
    const crumbs = [["/", "Home"], [url, t.label]];
    const cs = [...new Set(list.map(p => p.country))].sort();
    write(url, layout({
      title: `Beachfront ${t.label.toLowerCase()} for sale worldwide | ${BRAND}`,
      desc: `${list.length} beachfront ${t.label.toLowerCase()} for sale in ${cs.length} countries, from ${money(Math.min(...list.map(p => p.usd)))}.`,
      canonical: url, crumbs, image: "/" + list[0].img,
      alt: [{ lang: "en", href: url }, { lang: "es", href: esTypePath(t) }],
      body: `<h1>Beachfront ${esc(t.label.toLowerCase())} for sale</h1>
<p class="lead">${list.length} on the shore in ${cs.length} countries, from ${money(Math.min(...list.map(p => p.usd)))}.</p>
<p><a class="btn ghost" href="/?q=${encodeURIComponent(t.label.replace(/s$/, ""))}">Open this in the search</a></p>
${(() => {
  const v = list.map(p => p.usd).sort((a, b2) => a - b2);
  const med = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
  const wb = list.filter(p => p.built);
  return `<div class="stat">
<div><div class="k">Listings</div><div class="v">${list.length}</div><div class="s">in ${cs.length} ${cs.length === 1 ? "country" : "countries"}</div></div>
<div><div class="k">From</div><div class="v">${money(v[0])}</div></div>
<div><div class="k">Median</div><div class="v">${money(med)}</div></div>
${wb.length ? `<div><div class="k">Median per m² built</div><div class="v">${(() => { const w2 = wb.map(p => p.usd / p.built).sort((a, b2) => a - b2), k = w2.length; return money(Math.round(k % 2 ? w2[(k - 1) / 2] : (w2[k / 2 - 1] + w2[k / 2]) / 2)); })()}</div><div class="s">across ${wb.length} that state a size</div></div>` : ""}
</div>`;
})()}
${TYPE_CHECK[t.slug] ? `<h2>What to check before buying</h2><p>${esc(TYPE_CHECK[t.slug][0])}</p>` : ""}
<h2>By country</h2><p>${cs.map(c => `<a href="${countryPath(c)}${subsetsOf(byCountry(c)).some(x => x.kind === "type" && x.key === t.slug) ? t.slug + "/" : ""}">${esc(c)} (${list.filter(p => p.country === c).length})</a>`).join(" · ")}</p>
<h2>The listings</h2>${grid(list)}`,
      jsonld: [breadcrumbLD(crumbs)],
    }));
  }

  /* ── 6. the country index ── */
  {
    const url = "/countries/";
    const crumbs = [["/", "Home"], [url, "Countries"]];
    write(url, layout({
      title: `Beachfront property by country: all ${countries.length} | ${BRAND}`,
      desc: `Every country where we can prove a property is on the beach: ${countries.length} of them, ${inv.length} listings, with closing costs and foreign-ownership rules for each.`,
      canonical: url, crumbs,
      alt: [{ lang: "en", href: url }, { lang: "es", href: "/es/paises/" }],
      body: `<h1>Every country we cover</h1>
<p class="lead">${countries.length} countries, ${inv.length} listings. For each one we publish what a foreigner can legally hold and what it costs to close, because those two facts decide more beachfront purchases than the price does. The cheapest country to buy in is rarely the cheapest country to own in.</p>
<nav class="jump" aria-label="Jump to a region">${regions.map(r => `<a href="#${slug(r)}">${esc(r)}</a>`).join("")}<a href="#extremes">The extremes</a></nav>
${(() => {
  const direct = OWN_RULES.filter(r => r[2] === "direct").map(r => r[1]).filter(c => countries.includes(c));
  const structure = OWN_RULES.filter(r => r[2] === "structure").map(r => r[1]).filter(c => countries.includes(c));
  const costed = countries.filter(c => COSTS[c]);
  const cheapClose = costed.slice().sort((a, b) => COSTS[a].lo - COSTS[b].lo)[0];
  const dearClose = costed.slice().sort((a, b) => COSTS[b].hi - COSTS[a].hi)[0];
  return `<div class="stat">
<div><div class="k">Countries</div><div class="v">${countries.length}</div><div class="s">across ${regions.length} regions</div></div>
<div><div class="k">Own it outright</div><div class="v">${direct.length}</div><div class="s">same title as a citizen</div></div>
<div><div class="k">Land cannot be foreign-owned</div><div class="v">${structure.length}</div><div class="s">a lease or a company instead</div></div>
<div><div class="k">Cheapest to close</div><div class="v">${esc(cheapClose)}</div><div class="s">from ${COSTS[cheapClose].lo}% of the price</div></div>
<div><div class="k">Dearest to close</div><div class="v">${esc(dearClose)}</div><div class="s">up to ${COSTS[dearClose].hi}%</div></div>
</div>`;
})()}
${regions.map(r => {
        const cs = [...new Set(byRegion(r).map(p => p.country))].sort();
        return `<h2 id="${slug(r)}">${esc(r)}</h2>
<p class="note">${cs.length} ${cs.length === 1 ? "country" : "countries"}, ${byRegion(r).length} listings, from ${money(Math.min(...byRegion(r).map(p => p.usd)))}.</p>
<div class="tbl"><table class="resp"><thead><tr><th>Country</th><th>Listings</th><th>From</th><th>Closing costs</th><th>On $300,000</th><th>Foreign ownership</th></tr></thead><tbody>${cs.map(c => {
          const l = byCountry(c), co = COSTS[c], rule = OWN_RULES.find(x => x[1] === c), k = rule ? rule[2] : "conditional";
          return `<tr><td data-l="Country"><a href="${countryPath(c)}">${l[0].flag} ${esc(c)}</a></td><td data-l="Listings">${l.length}</td><td data-l="From">${money(Math.min(...l.map(p => p.usd)))}</td><td data-l="Closing costs">${co ? `${co.lo}–${co.hi}%` : "—"}</td><td data-l="On $300,000">${co ? `${money(Math.round(300000 * co.lo / 100))} to ${money(Math.round(300000 * co.hi / 100))}` : "—"}</td><td data-l="Ownership"><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
        }).join("")}</tbody></table></div>`;
      }).join("")}
<h2 id="extremes">The extremes</h2>
${(() => {
  const rows = countries.map(c => {
    const l = byCountry(c);
    return { c, n: l.length, lo: Math.min(...l.map(p => p.usd)), hi: Math.max(...l.map(p => p.usd)), flag: l[0].flag };
  });
  const cheap = rows.slice().sort((a, b) => a.lo - b.lo).slice(0, 5);
  const dear = rows.slice().sort((a, b) => b.hi - a.hi).slice(0, 5);
  const deep = rows.slice().sort((a, b) => b.n - a.n).slice(0, 5);
  const thin = rows.filter(r => r.n <= 2).map(r => r.c);
  const col = (h, items) => `<div><h3>${esc(h)}</h3><ul class="plain">${items}</ul></div>`;
  return `<div class="hero" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px">
${col("Cheapest entry", cheap.map(r => `<li><a href="${countryPath(r.c)}">${r.flag} ${esc(r.c)}</a> <span class="note">from ${money(r.lo)}</span></li>`).join(""))}
${col("Dearest we list", dear.map(r => `<li><a href="${countryPath(r.c)}">${r.flag} ${esc(r.c)}</a> <span class="note">to ${money(r.hi)}</span></li>`).join(""))}
${col("Most to choose from", deep.map(r => `<li><a href="${countryPath(r.c)}">${r.flag} ${esc(r.c)}</a> <span class="note">${r.n} listings</span></li>`).join(""))}
</div>
<p class="note">${thin.length} ${thin.length === 1 ? "country has" : "countries have"} two listings or fewer, which is a placeholder rather than coverage: ${thin.map(c => `<a href="${countryPath(c)}">${esc(c)}</a>`).join(" · ")}. <a href="/coverage/">Where this index is thin, and why.</a></p>`;
})()}`,
      jsonld: [breadcrumbLD(crumbs)],
    }));
  }

  return { out, inv, countries, regions, cheapest, layout, breadcrumbLD, grid, write, byCountry, byRegion };
}

export { layout, breadcrumbLD, tile, grid, COASTS, coastPath, COAST_ES };
