#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Round 10, 23 November 2026: the four accessibility failures that axe still
reported on the front page, found while verifying round 9 before publishing it.

Run once on a checkout, by .github/workflows/round10.yml, after
scripts/round9-es-a11y.py and before the build. Every change is an exact string
replacement, so it can be read here and it refuses rather than guess if a file
has moved under it. Running it twice changes nothing. It deletes itself, the
round 9 script and both workflows in the same commit.

What it changes, all in src/template.html:
  1. the units button said "m2" on screen and "Switch between square metres and
     square feet" to a screen reader, which is axe's label-content-name-mismatch
     (serious): someone using voice control says what they see and nothing
     happens. The visible glyph now opens the name, and the toggle keeps it in
     step.
  2. the same for the theme button, which reads "Dark" or "Light".
  3. the big call to action on a listing carries a second line at 11.5 px. At
     .85 opacity it sat at 4.26:1 in the light scheme and 3.06:1 in the dark
     one, both under 4.5:1, and the first line was at 3.63:1 in the dark one.
     The sub-line goes to full white and the dark scheme gives the button its
     own darker blue, since --s1 there is the lighter blue the rest of the dark
     palette wants for links.
  4. the data, ownership, verify, for-agents and panel views each hid the page's
     only heading of the first rank along with the hero, so axe reported
     page-has-heading-one on all five. It cannot be fixed in the markup:
     check.mjs refuses a page carrying more than one, and it is right to,
     because only one view is ever on screen. The active view gets one, written
     by nav().
"""
import io, os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "."
P = "src/template.html"

EDITS = [
# 1 units
('<button class="ctl" id="units" title="Units" aria-label="Switch between square metres and square feet">m\u00b2</button>',
 '<button class="ctl" id="units" title="Units" aria-label="m\u00b2, switch between square metres and square feet">m\u00b2</button>'),
('  e.target.textContent=S.units==="m2"?"m\u00b2":"ft\u00b2";renderResults();if(S.view==="panel")renderPanel()};',
 '  e.target.textContent=S.units==="m2"?"m\u00b2":"ft\u00b2";e.target.setAttribute("aria-label",(S.units==="m2"?"m\u00b2":"ft\u00b2")+", switch between square metres and square feet");renderResults();if(S.view==="panel")renderPanel()};'),
('if(saved.units){S.units=saved.units;const e=document.getElementById("units");if(e)e.textContent=S.units==="m2"?"m\u00b2":"ft\u00b2"}',
 'if(saved.units){S.units=saved.units;const e=document.getElementById("units");if(e){e.textContent=S.units==="m2"?"m\u00b2":"ft\u00b2";e.setAttribute("aria-label",(S.units==="m2"?"m\u00b2":"ft\u00b2")+", switch between square metres and square feet")}}'),
# 2 theme
('<button class="ctl" id="tt" aria-label="Switch colour theme">Dark</button>',
 '<button class="ctl" id="tt" aria-label="Dark, switch colour theme">Dark</button>'),
('const syncT=()=>tt.textContent=document.documentElement.dataset.theme==="dark"?"Light":"Dark";',
 'const syncT=()=>{const w=document.documentElement.dataset.theme==="dark"?"Light":"Dark";tt.textContent=w;tt.setAttribute("aria-label",w+", switch colour theme")};'),
('  const t=document.getElementById("tt");if(t)t.textContent=saved.theme==="dark"?"Light":"Dark"}',
 '  const t=document.getElementById("tt");if(t){const w=saved.theme==="dark"?"Light":"Dark";t.textContent=w;t.setAttribute("aria-label",w+", switch colour theme")}}'),
# 3 call to action contrast
('.ctaBig small{display:block;font-size:11.5px;font-weight:550;opacity:.85;letter-spacing:0}',
 '''.ctaBig small{display:block;font-size:11.5px;font-weight:550;letter-spacing:0}
/* The call to action carries two lines of white on blue, and the second one is
   11.5 px. An opacity of .85 left it at 4.26:1 in light and 3.06:1 in dark,
   both under 4.5:1, so the sub-line is now full white and the dark scheme
   gives the button its own darker blue instead of the lighter --s1 that the
   rest of the dark palette wants for links. The hover shade follows, because
   --s1d in dark is a pale blue that would put white text at about 2:1. */
html[data-theme="dark"] .ctaBig{background:#1f5fb0}
html[data-theme="dark"] .ctaBig:hover{background:#17497f}'''),
# 4 one heading of the first rank in every view
("""function nav(v){
  S.view=v;
  document.querySelectorAll(".view").forEach(e=>e.classList.toggle("on",e.id==="v-"+v));""",
 """/* Every view but the listings one hid the page's only heading of the first
   rank along with the hero, so axe reported page-has-heading-one on all five.
   The heading cannot sit in the markup: check.mjs refuses a page with more
   than one of them, and it is right to, because only one view is ever on
   screen. So the active view gets one, written here, and the hero keeps its
   own. */
const VIEW_H1={
  data:"Market data: what beachfront actually costs",
  guide:"Foreign ownership, country by country",
  method:"How we verify a beachfront claim",
  agents:"List your beachfront properties",
  panel:"Your panel"
};
function viewHeading(v){
  const sec=document.querySelector("#v-"+v+" section");
  if(!sec||!VIEW_H1[v])return;
  if(sec.firstElementChild&&sec.firstElementChild.tagName==="H1")return;
  const h=document.createElement("h1");
  h.className="srv";h.textContent=VIEW_H1[v];
  sec.insertBefore(h,sec.firstChild);
}
function nav(v){
  S.view=v;
  viewHeading(v);
  document.querySelectorAll(".view").forEach(e=>e.classList.toggle("on",e.id==="v-"+v));"""),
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
            sys.exit("round10: refusing, %d match(es) for an edit in %s:\n%s"
                     % (s.count(old), P, old[:120]))
        s = s.replace(old, new)
        done += 1
    io.open(path, "w", encoding="utf-8", newline="").write(s)
    print("round10: %d edit(s) applied, %d already in place" % (done, skipped))
    for gone in ("scripts/round10-a11y.py", "scripts/round9-es-a11y.py",
                 ".github/workflows/round10.yml", ".github/workflows/round9.yml"):
        f = os.path.join(ROOT, gone)
        if os.path.exists(f):
            os.remove(f)
            print("round10: removed " + gone)

main()
