/* The map, the feeds, the sitemaps and the Cloudflare config files. */
import fs from "node:fs";
import path from "node:path";
import { esc, slug, money, bandOf, typeOf, listingPath, countryPath, SITE, BRAND } from "./lib.mjs";

export function generateExtras(ctx) {
  const { root, inv, countries, regions, cheapest, layout, breadcrumbLD, write, out, COORDS } = ctx;
  const H = ["/", "Home"];

  /* ── map data ── */
  const pins = inv.filter(p => COORDS.byId[p.id]).map(p => ({
    i: p.id, n: p.name, f: p.flag, c: p.country, l: p.loc, u: p.usd,
    t: p.type, g: p.img, h: listingPath(p),
    y: COORDS.byId[p.id].lat, x: COORDS.byId[p.id].lon,
  }));
  fs.writeFileSync(path.join(root, "public/map.json"), JSON.stringify(pins));

  /* ── the map page ── */
  {
    const url = "/map/";
    const crumbs = [H, [url, "Map"]];
    write(url, layout({
      title: `Map of beachfront property for sale worldwide | ${BRAND}`,
      desc: `All ${pins.length} beachfront properties on one map, with satellite view so you can check the shoreline yourself before you contact anyone.`,
      canonical: url, crumbs,
      alt: [{ lang: "en", href: "/map/" }, { lang: "es", href: "/es/mapa/" }],
      body: `<h1>Every listing on the map</h1>
<p class="lead">All ${pins.length} properties, ${countries.length} countries. Switch to satellite and look at the shoreline yourself: whether a road, a seawall or a dune sits between the plot and the water is something you can see from here in ten seconds, and it is the single most useful check you can make before contacting anyone.</p>
<p id="onlyc" class="note" hidden>Showing only <b></b>. <a href="/map/">Show every country</a></p>
<p id="inview" class="note" aria-live="polite" style="min-height:1.5em"></p>
<p class="fbar" style="margin:0 0 10px"><label for="mapmax" class="note">Show</label> <select id="mapmax" style="padding:8px;border:1px solid var(--line2);border-radius:9px;font:inherit;background:var(--surface);color:var(--ink)"><option value="">every price</option><option value="100000">under $100,000</option><option value="250000">under $250,000</option><option value="500000">under $500,000</option><option value="1000000">under $1,000,000</option><option value="-1000000">$1,000,000 and up</option></select> <button type="button" id="mapfs" style="font:inherit;font-size:13px;border:1px solid var(--line2);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 12px;min-height:36px;cursor:pointer">Full screen</button></p>
<div id="map" role="region" aria-label="Map of every listing; the table below lists what is in view" style="height:min(70vh,640px);border:1px solid var(--line);border-radius:var(--r);background:var(--sunk2)"></div>
<div id="list" style="margin-top:14px"></div>
<p class="note" style="margin-top:10px">A blue circle with a number is that many listings close together: click it to zoom in. A single pin is one listing; click it for the photo, price and a link to its page.</p>
<p class="note" style="margin-top:10px">Pins are placed at the locality the seller names, not at the plot boundary, because almost no seller publishes an exact address. Treat a pin as "this village, on this stretch of coast", and use the satellite layer plus the seller's own photos to place it precisely. Where we know the plot is separated from the water by a road, the listing page says so.</p>
<p><a class="btn ghost" href="/countries/">Browse by country instead</a> <a class="btn ghost" href="/">Use the filters</a></p>
<link rel="preconnect" href="https://cdnjs.cloudflare.com" crossorigin>
<link rel="preconnect" href="https://tile.openstreetmap.org" crossorigin>
<link rel="dns-prefetch" href="https://server.arcgisonline.com">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
<style>
/* Leaflet draws its own attribution bar and its own "Leaflet" link, and both
   failed axe on /map/: the link was told apart from the text beside it by
   colour alone, and in dark mode the site's own link colour left it at about
   1.9:1 against the bar. Found by the crawl on 23 November 2026. The bar stays
   light in both schemes, which is also what keeps it readable over the tiles.
   This block sits after leaflet.min.css on purpose: it loses to it otherwise. */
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
  if(!window.L){document.getElementById("map").innerHTML='<p style="padding:20px">The map could not load. <a href="/countries/">Browse by country</a> instead.</p>';return;}
  var map=L.map("map",{scrollWheelZoom:false}).setView([12,20],2);
  var street=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; OpenStreetMap contributors'});
  var sat=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:18,attribution:'Imagery &copy; Esri, Maxar, Earthstar Geographics'});
  street.addTo(map);
  L.control.layers({"Map":street,"Satellite":sat},null,{collapsed:false}).addTo(map);
  map.on("click",function(){map.scrollWheelZoom.enable()});
  fetch("/map.json").then(function(r){return r.json()}).then(function(d){
    var cluster=L.markerClusterGroup({maxClusterRadius:38}),all=d,onlyC=new URLSearchParams(location.search).get("c")||"";
    if(onlyC&&!all.some(function(p){return p.c===onlyC}))onlyC="";
    if(onlyC){var oc=document.getElementById("onlyc");oc.hidden=false;oc.querySelector("b").textContent=onlyC;}
    function draw(){cluster.clearLayers();var mx=+document.getElementById("mapmax").value||0;
    d=all.filter(function(p){return (!onlyC||p.c===onlyC)&&(!mx||(mx>0?p.u<mx:p.u>=-mx))});
    d.forEach(function(p){
      var m=L.marker([p.y,p.x],{title:p.n});
      m.bindPopup('<div style="min-width:190px"><img src="/'+p.g+'" alt="'+p.n.replace(/"/g,"").replace(/</g,"")+'" style="width:100%;border-radius:8px;display:block;margin-bottom:6px" loading="lazy"><strong>'+p.f+" "+p.n.replace(/</g,"")+'</strong><br><span class="mploc">'+p.l.replace(/</g,"")+'</span><br><strong>$'+p.u.toLocaleString("en-US")+'</strong><br><a href="'+p.h+'">Open the listing</a></div>');
      cluster.addLayer(m);
    });if(window._mapReady)refresh();}
    draw();document.getElementById("mapmax").addEventListener("change",draw);
    var fsb=document.getElementById("mapfs"),me=document.getElementById("map");
    if(fsb){if(!me.requestFullscreen&&!me.webkitRequestFullscreen)fsb.hidden=true;fsb.onclick=function(){(me.requestFullscreen||me.webkitRequestFullscreen).call(me);};
      document.addEventListener("fullscreenchange",function(){setTimeout(function(){map.invalidateSize()},200)});}
    map.addLayer(cluster);
    document.querySelectorAll(".leaflet-control-zoom-in").forEach(function(a){a.setAttribute("aria-label","Zoom in")});
    document.querySelectorAll(".leaflet-control-zoom-out").forEach(function(a){a.setAttribute("aria-label","Zoom out")});
    try{map.fitBounds(cluster.getBounds().pad(0.1))}catch(e){}
    /* move the map, and the list below it becomes the search result */
    var iv=document.getElementById("inview"),ls=document.getElementById("list");
    function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
    function refresh(){
      var b=map.getBounds();
      var vis=d.filter(function(p){return b.contains([p.y,p.x])});
      iv.textContent=vis.length?vis.length+" of "+d.length+" listings are in this view, from $"+Math.min.apply(null,vis.map(function(p){return p.u})).toLocaleString("en-US"):"Nothing in this view. Zoom out or drag the map.";
      vis.sort(function(a,b2){return a.u-b2.u});
      ls.innerHTML=vis.length?'<div class="tbl"><table><thead><tr><th>Listing</th><th>Where</th><th>Asking</th></tr></thead><tbody>'+
        vis.slice(0,40).map(function(p){return '<tr><td><a href="'+p.h+'">'+esc(p.n)+'</a></td><td>'+p.f+' '+esc(p.l)+'</td><td>$'+p.u.toLocaleString("en-US")+'</td></tr>'}).join("")+
        '</tbody></table></div>'+(vis.length>40?'<p class="note">Showing the 40 cheapest of '+vis.length+'. Zoom in to narrow it.</p>':""):"";
    }
    map.on("moveend zoomend",refresh);window._mapReady=1;refresh();
  }).catch(function(){document.getElementById("map").innerHTML='<p style="padding:20px">The listings could not load. <a href="/countries/">Browse by country</a> instead.</p>'});
})();
</script>`,
      jsonld: [breadcrumbLD(crumbs)],
    }));
  }

  /* ── listings.json, the open dataset ── */
  const shoreOfX = p => {
    const t = `${p.evid || ""} ${p.note || ""} ${p.name || ""}`.toLowerCase();
    if (/cliff|rock shore|rocky shore|on the rocks|\brock\b|\bcove\b/.test(t) && !/sand/.test(t)) return "rock";
    if (/sand|beach|playa|praia|spiaggia|areia|arena|plage/.test(t)) return "sand";
    return "not stated";
  };
  fs.writeFileSync(path.join(root, "public/listings.json"), JSON.stringify({
    name: BRAND,
    about: "Beachfront property for sale, where the seller's own page says the property is on the beach. Free to use with attribution and a link to onlybeachfronthomes.com.",
    licence: "Attribution required. The research, the structure and the rejections are ours; prices and descriptions are the sellers', quoted.",
    generated: new Date().toISOString().slice(0, 10),
    count: inv.length,
    countries: countries.length,
    listings: inv.map(p => ({
      id: p.id, name: p.name, country: p.country, region: p.region, location: p.loc,
      price_usd: p.usd, price_local: p.local, type: p.type,
      bedrooms: p.bd, bathrooms: p.ba, built_m2: p.built, plot_m2: p.land,
      beach_frontage_m: p.frontage,
      usd_per_m2_built: p.built ? Math.round(p.usd / p.built) : null,
      usd_per_m_beach_frontage: p.frontage ? Math.round(p.usd / p.frontage) : null,
      foreign_ownership: p.own, tenure: p.tenure,
      shore: shoreOfX(p),
      rank_in_country: inv.filter(x => x.country === p.country && x.usd < p.usd).length + 1,
      listings_in_country: inv.filter(x => x.country === p.country).length,
      evidence_quote: p.evid, evidence_source: p.src,
      seller: p.seller, seller_url: p.url,
      page: SITE + listingPath(p), photo: SITE + "/" + p.img,
      lat: COORDS.byId[p.id] ? COORDS.byId[p.id].lat : null,
      lon: COORDS.byId[p.id] ? COORDS.byId[p.id].lon : null,
      coordinate_precision: COORDS.byId[p.id] ? "locality, not plot" : null,
      added: p.added, caveat: p.note || null,
      seller_advert: p.down ? "not found on " + p.down : "live or not yet checked",
      ready_to_move_in: !p.np,
    })),
  }, null, 1));

  /* ── the two tables as CSV, because a journalist or an analyst will not
        scrape an HTML table and should not have to ── */
  {
    const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const { COSTS, OWN_RULES } = ctx;
    const costRows = [["country", "acquisition_cost_low_pct", "acquisition_cost_high_pct", "components", "recurring"]];
    for (const c of Object.keys(COSTS).sort()) {
      const x = COSTS[c];
      costRows.push([c, x.lo, x.hi, x.items.join(" | "), x.annual]);
    }
    fs.writeFileSync(path.join(root, "public/buying-costs.csv"),
      costRows.map(r => r.map(q).join(",")).join("\n") + "\n");

    const ownRows = [["country", "category", "what_a_foreigner_can_hold"]];
    for (const r of OWN_RULES.slice().sort((a, b) => a[1].localeCompare(b[1]))) ownRows.push([r[1], r[2], r[3]]);
    fs.writeFileSync(path.join(root, "public/foreign-ownership.csv"),
      ownRows.map(r => r.map(q).join(",")).join("\n") + "\n");

    const listRows = [["id", "name", "country", "location", "price_usd", "price_local", "type", "shore",
      "beds", "baths", "built_m2", "plot_m2", "beach_frontage_m", "usd_per_m_frontage",
      "foreign_ownership", "evidence_quote", "evidence_source", "seller", "seller_url", "page", "lat", "lon", "added"]];
    for (const p of inv) listRows.push([p.id, p.name, p.country, p.loc, p.usd, p.local, p.type, shoreOfX(p),
      p.bd, p.ba, p.built, p.land, p.frontage, p.frontage ? Math.round(p.usd / p.frontage) : "",
      p.own, p.evid, p.src, p.seller, p.url, SITE + listingPath(p),
      COORDS.byId[p.id] ? COORDS.byId[p.id].lat : "", COORDS.byId[p.id] ? COORDS.byId[p.id].lon : "", p.added]);
    fs.writeFileSync(path.join(root, "public/listings.csv"),
      listRows.map(r => r.map(q).join(",")).join("\n") + "\n");
  }

  /* ── RSS of what is new ── */
  {
    const recent = inv.slice().sort((a, b) => String(b.added).localeCompare(String(a.added))).slice(0, 40);
    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${BRAND}: new beachfront listings</title>
<link>${SITE}/</link>
<description>Property where the seller's own page says the sea is in front of it.</description>
<language>en</language>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${recent.map(p => `<item>
<title>${esc(p.name)} — ${money(p.usd)}</title>
<link>${SITE}${listingPath(p)}</link>
<guid isPermaLink="true">${SITE}${listingPath(p)}</guid>
<pubDate>${new Date(p.added + "T09:00:00Z").toUTCString()}</pubDate>
<description>${esc(`${p.flag} ${p.loc}, ${p.country}. ${money(p.usd)}. ${p.evid.slice(0, 220)}`)}</description>
<category>${esc(p.country)}</category>
<enclosure url="${SITE}/${p.img}" type="image/webp" length="${(() => { try { return fs.statSync(path.join(root, "public", p.img)).size } catch { return 0 } })()}"/>
</item>`).join("\n")}
</channel></rss>`;
    fs.writeFileSync(path.join(root, "public/feed.xml"), rss);
  }

  /* ── the small files a site is expected to serve ── */
  {
    fs.writeFileSync(path.join(root, "public/site.webmanifest"), JSON.stringify({
      name: BRAND, short_name: "Beachfront", start_url: "/", display: "browser",
      background_color: "#f7f6f3", theme_color: "#08213f",
      description: "An index of property that is actually on the beach.",
      icons: [{ src: "/img/social.jpg", sizes: "1200x630", type: "image/jpeg" }],
    }));

    /* A browser search plugin costs nothing and puts the index one keystroke
       away for anyone who uses it twice. */
    fs.writeFileSync(path.join(root, "public/opensearch.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
<ShortName>Beachfront</ShortName>
<Description>Search ${inv.length} verified beachfront properties</Description>
<InputEncoding>UTF-8</InputEncoding>
<Url type="text/html" method="get" template="${SITE}/?q={searchTerms}"/>
</OpenSearchDescription>`);

    fs.mkdirSync(path.join(root, "public/.well-known"), { recursive: true });
    const year = new Date().getFullYear() + 1;
    fs.writeFileSync(path.join(root, "public/.well-known/security.txt"),
      `Contact: mailto:hello@onlybeachfronthomes.com\nExpires: ${year}-01-01T00:00:00.000Z\nPreferred-Languages: en, es\nCanonical: ${SITE}/.well-known/security.txt\n`);

    fs.writeFileSync(path.join(root, "public/humans.txt"),
      `/* the index */\nListings: ${inv.length}\nCountries: ${countries.length}\nRejections published: ${(ctx.REJECTED || []).length}\nCheapest proven beachfront: ${money(cheapest)}\nMethod: ${SITE}/methodology/\nCriterion: ${SITE}/beachfront-criteria/\nBuilt: ${new Date().toISOString().slice(0, 10)}\n`);

    /* The rejections as data. An index that publishes its refusals should let
       someone else check them without scraping a table out of a page. */
    const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const rej = (ctx.REJECTED || []).map(r => [r.p, r.price, r.why].map(q).join(","));
    fs.writeFileSync(path.join(root, "public/rejected.csv"),
      ["property,asking_price,why_it_is_not_listed", ...rej].join("\n") + "\n");
  }

  /* ── sitemaps: one index, two children ── */
  {
    const homes = out.filter(o => o.loc.startsWith("/home/"));
    const spanish = out.filter(o => o.loc.startsWith("/es/"));
    const pages = out.filter(o => !o.loc.startsWith("/home/") && !o.loc.startsWith("/es/"));
    const today = new Date().toISOString().slice(0, 10);
    /* lastmod that means something. A page that lists homes changed when the
       newest home on it was added; stamping every page with the build date
       teaches Google to ignore the field. Pages that list no home keep the
       build date. */
    const addedById = new Map(inv.map(p => [String(p.id), p.added]));
    for (const o of out) {
      if (o.lastmod || o.loc.startsWith("/home/")) continue;
      try {
        const html = fs.readFileSync(path.join(root, "public", o.loc, o.loc.endsWith("/") ? "index.html" : ""), "utf8");
        let best = "";
        for (const m of html.matchAll(/href="\/(?:es\/|de\/|fr\/)?(?:home|casa|haus|maison)\/[^"]*?-(\d+)\/"/g)) {
          const d = addedById.get(m[1]);
          if (d && d > best) best = d;
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(best)) o.lastmod = best;
      } catch { /* not a file we wrote: keep the build date */ }
    }
    const urlset = items => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items.map(o => `<url><loc>${SITE}${o.loc}</loc><lastmod>${o.lastmod || today}</lastmod></url>`).join("\n")}
