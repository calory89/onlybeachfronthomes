/* Written pages that live in their own module.

   content.mjs is 88 KB and es.mjs is 79 KB. A page that carries real code, as
   /claim-check/ does, does not belong inside either of them, and a page should
   not have to wait for an 88 KB file to move. Anything registered here gets a
   page, a sitemap entry and its hreflang pair exactly as the pages in those
   files do. Move a page into content.mjs when it stops being code and starts
   being prose.

   Called after generateEs, because the Spanish chrome is read back from the
   Spanish index that run just wrote. */
import fs from "node:fs";
import path from "node:path";
import { BRAND } from "./lib.mjs";
import { WRITTEN } from "./i18n.mjs";
import { claimCheckEn, claimCheckEs } from "./claim.mjs";

/* The Spanish navigation and footer, taken from the Spanish index page the
   generator has just produced rather than copied into this file.

   es.mjs owns them. A second copy here would be a second source of truth, and
   the first time Carlos added a page to the Spanish menu one Spanish page
   would quietly disagree with every other one. Reading them back means this
   page follows that menu wherever it goes, and throws if the shape it reads
   is not the shape it expects, rather than publishing a page with no menu. */
function spanishChrome(root) {
  const file = path.join(root, "public", "es", "index.html");
  if (!fs.existsSync(file)) {
    throw new Error("extra-pages: /es/ has not been generated yet, so the Spanish menu cannot be read");
  }
  const h = fs.readFileSync(file, "utf8");
  const nav = h.match(/<nav class="navlinks"[^>]*>([\s\S]*?)<\/nav>/);
  const footer = h.match(/<footer class="ft">[\s\S]*?<\/footer>/);
  if (!nav || !footer) {
    throw new Error("extra-pages: the Spanish index no longer has a .navlinks nav or a .ft footer");
  }
  const links = [...nav[1].matchAll(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map(m => [m[1], m[2]]);
  if (links.length < 4) {
    throw new Error(`extra-pages: read only ${links.length} links out of the Spanish menu`);
  }
  return { nav: links, footer: footer[0] };
}

export function generateExtraPages(ctx) {
  const { root, write, layout, breadcrumbLD } = ctx;

  /* English. The same positional arguments content.mjs uses, so a page can be
     moved there later without touching the page itself. */
  const H = ["/", "Home"];
  const pageEn = (url, label, title, desc, body, extra = []) => write(url, layout({
    title, desc, canonical: url, crumbs: [H, [url, label]], body,
    alt: WRITTEN[url] ? [{ lang: "en", href: url }, { lang: "es", href: WRITTEN[url] }] : [],
    jsonld: [breadcrumbLD([H, [url, label]]), ...extra],
  }));

  /* Spanish. The same options object es.mjs uses, and the page sets its own
     crumbs and its own hreflang pair. */
  const es = spanishChrome(root);
  const pageEs = (url, opts) => write(url, layout({
    ...opts, canonical: url, lang: "es", nav: es.nav, footer: es.footer,
    alt: opts.alt || [],
    jsonld: opts.jsonld || [breadcrumbLD(opts.crumbs || [])],
  }));

  claimCheckEn(pageEn, BRAND);
  claimCheckEs(pageEs, ["/es/", "Inicio"]);
}
