# onlybeachfronthomes.com

A marketplace for beachfront property only. One static page, no framework, no build
dependencies beyond Node.

## Layout

| Path | What it is |
|---|---|
| `src/template.html` | The whole application: markup, CSS and JavaScript. This is the file you edit. |
| `src/data.js` | The inventory: `INVENTORY`, `COSTS`, `OWN_RULES`, `REJECTED`. Data only, no logic. |
| `public/img/` | Every listing photo, committed. They are part of the site, not an upload. |
| `public/.htaccess`, `robots.txt`, `sitemap.xml` | Served as they are. |
| `scripts/build.mjs` | Puts `src/data.js` into `src/template.html` at `/*__DATA__*/` and writes `public/index.html`. |
| `scripts/check.mjs` | Refuses to publish a build that breaks one of the rules below. |

`public/index.html` is generated, so it is not committed.

## Publishing

Push to `main`. GitHub Actions builds, runs the checks and publishes. Nothing is
uploaded by hand, and nothing is published that fails a check. See `DEPLOY.md`.

## The rules the build enforces

These are not style preferences. Each one is a mistake that reached production once.

1. **Our own domain is never glued in front of a template value.** A global
   find-and-replace once turned every seller link into
   `onlybeachfronthomes.com/https://seller.com/...` and every photo path into a 404.
   All 127 listings pointed nowhere.
2. **Every photo the page asks for exists in `public/img/`.** The image folder
   vanished from the server once and the site quietly fell back to drawings.
3. **The inline script parses** and every JSON-LD block is valid JSON.
4. **Eco Beach City is in the inventory with its current price**, and no listing is missing a
   photo or a real external link.
5. **No file over 25 MiB** — Cloudflare Pages rejects the entire deploy if one exists.

## Editing

- A change to the look or behaviour: `src/template.html`.
- A new listing, a price, a photo: `src/data.js`, and the photo into `public/img/`.
- Then `node scripts/build.mjs && node scripts/check.mjs`, or just push and read the
  Actions log.