</urlset>`;
    /* The listing sitemap carries the photograph as well. Every one of these
       images is a real picture from the seller's page, which is the only kind
       this index publishes, so there is no reason to keep them out of search. */
    const byLoc = new Map(inv.map(p => [listingPath(p), p]));
    const homesXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${homes.map(o => {
      const p = byLoc.get(o.loc);
      return `<url><loc>${SITE}${o.loc}</loc><lastmod>${o.lastmod || today}</lastmod>${p ? `<image:image><image:loc>${SITE}/${p.img}</image:loc><image:title>${esc(p.name)}</image:title></image:image>` : ""}</url>`;
    }).join("\n")}
</urlset>`;
    fs.writeFileSync(path.join(root, "public/sitemap-homes.xml"), homesXml);
    fs.writeFileSync(path.join(root, "public/sitemap-es.xml"), urlset(spanish));
    fs.writeFileSync(path.join(root, "public/sitemap-pages.xml"), urlset([{ loc: "/", lastmod: today }, ...pages]));
    fs.writeFileSync(path.join(root, "public/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<sitemap><loc>${SITE}/sitemap-pages.xml</loc><lastmod>${today}</lastmod></sitemap>
<sitemap><loc>${SITE}/sitemap-homes.xml</loc><lastmod>${today}</lastmod></sitemap>
<sitemap><loc>${SITE}/sitemap-es.xml</loc><lastmod>${today}</lastmod></sitemap>
</sitemapindex>`);
    fs.writeFileSync(path.join(root, "public/robots.txt"), `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);
    /* IndexNow key (the same shared key Carlos's other sites use) and llms.txt for AI assistants.
       llms.txt is written from what this build just produced: the live listing count and the real
       titles of the pages, so it cannot go stale or say anything the site does not. */
    fs.writeFileSync(path.join(root, "public/fcdc92d250795ee289a08d2647acd7ae.txt"), "fcdc92d250795ee289a08d2647acd7ae");
    {
      const titleOf = loc => {
        try {
          const h = fs.readFileSync(path.join(root, "public", loc, loc.endsWith("/") ? "index.html" : ""), "utf8");
          const m = h.match(/<title>([^<]*)<\/title>/i);
          return m ? m[1].replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim() : "";
        } catch { return ""; }
      };
      const home = titleOf("/");
      const desc = (() => {
        try {
          const h = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
          const m = h.match(/<meta name="description" content="([^"]*)"/i);
          return m ? m[1].replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'") : "";
        } catch { return ""; }
      })();
      const lines = ["# OnlyBeachfrontHomes", ""];
      if (desc) lines.push("> " + desc, "");
      if (home) lines.push(home, "");
      lines.push(`The index currently lists ${homes.length} beachfront homes for sale.`, "");
      lines.push("## Pages", "", `- [Home](${SITE}/)`);
      for (const o of pages.slice(0, 60)) { const t = titleOf(o.loc); if (t) lines.push(`- [${t}](${SITE}${o.loc})`); }
      lines.push("", "## More", "", `- Sitemap: ${SITE}/sitemap.xml`, `- Spanish version: ${SITE}/es/`, "");
      fs.writeFileSync(path.join(root, "public/llms.txt"), lines.join("\n"));
    }
    return { homes: homes.length, pages: pages.length + 1, spanish: spanish.length };
  }
}
