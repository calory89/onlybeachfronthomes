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
      body: `<h1>Every listing on the map</h1>
<p class="lead">All ${pins.length} properties, ${countries.length} countries. Switch to satellite and look at the shoreline yourself: whether a road, a seawall or a dune sits between the plot and the water is something you can see from here in ten seconds, and it is the single most useful check you can make before contacting anyone.</p>
<div id="map" style="height:min(70vh,640px);border:1px solid var(--line);border-radius:var(--r);background:var(--sunk2)"></div>
<p class="note" style="margin-top:10px">Pins are placed at the locality the seller names, not at the plot boundary, because almost no seller publishes an exact address. Treat a pin as "this village, on this stretch of coast", and use the satellite layer plus the seller's own photos to place it precisely. Where we know the plot is separated from the water by a road, the listing page says so.</p>
<p><a class="btn ghost" href="/countries/">Browse by country instead</a> <a class="btn ghost" href="/">Use the filters</a></p>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css">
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
    var cluster=L.markerClusterGroup({maxClusterRadius:38});
    d.forEach(function(p){
      var m=L.marker([p.y,p.x],{title:p.n});
      m.bindPopup('<div style="min-width:190px"><img src="/'+p.g+'" alt="" style="width:100%;border-radius:8px;display:block;margin-bottom:6px" loading="lazy"><strong>'+p.f+" "+p.n.replace(/</g,"")+'</strong><br><span style="color:#777">'+p.l.replace(/</g,"")+'</span><br><strong>$'+p.u.toLocaleString("en-US")+'</strong><br><a href="'+p.h+'">Open the listing</a></div>');
      cluster.addLayer(m);
    });
    map.addLayer(cluster);
    try{map.fitBounds(cluster.getBounds().pad(0.1))}catch(e){}
  }).catch(function(){document.getElementById("map").innerHTML='<p style="padding:20px">The listings could not load. <a href="/countries/">Browse by country</a> instead.</p>'});
})();
</script>`,
      jsonld: [breadcrumbLD(crumbs)],
    }));
  }

  /* ── listings.json, the open dataset ── */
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
      evidence_quote: p.evid, evidence_source: p.src,
      seller: p.seller, seller_url: p.url,
      page: SITE + listingPath(p), photo: SITE + "/" + p.img,
      lat: COORDS.byId[p.id] ? COORDS.byId[p.id].lat : null,
      lon: COORDS.byId[p.id] ? COORDS.byId[p.id].lon : null,
      coordinate_precision: COORDS.byId[p.id] ? "locality, not plot" : null,
      added: p.added, caveat: p.note || null,
    })),
  }, null, 1));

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
</item>`).join("\n")}
</channel></rss>`;
    fs.writeFileSync(path.join(root, "public/feed.xml"), rss);
  }

  /* ── sitemaps: one index, two children ── */
  {
    const homes = out.filter(o => o.loc.startsWith("/home/"));
    const pages = out.filter(o => !o.loc.startsWith("/home/"));
    const today = new Date().toISOString().slice(0, 10);
    const urlset = items => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items.map(o => `<url><loc>${SITE}${o.loc}</loc><lastmod>${o.lastmod || today}</lastmod></url>`).join("\n")}
</urlset>`;
    fs.writeFileSync(path.join(root, "public/sitemap-homes.xml"), urlset(homes));
    fs.writeFileSync(path.join(root, "public/sitemap-pages.xml"), urlset([{ loc: "/", lastmod: today }, ...pages]));
    fs.writeFileSync(path.join(root, "public/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<sitemap><loc>${SITE}/sitemap-pages.xml</loc><lastmod>${today}</lastmod></sitemap>
<sitemap><loc>${SITE}/sitemap-homes.xml</loc><lastmod>${today}</lastmod></sitemap>
</sitemapindex>`);
    fs.writeFileSync(path.join(root, "public/robots.txt"), `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);
    return { homes: homes.length, pages: pages.length + 1 };
  }
}
