#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Round 10, second part, 23 November 2026: the layout shift on the front page.

Lighthouse on the live front page measured a cumulative layout shift of 0.102,
three passes in a row, which is over the 0.1 that counts as good and is the one
page search cares about most. One shift, at about 420 ms, worth all of it.

Two causes, both the same mistake: space that the application fills later was
not reserved at the first byte.

  1. the photograph column in the hero is appended by the application, and the
     grid it lives in only existed once it was there, so the hero grew from
     238 px to 324 px and pushed the whole page down. The grid and the column's
     height are now in the stylesheet from the start. With the column absent the
     right third of the hero is empty, which is what it looked like before it
     was added.
  2. the row of quick filter chips is written by the application into an empty
     div, which went from 0 to 31 px. It now holds that 31 px from the start.

Measured after, with the same build served locally: 0.0000 at 1350, 1200, 1100,
1099, 900, 375 and 320 px, no horizontal scroll and no errors at any of them.

Run once by .github/workflows/round10b.yml, which builds, runs scripts/check.mjs
and commits only if both pass. Exact string replacements, idempotent, deletes
itself and its workflow in the same commit.
"""
import io, os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
P = "src/template.html"

EDITS = [
("""@media(min-width:1100px){
  .hero .wrap.hasCol{display:grid;grid-template-columns:minmax(0,1fr) 420px;column-gap:44px;align-items:center}
  .hero .wrap.hasCol>*:not(.hcol){grid-column:1;min-width:0}""",
 """@media(min-width:1100px){
  /* The photograph column is appended by the application, and until round 10
     the grid it lives in only existed once it was there: the hero grew from
     238 px to 324 px a few hundred milliseconds in and pushed the whole page
     down, which Lighthouse measured as a layout shift of 0.102 on the one page
     that matters most for search. The grid and the column's height are now
     reserved from the first byte, so appending the photographs moves nothing.
     With the column absent the right third of the hero is simply empty, which
     is what a wide hero already looked like before round 2 added it. */
  .hero .wrap,
  .hero .wrap.hasCol{display:grid;grid-template-columns:minmax(0,1fr) 420px;column-gap:44px;align-items:center;min-height:262px}
  .hero .wrap>*:not(.hcol),
  .hero .wrap.hasCol>*:not(.hcol){grid-column:1;min-width:0}"""),
('    <div class="chips" id="quickChips"></div>',
 '    <div class="chips" id="quickChips" style="min-height:31px"></div>'),
]

def main():
    path = os.path.join(ROOT, P)
    s = io.open(path, encoding="utf-8").read()
    done = skipped = 0
    for old, new in EDITS:
        if new in s and old not in s:
            skipped += 1
            continue
        if s.count(old) != 1:
            sys.exit("round10b: refusing, %d match(es) for an edit in %s:\n%s"
                     % (s.count(old), P, old[:120]))
        s = s.replace(old, new)
        done += 1
    io.open(path, "w", encoding="utf-8", newline="").write(s)
    print("round10b: %d edit(s) applied, %d already in place" % (done, skipped))
    for gone in ("scripts/round10b-cls.py", ".github/workflows/round10b.yml"):
        f = os.path.join(ROOT, gone)
        if os.path.exists(f):
            os.remove(f)
            print("round10b: removed " + gone)

main()
