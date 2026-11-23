/* The written pages: the criterion, the method, the tables, the comparisons,
   the FAQ, and the pages that say who we are and how we make money.
   These are the pages that get linked to. The listings get found; the writing
   is what makes someone trust the listings. */
import { spaceHeadline, SPACE_EN } from "./space.mjs";
import { WRITTEN } from "./i18n.mjs";
import { esc, slug, money, OWN, TYPES, BANDS, bandOf, typeOf, countryPath, listingPath, regionPath, bandPath, SITE, BRAND, median } from "./lib.mjs";

const MAIL = "hello@onlybeachfronthomes.com";

export function generateContent(ctx) {
  const { INVENTORY, COSTS, OWN_RULES, REJECTED, layout, breadcrumbLD, grid, write, inv, countries, regions, cheapest } = ctx;
  const H = ["/", "Home"];
  const page = (url, label, title, desc, body, extra = []) => write(url, layout({
    title, desc, canonical: url, crumbs: [H, [url, label]], body,
    alt: WRITTEN[url] ? [{ lang: "en", href: url }, { lang: "es", href: WRITTEN[url] }] : [],
    jsonld: [breadcrumbLD([H, [url, label]]), ...extra],
  }));

  /* ── the criterion: the whole reason the site exists ── */
  page("/beachfront-criteria/", "Our criterion",
    `What counts as beachfront, and what we reject | ${BRAND}`,
    `Our test is one sentence: the seller's own page has to say the property is on the beach. Portal tags do not count, "5 minutes away" does not count, and a public road between the plot and the sand is a rejection.`,
    `<h1>What counts as beachfront here</h1>
<p class="lead">Every property index says it has beachfront listings. Almost none of them will tell you what they mean by it. Here is ours, in one sentence: <strong>the seller's own page has to say, in its own words, that the property is on the beach, the shore or the water.</strong></p>
<h2>Why the seller's words and not the portal's tag</h2>
<p>Large property portals let the person uploading a listing tick a "beachfront" box, and many of them also apply the tag automatically from a postcode or a development name. We have read hundreds of listings tagged beachfront whose own description said "a five-minute stroll to the sand". The tag is a filter for the portal's benefit, not a statement anyone will stand behind. The description is written by the agency that has to answer the phone when you arrive and find a dual carriageway in front of the house. So we quote the description and ignore the tag.</p>
<h2>What we accept</h2>
<ul class="plain">
<li>"Absolute beachfront", "directly on the beach", "the sand is your garden", "frontline to the beach".</li>
<li>A stated figure of beach frontage, such as "380 m frontage" or "over 100 metres of private beach".</li>
<li>A description that puts the plot boundary at the water: "stretches from the main road directly to the beach".</li>
<li>"Oceanfront" or "suspended over the ocean" on a rock shore, where there is no sand but the water is the boundary.</li>
</ul>
<h2>What we reject, however good the property is</h2>
<ul class="plain">
<li>"Five minutes from the beach", "walking distance", "a short stroll", "beach access nearby".</li>
<li>"Sea views", "panoramic ocean views", "overlooking the bay". A view is not a frontage.</li>
<li>"Almost on the beach", "one house back from the beach". We have seen both, word for word.</li>
<li>A public road, a coastal road or a seawall between the plot and the sand, even when the seller still calls it beachfront.</li>
<li>A marina or a lagoon berth sold as waterfront, where you reach the beach by boat.</li>
<li>A listing whose only images are CGI renders, or a photo of the area rather than the property.</li>
</ul>
<h2>The road rule cost us a country</h2>
<p>We researched Japan properly and published nothing. On the accessible Japanese coast, a public coastal road or a seawall runs between private plots and the water almost everywhere. The two strongest candidates we found were advertised as oceanfront and as beachfront, and both disclosed the coastal road in their own text, one of them in the same paragraph. Under this criterion they are rejections, so Japan has no listings here. We would rather cover ${countries.length} countries honestly than ${countries.length + 1} with an asterisk.</p>
<h2>Everything else we check before a listing goes up</h2>
<ul class="plain">
<li>The link answers, and it still shows that listing rather than a search page.</li>
<li>The photo downloads as real image bytes from the seller's own page. A 225-byte placeholder is how fake inventory gets in.</li>
<li>The price is the seller's, in the seller's currency, converted at a dated rate.</li>
<li>What a foreigner can legally hold in that country, which is often not freehold.</li>
<li>What it costs to close, which ranges from about 1% to 21% depending on the country.</li>
</ul>
<p><a class="btn" href="/rejected/">See what we turned down</a> <a class="btn ghost" href="/methodology/">Read the full method</a></p>`);

  /* ── the rejections, published ── */
  {
    const url = "/rejected/";
    page(url, "What we turned down",
      `${REJECTED.length} properties that said beachfront and were not | ${BRAND}`,
      `Published rejections: ${REJECTED.length} properties marketed as beachfront that failed our test, with the seller's own wording and the reason.`,
      `<h1>${REJECTED.length} properties that called themselves beachfront</h1>
<p class="lead">No index publishes its rejections. We do, because the rejections are the argument. Each of these was marketed as beachfront or waterfront, and each failed on the seller's own words.</p>
<p>Turning things down is most of the work. On 22 November 2026 we read 9,700 adverts on the three portals that allow it, opened 2,900, found 213 that said where the building stands rather than what can be seen from it, and published 63. Fewer than one in a hundred. <a href="/methodology/">The whole funnel, step by step, is on the method page.</a></p>
${(() => {
  const cat = r => {
    const w = (r.why || "").toLowerCase();
    if (/\b\d+\s*(m|km|metre|meter|minute)/.test(w) || /distance/.test(w)) return "A stated distance";
    if (/view/.test(w)) return "A view, not a frontage";
    if (/road|promenade|malec|path|railway|seawall|boardwalk|cycle/.test(w)) return "Something in between";
    if (/heading|title|tag/.test(w)) return "A tag or a heading, not a description";
    if (/contradict|two claims|same text|disagree|conflict/.test(w)) return "The listing contradicts itself";
    return "Other";
  };
  const g = {};
  REJECTED.forEach(r => (g[cat(r)] = g[cat(r)] || []).push(r));
  const order = Object.keys(g).sort((a, b) => g[b].length - g[a].length);
  return `<div class="stat">${order.map(k => `<div><div class="k">${esc(k)}</div><div class="v">${g[k].length}</div></div>`).join("")}</div>
${order.map(k => `<h2>${esc(k)}</h2>
<div class="tbl"><table class="resp"><thead><tr><th>Property</th><th>Asking</th><th>Why it is not here</th></tr></thead><tbody>
${g[k].map(r => `<tr><td data-l="Property">${esc(r.p)}</td><td data-l="Asking">${esc(r.price)}</td><td data-l="Why">${esc(r.why)}</td></tr>`).join("")}
</tbody></table></div>`).join("")}`;
})()}
<p class="note" style="margin-top:18px">We name the property and the reason, never the individual agent. Several of these are good properties at fair prices. They are simply not on the beach, and this index only has one job.</p>
<p><a href="/beachfront-criteria/">The criterion these failed</a></p>`);
  }

  /* ── closing costs, every country, one table ── */
  {
    const url = "/costs/";
    const rows = countries.filter(c => COSTS[c]).sort((a, b) => COSTS[a].lo - COSTS[b].lo);
    page(url, "Buying costs",
      `What it costs to buy beachfront property, by country | ${BRAND}`,
      `Acquisition costs for a foreign buyer in ${rows.length} countries, from about 1% to 21% of the price, with the components named.`,
      `<h1>What you pay on top of the price</h1>
<p class="lead">The asking price is not what leaves your account. Across the ${rows.length} countries in this index, a foreign buyer's acquisition costs run from about 1% to 21% of the price. On a $300,000 beachfront house that is the difference between $3,000 and $63,000, and almost nobody puts it in the brochure.</p>
${(() => {
  const los = rows.map(c => COSTS[c].lo), his = rows.map(c => COSTS[c].hi);
  const cheap = rows[0], dear = rows.slice().sort((a, b) => COSTS[b].hi - COSTS[a].hi)[0];
  const med = median(los, false);
  return `<div class="stat">
<div><div class="k">Countries costed</div><div class="v">${rows.length}</div></div>
<div><div class="k">Cheapest to close</div><div class="v">${esc(cheap)}</div><div class="s">from ${COSTS[cheap].lo}%</div></div>
<div><div class="k">Dearest to close</div><div class="v">${esc(dear)}</div><div class="s">up to ${COSTS[dear].hi}%</div></div>
<div><div class="k">Median entry cost</div><div class="v">${med}%</div><div class="s">of the asking price</div></div>
<div><div class="k">On $300,000, median</div><div class="v">${money(Math.round(300000 * med / 100))}</div></div>
</div>`;
})()}
<div class="tbl"><table class="resp"><caption>Sorted by the cheapest end of the range. The column that decides it is the third one.</caption><thead><tr><th>Country</th><th>Cost to buy</th><th>On $300,000</th><th>Recurring</th></tr></thead><tbody>
${rows.map(c => {
        const x = COSTS[c], l = ctx.byCountry(c);
        return `<tr><td data-l="Country"><a href="${countryPath(c)}">${l[0] ? l[0].flag + " " : ""}${esc(c)}</a></td><td data-l="Cost to buy"><strong>${x.lo}–${x.hi}%</strong></td><td data-l="On $300,000">${money(Math.round(300000 * x.lo / 100))} to ${money(Math.round(300000 * x.hi / 100))}</td><td data-l="Recurring" class="note">${esc(x.annual)}</td></tr>`;
      }).join("")}
</tbody></table></div>
<h2>The expensive end, and why</h2>
<p><strong>Seychelles, 10% to 21%.</strong> A non-Seychellois needs government sanction for every purchase, and the sanction duty is 12% of market value on a house or bare land. On a condominium unit the same duty is 1.5%, which is a difference worth understanding before you choose what to buy.</p>
<p><strong>Mauritius, 11% to 13%.</strong> Registration duty for non-citizens went from 5% to 10% for deeds registered on or after 1 July 2026. Any guide still quoting 5% is out of date.</p>
<p><strong>England, Australia.</strong> Both add a surcharge aimed at non-resident buyers on top of the ordinary duty, which is what pushes an otherwise mid-range jurisdiction up the table.</p>
<h2>What these figures include</h2>
<p>Transfer tax or stamp duty, notary and registration, legal fees, and any foreign-buyer surcharge or approval fee. They exclude the estate agent's commission wherever the seller customarily pays it, and they exclude what you may owe on the way out: several countries withhold a slice of the sale price from a non-resident seller and settle up later.</p>
<p class="note">These are researched from tax authority publications and the large accounting firms' country summaries, not from agency marketing pages. They change, sometimes mid-year. Treat them as the number to check with a local notary, not as a quote.</p>
<p><a href="/ownership/">And here is who can own what</a> · <a href="/buying-costs.csv">the same table as CSV</a></p>`);
  }

  /* ── foreign ownership, every country ── */
  {
    const url = "/ownership/";
    const groups = ["direct", "conditional", "structure"];
    const titles = {
      direct: "You can own it outright",
      conditional: "You can own it, with conditions",
      structure: "You cannot hold the land. A lease or a company can",
    };
    page(url, "Who can own what",
      `Can a foreigner own beachfront property? By country | ${BRAND}`,
      `What a foreign buyer can actually hold in ${OWN_RULES.length} countries: freehold, permit-gated freehold, or a lease or company structure because the land cannot be foreign-owned.`,
      `<h1>What a foreigner can actually own</h1>
<p class="lead">On a beachfront purchase this matters more than the price. In some of these countries you take exactly the same title as a citizen. In others the land cannot be foreign-owned at all, and what changes hands is a lease or a shareholding. We put every country in one of three buckets and say what the catch is.</p>
${groups.map(g => {
        const rows = OWN_RULES.filter(r => r[2] === g).sort((a, b) => a[1].localeCompare(b[1]));
        if (!rows.length) return "";
        const cls = g === "direct" ? "ok" : g === "conditional" ? "warn" : "crit";
        return `<h2><span class="chip ${cls}">${esc(OWN[g][1])}</span> ${esc(titles[g])}</h2>
<p class="note">${esc(OWN[g][2])}</p>
<div class="tbl"><table class="resp"><tbody>${rows.map(r => {
          const has = countries.includes(r[1]);
          return `<tr><td data-l="Country" style="width:170px"><strong>${r[0]} ${has ? `<a href="${countryPath(r[1])}">${esc(r[1])}</a>` : esc(r[1])}</strong></td><td data-l="What applies">${esc(r[3])}</td></tr>`;
        }).join("")}</tbody></table></div>`;
      }).join("")}
<h2>Three traps that catch people on the coast specifically</h2>
<p><strong>The coastal strip is often not for sale at all.</strong> Many countries reserve a band above the high-water mark as state land: a dune reserve, an admiralty reserve, a maritime zone. A plot can be genuinely beachfront and still stop short of the water on the title plan. Ask for the survey diagram, not the brochure.</p>
<p><strong>Thresholds are set per state, not per country.</strong> Malaysia is the clearest case: the minimum price a foreigner must clear is set by each state, and a property priced below it simply cannot be sold to you, however willing both sides are.</p>
<p><strong>A lease is not a short freehold.</strong> Where the answer is 50 or 99 years, read what happens at renewal and who decides. In Indonesia, Vietnam, Thailand and Zanzibar the structure is normal and workable, but it is a different asset from freehold and should be priced as one.</p>
<p class="note">This is researched, published information, not legal advice, and we are not lawyers. Rules change and are applied locally. Use it to know which question to ask a notary in that country.</p>`);
  }

  /* ── FAQ with schema ── */
  {
    const url = "/faq/";
    const top = countries.map(c => [c, ctx.byCountry(c).length]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const qa = [
      ["What makes a property beachfront on this site?",
        `The seller's own page has to say so in its own words. A portal's beachfront tag does not count, "five minutes from the beach" does not count, and a public road between the plot and the sand is a rejection. We quote the sentence on every listing so you can judge it yourself.`],
      ["What is the cheapest beachfront property you have?",
        `${money(cheapest)}. There are ${inv.filter(p => p.usd < 100000).length} listings under $100,000 across the index. Anything cheaper than that which claims to be on the beach has, in our experience, turned out not to be.`],
      ...top.map(([c]) => {
        const r = OWN_RULES.find(x => x[1] === c);
        return [`Can a foreigner buy beachfront property in ${c}?`, r ? r[3] : `See the ${c} page for what a foreign buyer can hold.`];
      }),
      ["How much does buying cost on top of the price?",
        `Between about 1% and 21% of the price depending on the country. Seychelles and Mauritius are at the top, several Latin American and Balkan countries at the bottom. The full table, with the components named, is at /costs/.`],
      ["Do you charge buyers anything?",
        `No. There is no fee, no commission and no membership. We are not an estate agency and we do not represent the seller. Every listing links straight to whoever is selling it.`],
      ["Are these listings still available?",
        `Each one was live when we checked it, and the listing page shows that date. Property comes off the market without anyone telling us, so treat the link as the source of truth and tell us when one dies.`],
      ["Can I list my beachfront property here?",
        `Yes, if it passes the criterion. The form is at /submit/ and it asks for the three things we will not publish without: the sentence in your own listing that puts the property on the beach, a real photo, and a live link.`],
    ];
    page(url, "Questions",
      `Beachfront property questions, answered | ${BRAND}`,
      `What counts as beachfront, who can own it, what closing costs run to, and whether a foreigner can buy in Thailand, Indonesia, Greece and elsewhere.`,
      `<h1>Questions we get</h1>
${qa.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join("")}
<p class="note" style="margin-top:20px">Something missing? <a href="/contact/">Ask us</a> and the answer goes on this page.</p>`,
      [{
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      }]);
  }

  /* ── country against country ── */
  {
    /* The pairs people actually weigh against each other, first. A pure
       volume ranking produced eleven variations on Bulgaria, which is not
       a comparison anybody was looking for. */
    const WANTED = [
      ["Barbados", "Antigua and Barbuda"], ["Barbados", "Dominican Republic"], ["Barbados", "Saint Lucia"],
      ["Grenada", "Saint Lucia"], ["United Arab Emirates", "Cyprus"], ["United Arab Emirates", "Turkey"],
      ["Spain", "Greece"], ["Cyprus", "Greece"], ["Spain", "Cyprus"], ["Portugal", "Greece"], ["Spain", "Italy"],
      ["Thailand", "Indonesia"], ["Thailand", "Vietnam"], ["Thailand", "Malaysia"],
      ["Indonesia", "Philippines"], ["Sri Lanka", "Thailand"],
      ["Spain", "Portugal"], ["Greece", "Turkey"], ["Italy", "Croatia"],
      ["Montenegro", "Albania"], ["Bulgaria", "Turkey"], ["Cyprus", "North Cyprus"],
      ["Portugal", "Cape Verde"], ["Italy", "Greece"], ["Croatia", "Montenegro"],
      ["Mexico", "Dominican Republic"], ["Brazil", "Colombia"], ["Panama", "Belize"],
      ["Mauritius", "Seychelles"], ["Tanzania", "Mozambique"], ["Kenya", "Tanzania"],
      ["South Africa", "Mozambique"], ["Egypt", "Turkey"], ["Morocco", "Spain"],
      ["Australia", "New Zealand"], ["Fiji", "Philippines"],
    ];
    const ok = c => ctx.byCountry(c).length >= 1 && COSTS[c] && OWN_RULES.find(x => x[1] === c);
    const chosen = WANTED.filter(([a, b]) => ok(a) && ok(b));
    const have = new Set(chosen.map(p => p.join("|")));
    const extra = [];
    for (const r of regions) {
      const cs = [...new Set(ctx.byRegion(r).map(p => p.country))].filter(c => ctx.byCountry(c).length >= 3 && ok(c)).sort();
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
        if (!have.has(`${cs[i]}|${cs[j]}`) && !have.has(`${cs[j]}|${cs[i]}`)) extra.push([cs[i], cs[j]]);
      }
    }
    extra.sort((a, b) => (ctx.byCountry(b[0]).length + ctx.byCountry(b[1]).length) - (ctx.byCountry(a[0]).length + ctx.byCountry(a[1]).length));
    chosen.push(...extra.slice(0, 10));
    for (const [a, b] of chosen) {
      const url = `/compare/${slug(a)}-vs-${slug(b)}/`;
      const la = ctx.byCountry(a), lb = ctx.byCountry(b);
      const ca = COSTS[a], cb = COSTS[b];
      const ra = OWN_RULES.find(x => x[1] === a), rb = OWN_RULES.find(x => x[1] === b);
      const row = (k, va, vb) => `<tr><th style="width:190px">${esc(k)}</th><td data-l="${esc(a)}">${va}</td><td data-l="${esc(b)}">${vb}</td></tr>`;
      const crumbs = [H, ["/compare/", "Compare"], [url, `${a} vs ${b}`]];
      write(url, layout({
        title: `Buying beachfront in ${a} vs ${b} | ${BRAND}`,
        desc: `${a} or ${b} for a beachfront purchase: what a foreigner can own, what closing costs run to, what is on the market and from how much.`,
        canonical: url, crumbs,
        body: `<h1>Beachfront in ${esc(a)} or ${esc(b)}</h1>
<p class="lead">Two coasts, two legal systems. The honest comparison is not the price per square metre, it is what you end up holding and what it costs to get there.</p>
<div class="tbl"><table class="resp"><thead><tr><th></th><th>${la[0].flag} ${esc(a)}</th><th>${lb[0].flag} ${esc(b)}</th></tr></thead><tbody>
${row("Listings here", la.length, lb.length)}
${row("From", money(Math.min(...la.map(p => p.usd))), money(Math.min(...lb.map(p => p.usd))))}
${row("To", money(Math.max(...la.map(p => p.usd))), money(Math.max(...lb.map(p => p.usd))))}
${row("Cost to buy", `${ca.lo}–${ca.hi}%`, `${cb.lo}–${cb.hi}%`)}
${row("Recurring", `<span class="note">${esc(ca.annual)}</span>`, `<span class="note">${esc(cb.annual)}</span>`)}
${row("Foreign ownership", `<span class="chip ${ra[2] === "direct" ? "ok" : ra[2] === "conditional" ? "warn" : "crit"}">${esc(OWN[ra[2]][1])}</span>`, `<span class="chip ${rb[2] === "direct" ? "ok" : rb[2] === "conditional" ? "warn" : "crit"}">${esc(OWN[rb[2]][1])}</span>`)}
</tbody></table></div>
<h2>${esc(a)}: what you can hold</h2><p>${esc(ra[3])}</p>
<h2>${esc(b)}: what you can hold</h2><p>${esc(rb[3])}</p>
<h2>On the market in ${esc(a)}</h2>${grid(la.slice(0, 6))}
<h2>On the market in ${esc(b)}</h2>${grid(lb.slice(0, 6))}
<p style="margin-top:18px"><a href="${countryPath(a)}">Everything in ${esc(a)}</a> · <a href="${countryPath(b)}">Everything in ${esc(b)}</a> · <a href="/costs/">All closing costs</a></p>`,
        jsonld: [breadcrumbLD(crumbs)],
      }));
    }
    page("/compare/", "Compare",
      `Compare beachfront markets country by country | ${BRAND}`,
      `Side-by-side comparisons of beachfront buying: ownership, closing costs, price range and what is actually for sale.`,
      `<h1>Compare two coasts</h1>
<p class="lead">What a foreigner can hold, what closing costs run to, and what is actually on the market.</p>
<ul class="plain">${chosen.map(([a, b]) => `<li><a href="/compare/${slug(a)}-vs-${slug(b)}/">${esc(a)} vs ${esc(b)}</a></li>`).join("")}</ul>`);
  }

  /* ── method ── */
  page("/methodology/", "How we check",
    `How every listing here is checked | ${BRAND}`,
    `The method: the seller's own wording, a real downloaded photo, a link that answers, a dated price, and the foreign-ownership position. Published so you can audit it.`,
    `<h1>How a listing gets here</h1>
<p class="lead">Published in full, dated, and applied the same way to every listing. If we have broken our own rule somewhere, this page is what you use to hold us to it.</p>
<h2>1. The beachfront test</h2>
<p>The seller's own page must say the property is on the beach, the shore or the water. We copy the sentence verbatim onto the listing page and name where we read it. Portal tags, filter checkboxes and category labels are never used as evidence. <a href="/beachfront-criteria/">The full criterion, with the wording we accept and reject, is here.</a></p>
<p>Not every sentence about the sea is the same kind of sentence, and since 22 November 2026 the filter reads the difference. A <strong>claim about position</strong> says where the building stands: <i>prima linie pe plaja</i>, <i>на първа линия</i>, "directly on the beach", "direct access to the sand". If that is false the seller is wrong about a fact, and a fact is something an agent can be asked to put in writing. A <strong>claim about atmosphere</strong> says what it feels like: "by the sea", "sea views", <i>la malul mării</i>, <i>край морето</i>. Those are true of half the town. Only the first kind gets a property in here.</p>
<p>The distinction is not pedantry, it is where the fakes live. <i>La malul mării</i> translates as "on the seashore", which sounds like a position and is not: it is what a Romanian agent writes about anything within sight of the coast. The Polish <i>w pierwszej linii zabudowy</i> translates as "in the first line of buildings", which sounds like a claim about the water and is a planning term that fits the front row of any street. Translate first and the difference is gone, which is why the filter reads the original and why every listing quotes the seller in their own language with our translation labelled as ours.</p>
<h3>What that filter did to one harvest</h3>
<p>The run of 22 November 2026, on the three portals that allow reading, in full:</p>
<div class="tbl"><table class="resp"><thead><tr><th>Step</th><th>Adverts</th></tr></thead><tbody>
<tr><td data-l="Step">Read on the portals</td><td data-l="Adverts">9,700</td></tr>
<tr><td data-l="Step">Worth opening (the title is not a plot or a building site)</td><td data-l="Adverts">2,900</td></tr>
<tr><td data-l="Step">Carrying a claim about position rather than atmosphere</td><td data-l="Adverts">213</td></tr>
<tr><td data-l="Step">Survived a second, stricter reading</td><td data-l="Adverts">145</td></tr>
<tr><td data-l="Step">Below the median price per square metre of that country's verified beachfront</td><td data-l="Adverts">72</td></tr>
<tr><td data-l="Step"><strong>Published</strong></td><td data-l="Adverts"><strong>63</strong></td></tr>
</tbody></table></div>
<p>Fewer than one in a hundred. The second reading is the expensive one: it threw out 68 adverts that had passed the first pass, among them four Portuguese ones whose first line turned out to be the river Douro rather than the Atlantic. <a href="/rejected/">The ones we turned down are published with the reason.</a></p>
<h2>2. The link has to answer</h2>
<p>Every listing URL is fetched. A status code alone is not enough: some portals return a cheerful 200 for a dead listing and quietly redirect you to a regional search page, so we also confirm the page still carries that listing's own reference. A listing whose link stops answering gets marked, then removed.</p>
<h2>3. The photo has to be real</h2>
<p>The lead image is downloaded and inspected. It has to be real image bytes of a sensible size from the seller's own page. A 225-byte placeholder, a logo, a map, a stock shot of the region or a CGI render of an unbuilt project all fail. Where a render or an area shot is the only image a seller has, we either leave the property out or say so on the page.</p>
<h2>4. The price is the seller's</h2>
<p>We publish the seller's asking price in the seller's own currency, plus a US dollar conversion at a dated mid-market rate. We never adjust, estimate or "from" a price. Where a seller states two prices that disagree, we say so on the listing rather than pick the flattering one.</p>
<h2>5. Ownership and costs before anything else</h2>
<p>For every country we establish what a foreign buyer can legally hold and what the acquisition costs are, from tax authority publications and the large accounting firms' country summaries rather than agency marketing. Where a figure cannot be confirmed, it is left out. A missing number is recoverable; a wrong one published to a buyer is not.</p>
<h2>What we will not do</h2>
<ul class="plain">
<li>No invented scarcity. No "only two left", no countdowns, no "prices rising".</li>
<li>No projected returns, rental yields or appreciation forecasts. We do not know them and neither does anyone selling you one.</li>
<li>No paid position in the ordinary results. Where something is paid for, it says so on the item.</li>
<li>No listing without a photo and a working link, whatever it would add to the count.</li>
</ul>
<h2>Mistakes</h2>
<p>We have made them and published them. The site ran for three months with every photo returning a 404 and every outbound seller link broken by a careless find-and-replace, and separately the page metadata told Google the index held 127 listings while it actually held 149. Both are fixed, and both are now checked automatically on every build, which is the only kind of fix that lasts. If you find another, <a href="/contact/">tell us</a>.</p>`);

  /* ── about, money, agencies, submit, contact, changelog, press ── */
  page("/about/", "Who runs this",
    `Who runs ${BRAND}`,
    `An independent index of beachfront property. Not an agency, no commission from buyers, and every claim quoted from the seller.`,
    `<h1>Who runs this</h1>
<p class="lead">${BRAND} is an independent index of property that is actually on the beach. It is run from Spain by Carlos de Ory, and it is small on purpose.</p>
<h2>Why it exists</h2>
<p>Search for beachfront property and you get tens of thousands of results, most of which are not on the beach. The word has been worn out by portals that apply it as a tag and by agencies that stretch it to mean "near the sea". There was no index anywhere that would commit to a definition and show its evidence. This is that index.</p>
<h2>What it is not</h2>
<p>Not an estate agency. We do not hold instructions, we do not represent sellers, we take no commission from buyers, and we have no interest in which property you choose. Every listing sends you straight to whoever is selling it.</p>
<h2>How it is built</h2>
<p>The whole index is a repository: the inventory, the photos and the code live in version control, and the site rebuilds on every change. Nothing is edited live and nothing is uploaded by hand. A set of automated refusals blocks the publish if a photo is missing, a link is not a real external URL, the cheapest listing is not the one we claim, or the page metadata disagrees with the inventory.</p>
<h2>Get in touch</h2>
<p><a href="/contact/">Use the form</a>, or write to ${MAIL}. If you are an agency, <a href="/for-agencies/">start here</a>.</p>`);

  page("/how-we-make-money/", "How we make money",
    `How ${BRAND} makes money`,
    `Stated plainly: no fee to buyers, no commission, no display advertising, and anything paid for is labelled on the item itself.`,
    `<h1>How we make money</h1>
<p class="lead">Stated plainly, because an index that hides this is telling you something.</p>
<h2>What buyers pay: nothing</h2>
<p>No fee, no membership, no commission, no charge for an introduction. You click through to the seller and we are out of the transaction.</p>
<h2>What we do and will charge for</h2>
<ul class="plain">
<li><strong>Verified agency, €39 a month.</strong> A checked agency gets a badge on its listings, a monthly click report and daily re-checks. The badge says the agency was checked, not that the property is better. <a href="/for-agencies/">Details</a>.</li>
<li><strong>Featured listing, €95 a month.</strong> First place in its country, at most three per country, labelled "Featured" on the item every time it appears. It still has to pass the beachfront test.</li>
<li><strong>Market reports.</strong> As the price history behind the index grows, the analysis will be sold.</li>
<li><strong>Sponsored country guides.</strong> A lawyer or notary in a country can sponsor its guide. The sponsorship is disclosed and does not change what the guide says.</li>
</ul>
<h2>What we will not do</h2>
<ul class="plain">
<li>No display advertising. It would pay less than it costs us in credibility.</li>
<li>No paid position in the ordinary results, and no removing a competitor's listing for money.</li>
<li>No selling your email address or your enquiry to a list of agents.</li>
<li>No referral fee that is not written down and disclosed on the listing it applies to.</li>
</ul>
<p class="note">If you ever see a paid item here that is not labelled, that is a mistake and we want to know: ${MAIL}.</p>`);

  page("/for-agencies/", "For agencies",
    `List beachfront property with ${BRAND}`,
    `What we require from an agency listing, what you get, and why your own wording is what we publish as evidence.`,
    `<h1>For agencies and developers</h1>
<p class="lead">We publish property that is on the beach, and we publish your own words as the proof. If your inventory is genuinely on the shore, this is the cheapest qualified traffic you will find, because nobody arrives here by accident.</p>
<h2>What we require</h2>
<ul class="plain">
<li>A sentence in your own listing that puts the property on the beach, the shore or the water. We quote it and credit you. If your description only says "sea views", we cannot take the listing.</li>
<li>A real photograph of the property, hosted on your own page. Renders alone are not enough.</li>
<li>A live listing URL that keeps answering.</li>
<li>The asking price, in your currency, and whether a foreign buyer can hold it.</li>
</ul>
<h2>What you get</h2>
<ul class="plain">
<li>Your agency named on the listing, with a direct link to your page.</li>
<li>A page of your own on this site for every property, indexable and linked from its country, region and price band.</li>
<li>Enquiries sent to you, not sold to a panel of competitors.</li>
<li>No commission share and no exclusivity.</li>
</ul>
<h2>Two paid options, both optional</h2>
<p>Listing is free and stays free. Two things are paid, and both are labelled on the site so a buyer always knows.</p>
<div class="stat">
<div><div class="k">Verified agency</div><div class="v">€39 a month</div><div class="s">A "Verified agency" badge on each of your listings once we have checked your company registration and one live listing with you; a monthly report of how many people opened your listings and clicked through to your page; your listings re-checked every day rather than weekly.</div></div>
<div><div class="k">Featured listing</div><div class="v">€95 a month</div><div class="s">First place in its country page and in the search for that country, marked "Featured". At most three per country, so it means something. The listing still has to pass the beachfront test: money buys position, never the claim.</div></div>
</div>
<p>No contract: monthly, cancel by email. Invoiced once we have approved the listing or the agency. <a class="btn" href="/contact/?ref=agency-plan">Apply for a paid option</a></p>
<h2>What we will not do for you</h2>
<p>We will not call a property beachfront because the brochure does. We will not remove the note where a listing is missing something material, such as a tenure that is not stated or a photo that is a render. And we will not take a listing down because a competitor paid us to.</p>
<p><a class="btn" href="/submit/">Submit a property</a> <a class="btn ghost" href="/contact/">Talk to us first</a></p>
<p class="note">Writing from an agency? ${MAIL} reaches us directly.</p>`);

  page("/changelog/", "What changed",
    `What changed on ${BRAND}`,
    `Listings added, countries covered and fixes made, in date order.`,
    `<h1>What changed</h1>
<p class="lead">Every listing that goes in or out, and every fix worth knowing about. Kept because an index that quietly rewrites itself is not an index.</p>
<h2>22 November 2026</h2>
<ul class="plain">
<li>The whole site became indexable: a page per listing, per country, per region, per price band and per type, where before there was a single URL for the entire index.</li>
<li>Published the criterion, the method, the rejections, the closing-cost table and the ownership table as pages of their own.</li>
</ul>
<h2>21 November 2026</h2>
<ul class="plain">
<li>Added 16 listings across Vietnam, Thailand, Malaysia, Mozambique, Mauritius, South Africa, Tanzania and Seychelles. ${inv.length} listings, ${countries.length} countries.</li>
<li>Added 22 listings across Montenegro, Malta, Cyprus, North Cyprus, France, England, Ireland, Norway, Denmark, Portugal, Fiji, New Zealand and Australia. Oceania became a region.</li>
<li>Fixed the page metadata, which had been telling search engines the index held 127 listings since August. It is now generated from the inventory and the build refuses to publish if the two disagree.</li>
<li>Researched Japan and published nothing from it, on the coastal-road rule.</li>
</ul>
<h2>Earlier in 2026</h2>
<ul class="plain">
<li>Repaired every photo on the site: all of them had been returning a 404 and the pages were drawing a fallback illustration instead.</li>
<li>Repaired every outbound seller link, which a global find-and-replace had prefixed with our own domain.</li>
<li>Moved the whole site into version control with an automated build and a set of refusals, so neither of those can happen again unnoticed.</li>
</ul>`);

  page("/press/", "Press",
    `Press and data: ${BRAND}`,
    `Figures, definitions and datasets a journalist can use, with attribution.`,
    `<h1>Press and data</h1>
<p class="lead">Everything on this page is free to use with a link back. If you need a figure that is not here, ask: ${MAIL}.</p>
<h2>The index today</h2>
<div class="kv">
<div><div class="k">Listings</div><div class="v">${inv.length}</div></div>
<div><div class="k">Countries</div><div class="v">${countries.length}</div></div>
<div><div class="k">Regions</div><div class="v">${regions.length}</div></div>
<div><div class="k">Cheapest proven beachfront</div><div class="v">${money(cheapest)}</div></div>
<div><div class="k">Under $100,000</div><div class="v">${inv.filter(p => p.usd < 100000).length} listings</div></div>
<div><div class="k">Published rejections</div><div class="v">${REJECTED.length}</div></div>
</div>
<h2>Findings worth quoting</h2>
<p><strong>Closing costs on a beachfront purchase vary by a factor of twenty.</strong> From about 1% of the price in the cheapest jurisdictions to 21% in Seychelles, where a non-citizen pays 12% sanction duty on a house but only 1.5% on a condominium unit.</p>
<p><strong>In ${OWN_RULES.filter(r => r[2] === "structure").length} of the ${OWN_RULES.length} countries we cover, a foreigner cannot own the land at all.</strong> What changes hands is a lease or a company, and buyers routinely do not know this until a deposit is already paid.</p>
<p><strong>Japan has no accessible private beachfront to speak of.</strong> A public coastal road or seawall runs between private plots and the water on essentially all of the reachable coast. Two listings marketed as oceanfront and beachfront both disclosed the road in their own text.</p>
${(() => { const h = spaceHeadline(inv); return h.most && h.least ? `<p><strong>$100,000 buys about ${h.ratio} times as much beachfront floor space in ${esc(h.most.c)} as in ${esc(h.least.c)}.</strong> About ${h.most.m2} m² against ${h.least.m2} m², at the median asking price per square metre built of the verified listings in each, among countries where at least ${h.min} listings state an area. <a href="${SPACE_EN}">The full table, by country and by coast</a>.</p>\n` : ""; })()}<p><strong>The word beachfront is applied by portals, not sellers.</strong> Of the properties we examined and rejected, the most common failure was a portal tag contradicted by the seller's own description.</p>
<h2>Data</h2>
<p><a href="/listings.json">Every listing as JSON</a> · <a href="/listings.csv">as CSV</a> · <a href="/buying-costs.csv">Closing costs, CSV</a> · <a href="/foreign-ownership.csv">Foreign ownership, CSV</a> · <a href="/feed.xml">RSS of new listings</a></p>
<p>The two tables as pages: <a href="/costs/">closing costs by country</a> and <a href="/ownership/">who can own what</a>. Both print cleanly to PDF.</p>
<p class="note">Use requires attribution to ${BRAND} with a link. The prices and descriptions belong to the sellers and are quoted; the research, the structure and the rejections are ours.</p>`);

  /* ── forms: contact and submit ── */
  page("/contact/", "Contact",
    `Contact ${BRAND}`,
    `Ask about a listing, report a problem, or tell us about a property on the beach.`,
    `<h1>Get in touch</h1>
<p class="lead">A real person reads these. We aim to answer within two working days.</p>
<form class="card" method="post" action="/api/lead" id="leadform">
<input type="hidden" name="kind" value="contact">
<p style="position:absolute;left:-9999px" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
<input type="hidden" name="ref" id="leadref" value="">
<p><label for="cf-name">Your name<br><input id="cf-name" name="name" required autocomplete="name" style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="cf-email">Email<br><input id="cf-email" name="email" type="email" required autocomplete="email" inputmode="email" style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="cf-msg">What do you need?<br><textarea id="cf-msg" name="message" rows="5" required style="width:100%;max-width:560px;padding:9px;border:1px solid var(--line2);border-radius:9px"></textarea></label></p>
<p><label><input type="checkbox" name="alerts" value="1"> Put me on the waiting list for listing alerts (they are not running yet, so nothing is sent until they are)</label></p>
<p><button class="btn" type="submit">Send</button></p>
<p class="note" id="leadmsg"></p>
</form>
<p class="note">Prefer email? ${MAIL}. We do not publish a phone number and we never pass your details to an agency without asking you first.</p>
<h2>What helps us answer</h2>
<ul class="plain">
<li><strong>About a listing:</strong> open the form from the listing's own page and its number travels with your message, so we know which home you mean.</li>
<li><strong>A listing you think is wrong:</strong> tell us which sentence, and what is really between the building and the sand. If you are right, the listing comes down and goes on <a href="/rejected/">the rejected page</a> with the reason.</li>
<li><strong>A home you are selling:</strong> <a href="/submit/">submit it here</a> with the sentence from your own advert that puts the building on the beach.</li>
<li><strong>An agency:</strong> <a href="/for-agencies/">start here</a>.</li>
</ul>
<script>
(function(){var f=document.getElementById("leadform"),m=document.getElementById("leadmsg");
var qs=new URLSearchParams(location.search),r=qs.get("ref");if(r){document.getElementById("leadref").value=r;var ta=document.getElementById("cf-msg");if(ta&&!ta.value){ta.value=r==="agency-plan"?"We are an agency and would like the Verified agency (39 EUR/month) / Featured listing (95 EUR/month) option. Agency name, website and the listings concerned: ":qs.get("issue")==="report"?"Problem with listing "+r+": ":"About listing "+r+": ";}}
try{var sv=JSON.parse(localStorage.getItem("obh_contact")||"{}");["cf-name","cf-email"].forEach(function(id){var el=document.getElementById(id);if(el&&sv[id]&&!el.value)el.value=sv[id]});f.addEventListener("input",function(){try{localStorage.setItem("obh_contact",JSON.stringify({"cf-name":document.getElementById("cf-name").value,"cf-email":document.getElementById("cf-email").value}))}catch(e){}})}catch(e){}
f.addEventListener("submit",function(e){e.preventDefault();
var btn=f.querySelector("button[type=submit]");if(btn){btn.disabled=true;btn.dataset.t=btn.textContent;btn.textContent="Sending..."}
m.textContent="Sending...";
fetch("/api/lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(f)))})
.then(function(x){return x.json()}).then(function(j){
if(j&&j.ok){f.innerHTML='<h3 style="margin-top:0">Thank you.</h3><p>We have it, and we will come back to you by email.</p>';}
else{m.innerHTML='That did not go through, and nothing you typed has been lost. Try again, or write to <a href="mailto:${MAIL}">${MAIL}</a>.';if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}}
}).catch(function(){m.innerHTML='That did not go through, and nothing you typed has been lost. Try again, or write to <a href="mailto:${MAIL}">${MAIL}</a>.';if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}});
});})();
</script>`);

  page("/submit/", "Submit a property",
    `Submit a beachfront property | ${BRAND}`,
    `Propose a listing. We need the sentence in your own page that puts it on the beach, a real photo and a live link.`,
    `<h1>Submit a property</h1>
<p class="lead">Owners, agencies and developers. Free, and reviewed by a person against <a href="/beachfront-criteria/">the criterion</a> before anything is published.</p>
<form class="card" method="post" action="/api/lead" id="subform">
<input type="hidden" name="kind" value="submission">
<p style="position:absolute;left:-9999px" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></p>
<p><label for="sf-url">Listing URL<br><input id="sf-url" name="url" type="url" required inputmode="url" placeholder="https://..." style="width:100%;max-width:520px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="sf-loc">Where is it? Town, region, country<br><input id="sf-loc" name="loc" required style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="sf-price">Asking price, in your currency<br><input id="sf-price" name="price" required style="width:100%;max-width:260px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label>The sentence in your own listing that says it is on the beach<br><textarea name="evidence" rows="3" required placeholder="Copy it word for word. We will quote it." style="width:100%;max-width:560px;padding:9px;border:1px solid var(--line2);border-radius:9px"></textarea></label></p>
<p><label for="sf-photo">Direct link to a photo of the property<br><input id="sf-photo" name="photo" type="url" required inputmode="url" placeholder="https://.../photo.jpg" style="width:100%;max-width:520px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label>What can a foreign buyer hold? Freehold, lease, company, not sure<br><input name="tenure" style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="sf-name">Your name and agency<br><input id="sf-name" name="name" required autocomplete="organization" style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><label for="sf-email">Email<br><input id="sf-email" name="email" type="email" required autocomplete="email" inputmode="email" style="width:100%;max-width:420px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label></p>
<p><button class="btn" type="submit">Submit for review</button></p>
<p class="note" id="submsg"></p>
</form>
<h2>What happens next</h2>
<p>We fetch your link, download the photo and check your sentence against the criterion. If it passes it goes up with your agency credited. If it does not, we tell you why, and the usual reason is that the description says "sea views" rather than putting the property on the sand. There is no charge either way.</p>
<script>
(function(){var f=document.getElementById("subform"),m=document.getElementById("submsg");
f.addEventListener("submit",function(e){e.preventDefault();
var btn=f.querySelector("button[type=submit]");if(btn){btn.disabled=true;btn.dataset.t=btn.textContent;btn.textContent="Sending..."}
m.textContent="Sending...";
fetch("/api/lead",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(f)))})
.then(function(x){return x.json()}).then(function(j){
if(j&&j.ok){f.innerHTML='<h3 style="margin-top:0">Got it.</h3><p>We will check it and come back to you by email.</p>';}
else{m.innerHTML='That did not go through, and nothing you typed has been lost. Try again, or send it to <a href="mailto:${MAIL}">${MAIL}</a>.';if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}}
}).catch(function(){m.innerHTML='That did not go through, and nothing you typed has been lost. Try again, or send it to <a href="mailto:${MAIL}">${MAIL}</a>.';if(btn){btn.disabled=false;btn.textContent=btn.dataset.t}});
});})();
</script>`);

  /* ── where the forms land ── */
  write("/admin/", layout({
    title: `Enquiries | ${BRAND}`, desc: "Private.", canonical: "/admin/", noindex: true,
    body: `<h1>Enquiries</h1>
<p class="lead">What the contact form, the submit form and the alert sign-up collected. Private, and not linked from anywhere.</p>
<div class="card">
<p><label>Admin token<br><input id="tk" type="password" style="width:100%;max-width:340px;padding:9px;border:1px solid var(--line2);border-radius:9px"></label>
<button class="btn" id="go" style="margin-left:8px">Open</button></p>
<p class="note">Set <code>ADMIN_TOKEN</code> on the Cloudflare Pages project first: Settings, then Variables and secrets. Invent the value yourself and give it to nobody. Until it is set, this answers 503 and shows nothing. The token is kept in this tab only and is gone when you close it.</p>
</div>
<p><button class="btn ghost" data-k="lead">Enquiries</button> <button class="btn ghost" data-k="sub">Submitted properties</button> <button class="btn ghost" data-k="alert">Alert sign-ups</button></p>
<div id="out"></div>
<script>
(function(){
  var tk=document.getElementById("tk"),out=document.getElementById("out");
  try{ if(sessionStorage.obhtk) tk.value=sessionStorage.obhtk }catch(e){}
  function load(kind){
    var t=tk.value.trim(); if(!t){out.innerHTML='<p class="note">Paste the token first.</p>';return}
    try{ sessionStorage.obhtk=t }catch(e){}
    out.innerHTML='<p class="note">Loading…</p>';
    fetch("/api/leads?kind="+kind+"&limit=120",{headers:{"x-admin-token":t}})
      .then(function(r){return r.json()})
      .then(function(j){
        if(!j.ok){out.innerHTML='<p class="note">'+(j.error||"no")+'</p>';return}
        if(!j.count){out.innerHTML='<p class="note">Nothing here yet.</p>';return}
        var h='<p class="note">'+j.count+' '+kind+(j.more?", and more":"")+'</p>';
        j.items.forEach(function(x){
          h+='<div class="card"><p style="margin:0 0 6px"><strong>'+esc(x.name||x.email||"")+'</strong> <span class="note">'+esc(x.email||"")+' · '+esc((x.at||"").slice(0,16).replace("T"," "))+(x.from_country?" · "+esc(x.from_country):"")+'</span></p>';
          if(x.listing_ref)h+='<p class="note" style="margin:0 0 6px">About listing '+esc(x.listing_ref)+'</p>';
          if(x.message)h+='<p style="margin:0 0 6px">'+esc(x.message)+'</p>';
          if(x.url)h+='<p style="margin:0 0 6px"><a href="'+esc(x.url)+'" rel="nofollow noopener" target="_blank">'+esc(x.url)+'</a></p>';
          if(x.location||x.price)h+='<p class="note" style="margin:0 0 6px">'+esc(x.location||"")+(x.price?" · "+esc(x.price):"")+'</p>';
          if(x.evidence)h+='<blockquote class="quote" style="margin:0">'+esc(x.evidence)+'</blockquote>';
          h+='</div>';
        });
        out.innerHTML=h;
      }).catch(function(){out.innerHTML='<p class="note">Could not load.</p>'});
  }
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
  document.getElementById("go").addEventListener("click",function(){load("lead")});
  document.querySelectorAll("[data-k]").forEach(function(b){b.addEventListener("click",function(){load(b.getAttribute("data-k"))})});
})();
</script>`,
  }), { inSitemap: false });

  /* ── a report that is worth linking to, generated from the inventory ── */
  {
    const url = "/reports/beachfront-under-250k/";
    const cheap = inv.filter(p => p.usd <= 250000).sort((a, b) => a.usd - b.usd);
    const byC = {};
    cheap.forEach(p => (byC[p.country] = byC[p.country] || []).push(p));
    const order = Object.keys(byC).sort((a, b) => byC[b].length - byC[a].length);
    const median = a => { const v = a.map(p => p.usd).sort((x, y) => x - y); return v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2) };
    page(url, "Beachfront under $250,000",
      `Where you can buy beachfront under $250,000, as of ${new Date().toISOString().slice(0, 7)} | ${BRAND}`,
      `${cheap.length} properties on the shore for $250,000 or less, in ${order.length} countries, with what a foreigner can own and what closing costs add.`,
      `<h1>Where beachfront still costs under $250,000</h1>
<p class="lead">${cheap.length} of our ${inv.length} listings are on the shore and priced at $250,000 or less, spread across ${order.length} countries. This is the whole of that set, generated from the index rather than curated, so it changes when the inventory does.</p>
<h2>The countries, by how much of this there is</h2>
<div class="tbl"><table class="sortable"><thead><tr><th>Country</th><th>Under $250k</th><th>Cheapest</th><th>Median of these</th><th>Closing costs</th><th>Foreign ownership</th></tr></thead><tbody>
${order.map(c => {
        const l = byC[c], co = COSTS[c], r = OWN_RULES.find(x => x[1] === c), k = r ? r[2] : "conditional";
        return `<tr><td><a href="${countryPath(c)}">${l[0].flag} ${esc(c)}</a></td><td>${l.length}</td><td>${money(l[0].usd)}</td><td>${money(median(l))}</td><td>${co ? `${co.lo}–${co.hi}%` : "—"}</td><td><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
      }).join("")}
