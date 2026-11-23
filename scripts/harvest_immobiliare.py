#!/usr/bin/env python3
"""The route into Italy, written down because finding it cost most of a round.

The problem
-----------
immobiliare.it, idealista.com, subito.it, spitogatos.gr and fotocasa.es all
answer an ordinary request with 403. On 22 November that closed Spain, Italy
and Greece at once, which is why those three countries have the thinnest
coverage in the index while Bulgaria has the fattest.

What the robots files actually say
----------------------------------
Checked on 23 November 2026, all five served robots.txt at 200:

  immobiliare.it  the wildcard group disallows /ricerca-mappa/, /search-list,
                  /search-map and a list of scripts. Result pages such as
                  /vendita-case/<region>/ and adverts at /annunci/<id>/ are
                  not disallowed. No AI agent is named anywhere.
  idealista.com   the wildcard group disallows photo and virtual-tour paths,
                  /pagina/, and many ordenado-por sort orders. /buscar/,
                  /geo/ and /inmueble/<id>/ are not disallowed, and the
                  result pages carry robots "index, follow". No AI agent is
                  named.
  spitogatos.gr   the wildcard group disallows only map search, the annual
                  reports, /mySpitogatos/ and /wp-admin/. The 1,773-line bad
                  bot blocker it pastes in names AIBOT and CCBot, neither of
                  which is us.
  fotocasa.es     the wildcard group disallows /buscar/, which is the search
                  path, so its result pages are off limits.
  subito.it       the file opens by saying in words that using search robots
                  or any other automatic method to reach the site is
                  forbidden without permission. That is a written refusal of
                  aggregation, the same thing merrjep.al says, so subito.it
                  is closed for harvesting the way merrjep.al and Rightmove
                  are. The twelve Italian listings already in the index came
                  from subito before this was read; nothing new is taken.

How the pages are read
----------------------
Firecrawl with its ordinary proxy, which is enough: immobiliare.it and
idealista.com both answer it at 200. The stealth proxy is not used. A portal
that answers 403 to a normal request has refused, and dressing the request up
until it stops refusing is not a method this project uses.

Where the credit goes
---------------------
Reading result pages one after another spends a page of credit for a handful
of candidates, because almost every advert that says "fronte mare" means its
terrace. So the order is reversed: a site-scoped search first, to find the
adverts whose own snippet makes a claim about the building, and a page fetch
only for those. Four fetches this round produced two publishable homes, where
a blind crawl of the same four pages of results would have produced none.

What the adverts give and what they do not
------------------------------------------
An /annunci/<id>/ page gives the price, the floor area in both the habitable
and the commercial figure, rooms, bathrooms, floor, condition, energy class,
the photographs on pwm.im-cdn.it, whether the seller is an agency or a
privato, and the seller's description in full. It does not give a coordinate
unless the map has loaded, so a pin comes from the geocoder, bounded to the
country, exactly as scripts/enrich_olx.py and scripts/repin.py do it, and the
listing's note then says the pin is the town or hamlet centre rather than the
building.

Reading the claim
-----------------
scripts/screen.py does the first pass and this round was tightened twice for
Italian and Spanish: a claim attached to a terrace, a balcony, a window or a
view no longer counts, and a Spanish advert that puts the building "sobre el
paseo marítimo" is treated as the stated separation it is. The second pass is
still a person reading the whole advert, and it still rejects things the
regular expression keeps: a headline that shouts FRONTE MARE over a body that
only offers a view, and an advert with no price at all, which cannot be
measured against anything.
"""