</tbody></table></div>
<h2>What the cheap end actually is</h2>
<p>Three things recur at this price. The first is a studio or one-bedroom flat in a Black Sea or Red Sea resort block, which is why Bulgaria and Egypt dominate the count: that product exists in volume, it is genuinely on the sand, and it is cheap because the resort economy around it is seasonal. The second is land, which is cheap per square metre and expensive in everything else, because a plot with no services on a coast with a five-year build requirement is a project, not a purchase. The third is a house in a country where a foreigner cannot hold the land, where the low price is partly a discount for the structure you have to buy it through.</p>
<p>What almost never appears under $250,000 is a finished detached house, on its own plot, on the sand, in a country where you can hold freehold in your own name. When you see one advertised, that is the moment to read the description word for word and look at the satellite image.</p>
<h2>The cheapest twelve</h2>
${grid(cheap.slice(0, 12))}
<p><a class="btn ghost" href="/price/under-100k/">Under $100,000</a> <a class="btn ghost" href="/price/100k-250k/">$100,000 to $250,000</a> <a class="btn ghost" href="/costs/">What closing adds</a></p>
<p class="note">Free to quote with a link back. Prices are the sellers' asking prices converted to US dollars at dated mid-market rates, not transaction prices: nobody publishes those for this market, and anyone who tells you they have them is estimating.</p>`);
  }

  /* ── coverage: the gaps, published ── */
  {
    const url = "/coverage/";
    const rows = countries.map(c => [c, ctx.byCountry(c).length]).sort((a, b) => b[1] - a[1]);
    const thin = rows.filter(([, n]) => n <= 3).map(([c]) => c);
    const byRegion = regions.map(r => [r, ctx.byRegion(r).length]).sort((a, b) => b[1] - a[1]);
    page(url, "Coverage",
      `Where this index is thin, and where it is not | ${BRAND}`,
      `An honest map of our own coverage: ${inv.length} listings across ${countries.length} countries, the countries with three or fewer, and the coastlines we have not reached.`,
      `<h1>Where this index is thin</h1>
<p class="lead">${inv.length} listings in ${countries.length} countries. That is not the same as covering the world's beachfront, and an index that will not say where it is weak is not worth trusting on where it is strong.</p>
<h2>By region</h2>
${(() => {
  const max = Math.max(1, ...byRegion.map(([, n]) => n));
  return `<div class="bars">${byRegion.map(([r, n]) => `<div style="height:${Math.round(100 * n / max)}%" title="${esc(r)}: ${n}"><b>${n}</b></div>`).join("")}</div>
<p class="note" style="margin-top:22px">${byRegion.map(([r]) => esc(r)).join(" · ")}</p>`;
})()}
<div class="tbl"><table class="resp"><thead><tr><th>Region</th><th>Listings</th><th>Countries</th><th>From</th></tr></thead><tbody>
${byRegion.map(([r, n]) => `<tr><td data-l="Region"><a href="${regionPath(r)}">${esc(r)}</a></td><td data-l="Listings">${n}</td><td data-l="Countries">${new Set(ctx.byRegion(r).map(p => p.country)).size}</td><td data-l="From">${money(Math.min(...ctx.byRegion(r).map(p => p.usd)))}</td></tr>`).join("")}
</tbody></table></div>
<h2>The honest gaps</h2>
<p><strong>Spain has ${ctx.byCountry("Spain").length}.</strong> Spain alone has thousands of kilometres of coast and a mature market in foreign buyers, so ${ctx.byCountry("Spain").length} is a placeholder and not coverage. The same goes for Greece at ${ctx.byCountry("Greece").length} and Italy at ${ctx.byCountry("Italy").length}, both of which should be among the deepest countries here. The reason is the section below rather than the market.</p>
<p><strong>Bulgaria has ${ctx.byCountry("Bulgaria").length} and Egypt ${ctx.byCountry("Egypt").length}.</strong> Those two are over-represented, not because those coasts are better but because their inventory is cheap, in English, and easy to verify. Treat the shape of this index as a map of where verification is easy, not of where the good property is.</p>
<p><strong>Japan has none, on purpose.</strong> A public coastal road or seawall runs between the plot and the water on essentially all the accessible Japanese coast. <a href="/beachfront-criteria/">That is a rejection under our criterion</a>, so Japan stays empty until something genuinely qualifies.</p>
<p><strong>Not reached yet:</strong> most of the Caribbean island nations, the Pacific beyond Fiji, west Africa beyond Cape Verde and the Gambia, the Adriatic beyond Croatia and Montenegro, Scandinavia beyond Norway and Denmark, and all of Asia north of Vietnam.</p>
<h2>The countries we can read, and the ones we cannot</h2>
<p>Where this index is thin it is usually not because the coast is thin. It is because the portal that holds that country's listings will not let a program read it, and the honest thing is to say which ones.</p>
<h3>The three that let us read</h3>
<p>Every one of the 63 listings added on 22 November 2026 came from <strong>storia.ro</strong> (Romania), <strong>imovirtual.com</strong> (Portugal) and <strong>olx.bg</strong> (Bulgaria). All three publish <code>Allow: /</code> and <code>Content-Signal: search=yes, ai-input=yes</code>, which is a portal saying in writing that an index may read it. That is also why Romania, Portugal and Bulgaria are the three countries that grew.</p>
<h3>The ones that will not serve an automated reader</h3>
<p>42 hosts were tried. These answer a plain automated request with 403: <strong>idealista</strong> (Spain and Italy), <strong>immobiliare.it</strong>, <strong>spitogatos</strong>, fotocasa (which renders one listing per page on the server), otodom, njuskalo, imobiliare.ro, hepsiemlak, casa.it, indomio, bazaraki, vivareal, encuentra24, ddproperty and lamudi. gate-away.com serves a JavaScript challenge instead of a page. Since 23 November 2026 idealista and immobiliare.it are read through a rendering service they do serve, which is why Spain and Italy have started to grow again (Vera Playa in Almería, Calabria). The other reason those coasts stay thin is what they advertise: most of it sells a view or a distance ("50 metres from the beach", "sea views", "on the promenade"), and none of that passes the criterion.</p>
<h3>The ones we will not read, because they asked not to be read</h3>
<p><strong>merrjep.al</strong> forbids "price or listing aggregation" in its robots.txt, which is exactly what this index is. <strong>Rightmove</strong> forbids it too, <strong>subito.it</strong> forbids any automated access in so many words, and xe.gr disallows <code>/property/search</code> and <code>/property/results</code>. Those are not doors we failed to open; they are instructions, and a site that asks not to be aggregated is not aggregated here. It costs us Albania and it keeps the largest British portal out, and we would rather pay that than pretend we did not read the file.</p>
<p class="note">A 403 is a door we may knock on again with a different tool. A robots.txt is not, so a country whose only portal says no stays empty on purpose.</p>
<h2>Countries with three listings or fewer</h2>
<p>${thin.map(c => `<a href="${countryPath(c)}">${esc(c)}</a>`).join(" · ")}</p>
<h2>If you can fix a gap</h2>
<p>We would rather have one verified beachfront property in a country we do not cover than ten more in Bulgaria. If you sell on a coast that is thin here, <a href="/submit/">submit it</a>: it is free, and the criterion is published so you can check before you bother.</p>
<p class="note">Updated automatically on every build, so this page cannot drift from the inventory.</p>`);
  }

  /* ── a listing that has been retired keeps its URL ──
     An indexed page that starts 404ing throws away whatever authority it had
     earned and leaves whoever follows the link nowhere. These pages say what
     happened, point at the replacement, and ask not to be indexed. */
  for (const r of (ctx.RETIRED || [])) {
    const url = `/home/${slug(r.country)}/${slug(r.name)}-${r.id}/`;
    const rep = r.replacement ? inv.find(p => p.id === r.replacement) : null;
    const same = inv.filter(p => p.country === r.country).slice(0, 3);
    write(url, layout({
      title: `No longer listed: ${r.name} | ${BRAND}`,
      desc: `This listing has been retired. ${r.reason === "duplicate" ? "It was the same property as another listing." : "The advert came down."}`,
      canonical: url, noindex: true,
      crumbs: [H, [countryPath(r.country), r.country], [url, "No longer listed"]],
      body: `<h1>This one is no longer listed</h1>
<p class="lead">${esc(r.name)}, ${esc(r.loc)}. Retired on ${esc(r.retired)}.</p>
<div class="card"><p style="margin:0">${esc(r.note || "The seller's advert came down.")}</p></div>
${rep ? `<h2>The listing we kept</h2>${grid([rep])}` : ""}
${same.length ? `<h2>Else in ${esc(r.country)}</h2>${grid(same)}<p><a href="${countryPath(r.country)}">Everything in ${esc(r.country)}</a></p>` : ""}
<p class="note">We keep this page rather than let the link break. It is marked not to be indexed, so it will drop out of search results on its own.</p>`,
    }), { inSitemap: false });
  }

  /* ── two more reports, generated from the inventory ── */
  {
    const band = (url, label, test, title, lead, body) => {
      const l = inv.filter(test).sort((a, b) => a.usd - b.usd);
      if (!l.length) return;
      const byC = {};
      l.forEach(p => (byC[p.country] = byC[p.country] || []).push(p));
      const order = Object.keys(byC).sort((a, b) => byC[b].length - byC[a].length);
      const med = a => { const v = a.map(p => p.usd).sort((x, y) => x - y); return v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2) };
      page(url, label, title,
        `${l.length} verified beachfront properties ${lead}, across ${order.length} countries, with what a foreigner can own and what closing costs add.`,
        `<h1>${esc(label)}</h1>
<p class="lead">${l.length} of our ${inv.length} listings are on the shore and ${esc(lead)}, spread across ${order.length} ${order.length === 1 ? "country" : "countries"}. Generated from the index rather than curated, so it changes when the inventory does.</p>
<div class="stat">
<div><div class="k">Listings</div><div class="v">${l.length}</div></div>
<div><div class="k">Cheapest</div><div class="v">${money(l[0].usd)}</div></div>
<div><div class="k">Median</div><div class="v">${money(med(l))}</div></div>
<div><div class="k">Countries</div><div class="v">${order.length}</div></div>
</div>
<h2>By country</h2>
<div class="tbl"><table class="resp"><thead><tr><th>Country</th><th>In this report</th><th>Cheapest</th><th>Median</th><th>Closing costs</th><th>Foreign ownership</th></tr></thead><tbody>
${order.map(c => {
          const li = byC[c], co = COSTS[c], r = OWN_RULES.find(x => x[1] === c), k = r ? r[2] : "conditional";
          return `<tr><td data-l="Country"><a href="${countryPath(c)}">${li[0].flag} ${esc(c)}</a></td><td data-l="Count">${li.length}</td><td data-l="Cheapest">${money(li[0].usd)}</td><td data-l="Median">${money(med(li))}</td><td data-l="Closing costs">${co ? `${co.lo}–${co.hi}%` : "—"}</td><td data-l="Ownership"><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
        }).join("")}
</tbody></table></div>
${body}
<h2>The ${Math.min(12, l.length)} we would look at first</h2>
${grid(l.slice(0, 12))}
<p class="note" style="margin-top:18px">Free to quote with a link back. Prices are the sellers' asking prices converted to US dollars at dated mid-market rates, not transaction prices.</p>`);
    };

    band("/reports/beachfront-under-100k/", "Beachfront under $100,000",
      p => p.usd < 100000,
      `Where beachfront property still costs under $100,000 | ${BRAND}`,
      "priced under $100,000",
      `<h2>What you are actually buying at this price</h2>
<p>Almost always one of three things. A studio or one-bedroom flat in a Black Sea or Red Sea resort block, which is why Bulgaria and Egypt dominate the count: that product exists in volume, it is genuinely on the sand, and it is cheap because the resort economy around it is seasonal. A plot of land, which is cheap per square metre and expensive in everything else. Or a property in a country where a foreigner cannot hold the land, where part of the low price is a discount for the structure you have to buy it through.</p>
<h2>The thing to check first</h2>
<p>At this price the commonest failure is not fraud, it is a service charge. A resort block with a pool, a reception and a beach bar costs money to run whether or not you are there, and on a $70,000 flat an annual charge of $1,200 is a meaningful part of the return. Ask for the last two years of accounts, not the headline figure.</p>
<p class="note">The floor of this index is ${money(cheapest)}. We do not publish anything cheaper, because everything cheaper that claimed to be on a beach turned out not to be.</p>`);

    band("/reports/beachfront-over-1m/", "Beachfront over $1,000,000",
      p => p.usd >= 1000000,
      `Beachfront property over $1,000,000, and what the premium buys | ${BRAND}`,
      "priced over $1,000,000",
      `<h2>What changes above a million</h2>
<p>Two things. The first is that sellers start stating a beach frontage in metres rather than describing the beach, which means a survey has usually been done and you can ask for it. The second is that the gap between a property on the sand and a property near it stops being a matter of taste and becomes most of the price: on this kind of plot you are buying the frontage, and the house is what happens to be standing on it.</p>
<h2>What does not change</h2>
<p>The ownership question. A foreigner's position in Thailand or Indonesia is the same at ten million as at seventy thousand, and the structures that make a cheap condo workable look very different when they hold an eight-figure asset. <a href="/ownership/">The country-by-country position is here</a>, and at this level it is worth paying a lawyer with no relationship to the seller to read it with you.</p>
<p>The other thing that does not change is our test. The dearest listing in this index carries the same caveat as the cheapest when its own photograph does not show what its heading claims.</p>`);
  }

  /* ── the cheapest in each country, which is the question people arrive with ── */
  {
    const url = "/cheapest-beachfront-by-country/";
    const rows = countries.map(c => {
      const l = ctx.byCountry(c).slice().sort((a, b) => a.usd - b.usd);
      return { c, p: l[0], n: l.length, co: COSTS[c], r: OWN_RULES.find(x => x[1] === c) };
    }).sort((a, b) => a.p.usd - b.p.usd);
    page(url, "Cheapest by country",
      `The cheapest beachfront property in each of ${countries.length} countries | ${BRAND}`,
      `The entry price for a property we can prove is on the shore, in every country this index covers, with closing costs and what a foreigner can hold.`,
      `<h1>The cheapest beachfront in each country</h1>
<p class="lead">One line per country: the least you can pay for a property whose own seller says it is on the shore, and what that country adds on top in closing costs. ${money(cheapest)} is the floor anywhere, and it is in ${esc(rows[0].c)}.</p>
<div class="tbl"><table class="resp"><thead><tr><th>Country</th><th>Cheapest we can prove</th><th>What it is</th><th>Plus closing</th><th>Ownership</th></tr></thead><tbody>
${rows.map(({ c, p, co, r }) => {
        const k = r ? r[2] : "conditional";
        const allIn = co ? Math.round(p.usd * (1 + (co.lo + co.hi) / 200)) : null;
        return `<tr><td data-l="Country"><a href="${countryPath(c)}">${p.flag} ${esc(c)}</a></td><td data-l="Cheapest"><strong>${money(p.usd)}</strong>${allIn ? `<div class="note">≈ ${money(allIn)} all in</div>` : ""}</td><td data-l="What it is"><a href="${listingPath(p)}">${esc(p.type)}</a><div class="note">${esc(p.loc)}</div></td><td data-l="Plus closing">${co ? `${co.lo}–${co.hi}%` : "—"}</td><td data-l="Ownership"><span class="chip ${k === "direct" ? "ok" : k === "conditional" ? "warn" : "crit"}">${esc(OWN[k][1])}</span></td></tr>`;
      }).join("")}
</tbody></table></div>
<h2>Read this column, not the first one</h2>
<p>The "all in" figure beside each price is the one that leaves your account, and it reorders the table. A country that looks cheap at the asking price and adds 15% in duty is dearer than one that looks dearer and adds 2%. On a beachfront purchase the second number is also the one nobody quotes you until late.</p>
<p class="note">Cheapest means the cheapest we have verified, not the cheapest in that country. <a href="/coverage/">Where this index is thin is published too.</a></p>`);
  }

  /* ── the vocabulary, which is the actual product ──
     Every one of these phrases was read on a real listing while building this
     index. Published because the single most useful thing a foreign buyer can
     own is the ability to read the seller's own language and know which side
     of the line a phrase falls on. */
  {
    const url = "/glossary/";
    const ACCEPT = [
      ["English", "absolute beachfront", "The strongest wording in English. The plot reaches the sand."],
      ["English", "the sand is your garden", "Marketing, but it is a claim about the boundary, and it is checkable."],
      ["English", "oceanfront", "On a rock shore this is the right word and we accept it. The water is the boundary."],
      ["Spanish", "a pie de playa", "Literally at the foot of the beach. Stronger than primera linea."],
      ["Spanish", "pie en la arena", "Foot in the sand. Rare and unambiguous."],
      ["Spanish", "sin cruzar carreteras", "Without crossing a road. The best thing a Spanish advert can add to primera línea, because it answers the question the adjective leaves open."],
      ["Portuguese", "pe na areia", "Foot in the sand. The Brazilian listings that use it mean it."],
      ["Portuguese", "frente total ao mar", "Full frontage to the sea, as opposed to frente ao mar which can mean facing it."],
      ["Italian", "fronte mare", "Sea front. Usually honest, but read on: residence fronte mare can mean the block, not the flat."],
      ["Italian", "sulla spiaggia", "On the beach. Unambiguous."],
      ["Romanian", "prima linie la mare", "First line at the sea. Common on the Black Sea and generally accurate."],
      ["Turkish", "denize sifir", "Zero to the sea. The clearest phrase in any language on this list."],
      ["Greek", "epi tis thalassis", "On the sea. Used sparingly and usually correctly."],
      ["French", "pieds dans l'eau", "Feet in the water. The French listings that use it mean the boundary."],
      ["Croatian", "prvi red do mora", "First row to the sea."],
      ["Bulgarian", "parva liniya", "First line. On the Black Sea this usually means the block, so check the flat."],
      ["German", "direkt am Strand", "Directly on the beach."],
      ["Dutch", "aan het strand", "On the beach."],
      ["Thai", "tid talay", "Next to the sea. Weaker than it sounds; treat as a prompt to check."],
      ["Polish", "pierwsza linia brzegowa", "First shoreline. The adverts that use it mean the building, and the seventeen Polish listings we publish all say it."],
      ["Polish", "nad samym morzem", "Right on the sea itself. Samym is the word doing the work: nad morzem on its own only means the coast."],
      ["Portuguese", "primeira linha de mar", "First line of sea. Stronger than frente ao mar, which can describe which way the windows face."],
      ["Romanian", "direct pe plaja", "Directly on the beach. Read what comes before it: a pool can be on the beach too."],
    ];
    const REJECT = [
      ["English", "beach access", "Access from where? Every house in the town has beach access."],
      ["English", "walking distance", "A distance, not a boundary."],
      ["English", "steps from the beach", "Counted by the seller, never by you."],
      ["English", "sea views", "A view is not a frontage. The commonest single rejection we make."],
      ["English", "second line", "The seller is telling you it is not first line. Believe them."],
      ["Spanish", "a 5 minutos de la playa", "Five minutes by whose legs."],
      ["Spanish", "vistas al mar", "Sea views. Same rejection, different language."],
      ["Spanish", "primera linea", "On its own this often means the development, not the unit. Ask which."],
      ["Spanish", "basta con cruzar la calle", "You only have to cross the street. Then there is a street between the door and the sand, whatever the headline said. Seen under a primera línea title in Mojácar."],
      ["Spanish", "a solo unos pasos", "Only a few steps away. Steps are a distance, and a stated distance governs."],
      ["Portuguese", "a poucos passos da praia", "A few steps from the beach."],
      ["Italian", "vista mare", "Sea view."],
      ["Italian", "a pochi passi dal mare", "A few steps from the sea."],
      ["Greek", "50 metra apo tin thalassa", "50 metres from the sea. A stated distance always governs over a tag."],
      ["Turkish", "denize yakin", "Near the sea."],
      ["French", "vue mer", "Sea view."],
      ["Any", "beachfront complex", "The complex, not your door. Ask what is between your unit and the sand."],
      ["Any", "frontline development", "Same trap, one word longer."],
      ["Any", "Avenida Beira-Mar", "A street can be named after the sea. An address is not a position, and the word in front of the phrase is what tells them apart."],
      ["Portuguese", "vista mar sobre a praia", "A sea view over a beach. The commonest false claim in Portugal: four adverts passed our first reading on wording like this before we caught it."],
      ["Portuguese", "unidade fracionada", "The price buys a share of the flat and a fortnight a year, not the flat."],
      ["Portuguese", "a escassos minutos da praia", "A walking time written in words rather than figures, which is how it slips past a reader looking for a number."],
      ["Polish", "blisko plazy", "Near the beach. Near is the seller's word for not on."],
      ["Romanian", "la 100 m de plaja", "A stated distance settles the matter, whatever the headline says."],
    ];
    const row = r => `<tr><td data-l="Language">${esc(r[0])}</td><td data-l="Phrase"><strong>${esc(r[1])}</strong></td><td data-l="What it means">${esc(r[2])}</td></tr>`;
    page(url, "The vocabulary",
      `Beachfront in 14 languages: the phrases that count, and the false friends | ${BRAND}`,
      `The exact wording that puts a property on the sand in English, Spanish, Portuguese, Italian, Greek, Turkish, French, Croatian and more, and the phrases that sound like it and are not.`,
      `<h1>What the words actually mean</h1>
<p class="lead">We read listings in fourteen languages to build this index, and the single most useful thing we learned is that each language has a phrase that means the plot touches the water and three or four that sound like it and do not. Here is both lists. Nothing here is our opinion: every phrase below was read on a real advert.</p>
<h2 id="accept">Phrases we accept</h2>
<div class="tbl"><table class="resp"><caption>These place the property at the boundary. We still read the rest of the description.</caption><thead><tr><th>Language</th><th>Phrase</th><th>What it means</th></tr></thead><tbody>${ACCEPT.map(row).join("")}</tbody></table></div>
<h2 id="reject">Phrases we reject</h2>
<div class="tbl"><table class="resp"><caption>These describe proximity, a view, or a development. None of them is a frontage.</caption><thead><tr><th>Language</th><th>Phrase</th><th>Why it fails</th></tr></thead><tbody>${REJECT.map(row).join("")}</tbody></table></div>
<h2>The rule underneath all of it</h2>
<p>A phrase that describes <em>where you are relative to the beach</em> is proximity. A phrase that describes <em>where the plot stops</em> is a boundary. Only the second kind can be checked, and only the second kind survives a survey plan. When a listing uses both, as they often do, the proximity phrase is the honest one and the boundary phrase is the marketing.</p>
<p>One more thing worth knowing: in several of these languages the strong phrase is applied to the <strong>development</strong> rather than to the unit for sale. A Bulgarian block can be <em>parva liniya</em> while the flat you are buying faces the car park. That is not a lie, and it is why we read the whole description rather than one phrase.</p>
<p><a class="btn" href="/beachfront-criteria/">The criterion these feed</a> <a class="btn ghost" href="/rejected/">What we turned down</a> <a class="btn ghost" href="/how-to-check-a-beachfront-claim/">Check a claim yourself in ten minutes</a></p>`);
  }

  /* ── the ten-minute check ── */
  page("/how-to-check-a-beachfront-claim/", "Check a claim yourself",
    `How to check a beachfront claim in ten minutes | ${BRAND}`,
    `Six checks anyone can run from a laptop before contacting an agent: the wording, the satellite image, the shadow, the survey plan, the setback rule and the photographs.`,
    `<h1>How to check a beachfront claim in ten minutes</h1>
<p class="lead">You do not need us. Everything we do to a listing can be done from a laptop in about ten minutes, and if you are about to spend six figures it is worth doing yourself. Here is the whole method, in order of how much time it saves.</p>

<h2 id="one">1. Read the description, not the tag</h2>
<p>Find the sentence that places the property. Ignore the filters, the category and the badge. If the only beachfront claim is in the title and the description says something softer, the description is the one the agency will defend on the phone. <a href="/glossary/">The phrases that count, in fourteen languages, are here.</a></p>
<p class="note">Time: 1 minute. Catches: most of it.</p>

<h2 id="two">2. Look for a number</h2>
<p>A stated distance beats every adjective on the page. "50 m from the sea", "0.05 km to the beach", "Sea: 5 m" in a specification table. If a number is there, that is the answer, and the word beachfront above it is decoration. We reject on this alone several times a week.</p>
<p class="note">Time: 30 seconds. Catches: the confident fakes.</p>

<h2 id="three">3. Put the town into satellite view</h2>
<p>Open a map, switch to satellite, and look at that stretch of coast. You are looking for one thing: a continuous line running parallel to the water. A coastal road, a promenade, a railway, a seawall, a dune reserve. On most developed coasts there is one, and the question is only whether the property is on the landward side of it.</p>
<p class="note">Time: 2 minutes. Catches: Mediterranean and Black Sea blocks, almost all of Japan.</p>

<h2 id="four">4. Read the shadows in the photographs</h2>
<p>Agency photographs are taken to flatter, and the thing they most often flatter is the distance to the water. A wide shot from a balcony with the sea at the top of the frame usually means there is something between. A photograph taken from the water looking back at the house is the one that settles it, and an honest beachfront seller almost always has one.</p>
<p class="note">Time: 2 minutes. Catches: the ones that pass steps 1 to 3.</p>

<h2 id="five">5. Ask for the survey plan, not the brochure</h2>
<p>The plan shows where the plot stops. Most countries reserve a strip above the high-water mark as public land, so a property can be genuinely on the beach and still not own the sand in front of it. That is usually fine. What is not fine is finding out after the deposit.</p>
<p class="note">Time: one email. Catches: the expensive surprises.</p>

<h2 id="six">6. Check the setback rule for that country</h2>
<p>Spain's Ley de Costas, Italy's demanio marittimo, Greece's aigialos, Brazil's terreno de marinha, Mexico's federal zone. Every coastal country has one and they are not similar. It decides what you own, what you can rebuild, and sometimes whether an existing building is there legally. <a href="/ownership/">The country-by-country position is here.</a></p>
<p class="note">Time: 3 minutes. Catches: the ones that will cost you later rather than now.</p>

<h2>What we add on top</h2>
<p>Only this: we do it for every listing before we publish, we quote the sentence we relied on, and we publish the ones that failed. <a href="/rejected/">That last part is the one nobody else does.</a></p>
<p><a class="btn" href="/">Search the index</a> <a class="btn ghost" href="/questions-to-ask-an-agent/">What to ask the agent</a></p>`);

  /* ── the questions, by what you can actually hold ── */
  {
    const url = "/questions-to-ask-an-agent/";
    const sets = [
      ["Every country, every property", [
        "Which sentence in your own listing places this property at the water, and will you repeat it in writing?",
        "Can you send the survey plan or land registry extract showing the plot boundary?",
        "Is there a road, path, promenade, railway or reserve between the plot and the sand? If so, who owns it?",
        "Do you have a photograph taken from the water looking back at the property?",
        "What is the total cost to complete, including every tax and fee, as a number?",
        "Has the price changed in the last twelve months, and what was it before?",
        "Why is the owner selling?",
      ]],
      ["Where a foreigner takes the same title as a citizen", [
        "What is the annual property tax, and the community charge if there is one?",
        "Is the building on the plan, and does what is built match what is registered?",
        "Are there debts attached to the property? In several countries they follow the asset, not the seller.",
        "Who is the notary, and can I appoint my own lawyer with no relationship to you?",
      ]],
      ["Where a permit, threshold or approval stands in the way", [
        "Exactly which approval do I need, which body issues it, and what is the current waiting time?",
        "Have your last three foreign buyers in this district obtained it? How long did each take?",
        "Does this property clear whatever minimum price or size threshold applies to a foreign buyer here?",
        "What happens to my deposit if the approval is refused? Put the answer in the contract.",
      ]],
      ["Where the land cannot be foreign-owned at all", [
        "What exactly will I hold: a lease, a company, shares, or a usufruct? Show me the document.",
        "How many years remain, what happens at renewal, and who decides?",
        "If it is a company, who else holds shares, and what can they do without my agreement?",
        "What does a local lawyer with no connection to you say about this structure?",
        "What is the resale market for this structure? Who bought the last one and at what price?",
      ]],
    ];
    page(url, "What to ask the agent",
      `The questions to ask before you pay anything for beachfront property | ${BRAND}`,
      `Twenty questions grouped by what a foreigner can actually hold, from the survey plan to what happens to your deposit if an approval is refused.`,
      `<h1>What to ask, before any money moves</h1>
<p class="lead">None of these is clever. They are the questions whose answers we could not find on the listings we read, which is exactly why they are worth asking. Take the first group always, then the group that matches what you can legally hold in that country, which every listing page here states.</p>
${sets.map(([h, qs], i) => `<h2 id="q${i + 1}">${esc(h)}</h2><div class="card">${qs.map(q => `<div class="ok-row"><b>→</b><span>${esc(q)}</span></div>`).join("")}</div>`).join("")}
<h2>The one that matters most</h2>
<p>"Will you repeat that in writing?" An agency that will put the beachfront claim in an email is telling you something real. One that will not has just answered the question.</p>
<p><a class="btn" href="/ownership/">Which group applies, country by country</a> <a class="btn ghost" href="/how-to-check-a-beachfront-claim/">Check the claim first</a></p>`);
  }

  /* ── price per metre of beach, which nobody publishes ── */
  {
    const url = "/price-per-metre-of-beach/";
    const withFront = inv.filter(p => p.frontage).sort((a, b) => (a.usd / a.frontage) - (b.usd / b.frontage));
    page(url, "Price per metre of beach",
      `What a metre of private beach costs, by property | ${BRAND}`,
      `The figure that actually prices a beachfront plot, published for every listing in this index that states its frontage.`,
      `<h1>What a metre of beach costs</h1>
<p class="lead">Price per square metre of building is the number every portal publishes. On a beachfront plot it is close to meaningless: you are not buying the building, you are buying the frontage, and the building is what happens to be on it. ${withFront.length ? `Here is the other number, for the ${withFront.length} ${withFront.length === 1 ? "listing" : "listings"} in this index whose seller states a frontage.` : "No listing in the index currently states a frontage, so this page is empty until one does."}</p>
${withFront.length ? `<div class="tbl"><table class="resp"><thead><tr><th>Property</th><th>Frontage</th><th>Asking</th><th>Per metre</th></tr></thead><tbody>
${withFront.map(p => `<tr><td data-l="Property"><a href="${listingPath(p)}">${esc(p.name)}</a><div class="note">${p.flag} ${esc(p.loc)}</div></td><td data-l="Frontage">${p.frontage} m</td><td data-l="Asking">${money(p.usd)}</td><td data-l="Per metre"><strong>${money(Math.round(p.usd / p.frontage))}</strong></td></tr>`).join("")}
</tbody></table></div>` : ""}
<h2>Why so few</h2>
<p>Because almost no seller states it. In the whole of this index, ${withFront.length} of ${inv.length} listings give a frontage figure, and the rest describe the beach without measuring it. That absence is itself information: a seller who has measured the frontage usually has a survey plan, and a seller who has not usually has a view.</p>
<h2>How to use it</h2>
<p>Ask for the frontage in metres, in writing, before you look at anything else. Then divide. It turns an argument about whether a property is "really" beachfront into a number you can compare against the ${withFront.length > 1 ? "table above" : "rest of the market"}, and it is the single question that most reliably separates a seller who knows their boundary from one who does not.</p>
<p class="note">Frontage figures are the sellers' own, not measured by us. Where a seller states a range we take the lower end.</p>
<p><a class="btn ghost" href="/data/">All of this as data</a> <a class="btn ghost" href="/questions-to-ask-an-agent/">The rest of the questions</a></p>`);
  }

  /* ── rock or sand ── */
  {
    const url = "/rock-shore-or-sand/";
    const shoreOf = p => {
      const t = `${p.evid || ""} ${p.note || ""} ${p.name || ""}`.toLowerCase();
      if (/cliff|rock shore|rocky shore|on the rocks|\brock\b|\bcove\b/.test(t) && !/sand/.test(t)) return "rock";
      if (/sand|beach|playa|praia|spiaggia|areia|arena|plage/.test(t)) return "sand";
      return "unstated";
    };
    const g = { sand: [], rock: [], unstated: [] };
    inv.forEach(p => g[shoreOf(p)].push(p));
    page(url, "Rock shore or sand",
      `Beachfront does not always mean sand | ${BRAND}`,
      `Of ${inv.length} listings in this index, ${g.sand.length} describe sand, ${g.rock.length} are a rock shore where the water is the boundary, and ${g.unstated.length} never say.`,
      `<h1>Beachfront does not always mean sand</h1>
<p class="lead">Our criterion accepts a rock shore: if the water is the boundary of the plot, the property is on the shore whether or not there is a beach on it. That is the right rule, and it is also the one most likely to disappoint someone who did not read carefully. So here is the split, taken from the sellers' own wording.</p>
<div class="stat">
<div><div class="k">Describe sand or a beach</div><div class="v">${g.sand.length}</div><div class="s">of ${inv.length} listings</div></div>
<div><div class="k">A rock shore or a cove</div><div class="v">${g.rock.length}</div><div class="s">the water is the boundary, there is no beach</div></div>
<div><div class="k">Never say which</div><div class="v">${g.unstated.length}</div><div class="s">ask before you travel</div></div>
</div>
${g.rock.length ? `<h2 id="rock">The rock shores</h2>
<p>Every one of these qualifies, and not one of them has sand you can walk onto from the garden. If that is what you want, start here. If it is not, this list is the one to skip.</p>
${grid(g.rock.slice(0, 12))}` : ""}
<h2 id="why">Why we accept them</h2>
<p>Because the alternative is worse. A criterion that demanded sand would throw out the Ligurian coast, most of Croatia, the Plemmirio in Sicily and half the Greek islands, all of which are genuinely on the water, and it would keep a block fifty metres back from a beach because the word sand appears in its brochure. The boundary is the honest test. Whether that boundary is sand or rock is a separate question, and it is the buyer's to answer.</p>
<h2 id="ask">What to ask</h2>
<p>"Can I walk from the property onto a beach without crossing land I do not own?" It is a yes or a no, it cannot be answered with an adjective, and no seller has ever misunderstood it.</p>
<p class="note">We classify from the seller's own wording, not from a site visit. Where the wording does not say, we count it as not stated rather than guess.</p>`);
  }

  /* ── recently added ── */
  {
    const url = "/recently-added/";
    const recent = inv.slice().sort((a, b) => String(b.added).localeCompare(String(a.added))).slice(0, 24);
    const byDate = {};
    recent.forEach(p => (byDate[p.added] = byDate[p.added] || []).push(p));
    page(url, "Recently added",
      `Beachfront listings added recently | ${BRAND}`,
      `The newest verified beachfront properties in the index, newest first, with the date each one was checked.`,
      `<h1>What went in most recently</h1>
<p class="lead">Newest first. Each one was read, quoted, photographed and link-checked on the date shown, and nothing reaches this page without passing <a href="/beachfront-criteria/">the criterion</a>.</p>
${Object.keys(byDate).sort().reverse().map(d => `<h2>${esc(d)}</h2>${grid(byDate[d])}`).join("")}
<p><a class="btn ghost" href="/feed.xml">Subscribe to the feed</a> <a class="btn ghost" href="/changelog/">What else changed</a></p>`);
  }

  /* ── the human sitemap and the data hub ── */
  {
    page("/data/", "Open data",
      `Every listing, cost and rejection as open data | ${BRAND}`,
      `JSON, CSV and RSS for the whole index: listings, buying costs by country, foreign ownership rules and the published rejections.`,
      `<h1>Take the data</h1>
<p class="lead">All of it, free, with attribution and a link back. If you are building something and this is useful, use it. If you need a cut we do not publish, ask.</p>
<div class="tbl"><table class="resp"><thead><tr><th>File</th><th>What is in it</th><th>Rows</th></tr></thead><tbody>
<tr><td data-l="File"><a href="/listings.json">listings.json</a></td><td data-l="Contents">Every listing with its evidence quote, price, tenure, ownership category and coordinates</td><td data-l="Rows">${inv.length}</td></tr>
<tr><td data-l="File"><a href="/listings.csv">listings.csv</a></td><td data-l="Contents">The same, flattened for a spreadsheet</td><td data-l="Rows">${inv.length}</td></tr>
<tr><td data-l="File"><a href="/buying-costs.csv">buying-costs.csv</a></td><td data-l="Contents">Acquisition costs for a foreign buyer, by country, with the components named</td><td data-l="Rows">${Object.keys(COSTS).length}</td></tr>
<tr><td data-l="File"><a href="/foreign-ownership.csv">foreign-ownership.csv</a></td><td data-l="Contents">What a foreigner can hold, by country, in three categories</td><td data-l="Rows">${OWN_RULES.length}</td></tr>
<tr><td data-l="File"><a href="/rejected.csv">rejected.csv</a></td><td data-l="Contents">Properties marketed as beachfront that failed our test, with the reason</td><td data-l="Rows">${REJECTED.length}</td></tr>
<tr><td data-l="File"><a href="${SPACE_EN}data.csv">what-100k-buys-on-the-beach/data.csv</a></td><td data-l="Contents">Median price per m² built and the floor area $100,000 buys, by country and by coast (<a href="${SPACE_EN}">as a page</a>)</td><td data-l="Rows">${(() => { const h = spaceHeadline(inv); return h.rows + h.coasts; })()}</td></tr>
<tr><td data-l="File"><a href="/map.json">map.json</a></td><td data-l="Contents">Coordinates and price for the map layer</td><td data-l="Rows">${inv.length}</td></tr>
<tr><td data-l="File"><a href="/feed.xml">feed.xml</a></td><td data-l="Contents">RSS of new listings, with photographs</td><td data-l="Rows">40</td></tr>
</tbody></table></div>
<h2>The one thing to know about the prices</h2>
<p>They are asking prices converted to US dollars at dated mid-market rates, not transaction prices. Nobody publishes transaction prices in this market, and anyone who tells you they have them is estimating. The seller's own figure in the seller's own currency is in every row, so you can redo any conversion yourself.</p>
<h2>Licence</h2>
<p>Use requires attribution to ${BRAND} with a link. The prices and descriptions belong to the sellers and are quoted. The research, the structure, the classification and the rejections are ours.</p>
<p><a class="btn ghost" href="/press/">Figures a journalist can quote</a> <a class="btn ghost" href="/methodology/">How it was all checked</a></p>`);

    const sections = [
      ["Start here", [["/", "Search every listing"], ["/map/", "The map"], ["/countries/", "All countries"], ["/recently-added/", "Recently added"]]],
      ["Before you buy", [["/beachfront-criteria/", "What counts as beachfront"], ["/how-to-check-a-beachfront-claim/", "Check a claim in ten minutes"], ["/glossary/", "The vocabulary, in 14 languages"], ["/questions-to-ask-an-agent/", "What to ask the agent"], ["/costs/", "Buying costs by country"], ["/ownership/", "Who can own what"], ["/rock-shore-or-sand/", "Rock shore or sand"], ["/price-per-metre-of-beach/", "Price per metre of beach"]]],
      ["Reports", [["/reports/beachfront-under-100k/", "Beachfront under $100,000"], ["/reports/beachfront-under-250k/", "Beachfront under $250,000"], ["/reports/beachfront-over-1m/", "Beachfront over $1,000,000"], ["/cheapest-beachfront-by-country/", "The cheapest in each country"], ["/coverage/", "Where this index is thin"], ["/rejected/", "What we turned down"], ["/compare/", "Compare two coasts"]]],
      ["About", [["/about/", "Who runs this"], ["/methodology/", "How we check"], ["/how-we-make-money/", "How we make money"], ["/for-agencies/", "For agencies"], ["/press/", "Press and data"], ["/data/", "Open data"], ["/changelog/", "What changed"], ["/faq/", "Questions"], ["/contact/", "Contact"], ["/submit/", "Submit a property"]]],
      ["En español", [["/es/", "El índice en español"], ["/es/costes/", "Costes de compra"], ["/es/propiedad-extranjera/", "Quién puede comprar"], ["/es/que-es-primera-linea/", "Nuestro criterio"], ["/es/mapa/", "El mapa"]]],
    ];
    page("/sitemap/", "Every page",
      `Every page on ${BRAND}`,
      `A readable index of the whole site: the listings, the country pages, the guides, the reports and the data.`,
      `<h1>Every page here</h1>
<p class="lead">The machine-readable one is at <a href="/sitemap.xml">/sitemap.xml</a>. This is the one for people.</p>
${sections.map(([h, links]) => `<h2>${esc(h)}</h2><ul class="plain">${links.map(([u, t]) => `<li><a href="${u}">${esc(t)}</a></li>`).join("")}</ul>`).join("")}
<h2>Countries</h2>
<p>${countries.map(c => `<a href="${countryPath(c)}">${esc(c)}</a>`).join(" · ")}</p>
<h2>By price</h2>
<p>${BANDS.map(b => `<a href="${bandPath(b)}">Beachfront ${esc(b.label)}</a>`).join(" · ")}</p>
<p class="note" style="margin-top:20px">${inv.length} listings, ${countries.length} countries. Generated on every build, so it cannot drift from what is actually published.</p>`);
  }

  /* ── 404 ── */
  write("/404.html", layout({
    title: `Not found | ${BRAND}`, desc: "That page is not here.", canonical: "/404.html", noindex: true,
    body: `<h1>That page is not here</h1>
<p class="lead">A listing that has been sold or withdrawn is taken down, and old links sometimes point at one.</p>
<form action="/" method="get" class="card" role="search" style="max-width:520px">
<p style="margin:0 0 8px"><label for="nf-q"><strong>Search the index</strong></label></p>
<p style="margin:0;display:flex;gap:8px;flex-wrap:wrap"><input id="nf-q" name="q" type="search" placeholder="a country, a town, a type" style="flex:1 1 150px;min-width:0;padding:10px;border:1px solid var(--line2);border-radius:9px">
<button class="btn" type="submit">Search</button></p>
</form>
<p><a class="btn ghost" href="/countries/">Browse by country</a> <a class="btn ghost" href="/map/">Open the map</a> <a class="btn ghost" href="/recently-added/">What went in recently</a></p>
<h2>The pages people reach most</h2>
<ul class="plain">
<li><a href="/beachfront-criteria/">What counts as beachfront here</a></li>
<li><a href="/glossary/">The vocabulary, in fourteen languages</a></li>
<li><a href="/costs/">What it costs to buy, country by country</a></li>
<li><a href="/ownership/">What a foreigner can actually own</a></li>
<li><a href="/rejected/">The properties we turned down</a></li>
<li><a href="/price/under-100k/">Beachfront under $100,000</a></li>
<li><a href="/sitemap/">Every page on the site</a></li>
</ul>
<p class="note">If you got here from a link on another site, <a href="/contact/">tell us where</a> and we will either restore the page or point the link somewhere useful.</p>`,
  }), { inSitemap: false });
}
