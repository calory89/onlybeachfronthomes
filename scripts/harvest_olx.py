#!/usr/bin/env python3
"""The OLX pipeline, for every OLX country the index can reach.

scripts/harvest_bg.py proved the shape of this against OLX Bulgaria: collect
the cards off the coastal towns' own pages, then open each advert and read what
the seller actually wrote. The platform is the same in Poland and Romania down
to the markup, so the only country-specific parts are the search paths, the
money, and the words. Those live in COUNTRIES and nothing else here knows which
country it is working on.

Three gates, in this order, and all three read the seller's own words:

  1. NOT_A_HOME, on the first words of the title, where the thing being sold is
     named. A shop on the front row is still not somewhere to live.
  2. PROJECT and DISQUAL. A plot, a shell, a renovation, a second row, a stated
     walk to the beach: each is a reason the advert itself gives.
  3. BOUNDARY. Something has to place the property at the water, in the
     seller's words, or it does not go in.

  and NEGATED, because "not on the first line of the sea" contains the phrase
  it denies.

Usage:
  harvest_olx.py collect --country pl --pages 4 > pool/pl.jsonl
  harvest_olx.py verify  --country pl < pool/pl.jsonl > pool/pl-passed.jsonl
"""
import argparse, gzip, html as htmlmod, io, json, random, re, sys, time
import urllib.request

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")

# ─────────────────────────── Poland ───────────────────────────
# The Baltic coast, west to east: the Szczecin lagoon, the open coast, the
# Pomeranian beaches, then the Gulf of Gdansk and the Hel peninsula.
PL_TOWNS = [
    "swinoujscie", "miedzyzdroje", "dziwnow", "pobierowo", "rewal", "niechorze",
    "pogorzelica", "mrzezyno", "dzwirzyno", "kolobrzeg", "ustronie-morskie",
    "sarbinowo", "mielno", "darlowo", "jaroslawiec", "ustka", "rowy", "leba",
    "wladyslawowo", "jastrzebia-gora", "karwia", "jastarnia", "kuznica", "hel",
    "gdynia", "sopot", "krynica-morska", "stegna", "jantar",
]

PL_BOUNDARY = re.compile(
    r"(pierwsz\w* lini\w* brzegow\w*"          # first coastal line
    # "w pierwszej linii zabudowy" is a planning term for the front row of
    # buildings on any street, and three adverts used it about an estate and a
    # town centre. On its own it is not a claim about the sea, so the sea has
    # to be named within a few words of it.
    r"|pierwsz\w* lini\w*(?:\W+\w+){0,4}\W+(?:morz\w*|plaż\w*|ba[łl]tyk\w*|brzeg\w*)"
    r"|(?:morz\w*|plaż\w*|ba[łl]tyk\w*)(?:\W+\w+){0,3}\W+pierwsz\w* lini\w*"
    r"|przy samej plaz\w*|przy samej plaży"   # right at the beach itself
    r"|bezpośrednio (?:przy|nad) (?:plaz\w*|plaż\w*|morz\w*)"
    r"|wejście (?:na|z) plaż\w*"            # its own way onto the beach
    r"|z wyjściem na plaż\w*"
    r"|nad samym morzem"                        # right on the sea
    r"|first line|beach ?front|sea ?front)", re.I)

PL_DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:m|metr\w*)\s*(?:od|do)\s*(?:plaż\w*|plaz\w*|morz\w*)"
    # "wejście na plażę oddalone o 1km" is a kilometre, and a kilometre is not
    # a front row however warmly the rest of the advert reads.
    r"|\b\d+(?:[.,]\d+)?\s*km\b"
    r"|oddalon\w*\s+o\s+\d"
    r"|(?:\b\d+|kilka)\s*(?:min|minut\w*)[^.]{0,26}?(?:plaż\w*|plaz\w*|morz\w*)|(?:plaż\w*|plaz\w*|morz\w*)[^.]{0,26}?(?:\b\d+|kilka)\s*(?:min|minut\w*)"
    r"|druga linia|drugiej linii"
    r"|blisko (?:plaż\w*|morz\w*)|w pobliżu (?:plaż\w*|morz\w*)"
    r"|kilka minut|spacerem do)", re.I)

# What is being sold. Every Polish house advert names the działka the house
# stands on, and "Dom z dużą działką" is a house, not a plot, so the plot
# nouns only decide it when the title names no dwelling at all.
PL_DWELLING = re.compile(
    r"(mieszkan\w*|\bdom\b|domek|apartament\w*|kawalerk\w*|studio\b|garsonier\w*"
    r"|penthouse|wil(?:la|li)\w*|lokal mieszkaln\w*|\bflat\b|apartment|house\b)", re.I)
PL_SUBJECT_PLOT = re.compile(r"(działk\w*|grunt\w*|\bplot\b|\bland\b)", re.I)

# The state of the building, anywhere in the advert. These are not ambiguous:
# nobody writes "stan surowy" about a home that can be lived in.
PL_PROJECT = re.compile(
    r"(do (?:\w+ )?remontu|do wykończenia|stan surowy|stan deweloperski"
    r"|w budowie|w trakcie budowy"
    r"|shell|under construction|off.?plan)", re.I)

PL_NOT_A_HOME = re.compile(
    r"(lokal\b|biuro\b|garaż\b|magazyn\b|hala\b"
    r"|pensjonat\b|hotel\b|restauracj\w*|sklep\b|działalność"
    r"|shop\b|office\b|garage\b|warehouse\b)", re.I)

# ─────────────────────────── Romania ──────────────────────────
RO_TOWNS = [
    "mamaia", "mamaia-nord", "navodari", "corbu", "constanta", "agigea",
    "eforie-nord", "eforie-sud", "tuzla", "costinesti", "olimp", "neptun",
    "jupiter", "venus", "saturn", "cap-aurora", "mangalia", "doi-mai",
    "vama-veche", "sulina", "sfantu-gheorghe",
]

RO_BOUNDARY = re.compile(
    r"(prim\w* linie"                            # first line
    r"|prima linie la mare|prima linie mare"
    r"|direct pe plaj\w*|pe plaj\w*"             # directly on the beach
    r"|acces direct (?:la|pe) plaj\w*"
    r"|chiar pe plaj\w*|la doi pași de apă"
    r"|first line|beach ?front|sea ?front)", re.I)

RO_DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:m|metri)\s*(?:de|pana|până|fata|față)?\s*(?:la|de la)?\s*(?:plaj\w*|mare)"
    # Romanian puts the distance after the water as readily as before it:
    # "distanta pana pe plaja este de 50 metri" is a stated fifty metres, and it
    # read as beachfront because the test only looked for the other order. The
    # unit must not be a square metre, or every area becomes a distance.
    r"|(?:plaj\w*|mare)[^.]{0,36}?\b\d{2,4}\s*(?:m(?![a-zp²])|metri\b)(?!\s*p|\s*pătra|\s*patra)"
    # "langa intrarea pe plaja" is next to the way onto the beach, which is a
    # claim about a path and not about where the building stands.
    r"|l[âa]ng[ăa]\s+(?:intrarea|intrare|accesul|acces)\b"
    r"|(?:\b\d+|c[âa]teva|cativa)\s*minut\w*[^.]{0,26}?(?:plaj\w*|mare\b)|(?:plaj\w*|mare\b)[^.]{0,26}?(?:\b\d+|c[âa]teva|cativa)\s*minut\w*"
    r"|a doua linie|linia a doua"
    r"|aproape de (?:plaj\w*|mare)|in apropiere de (?:plaj\w*|mare)"
    r"|la câțiva pași|cativa pasi)", re.I)

RO_DWELLING = re.compile(
    r"(apartament\w*|garsonier\w*|\bcas[ăa]\b|vil[ăa]\b|duplex|penthouse"
    r"|studio\b|\bflat\b|apartment|house\b)", re.I)
RO_SUBJECT_PLOT = re.compile(r"(\bteren\b|\bloturi\b|lot de teren|\bplot\b|\bland\b)", re.I)

RO_PROJECT = re.compile(
    r"(necesită renovare|necesita renovare|de renovat"
    r"|în construcție|in constructie|semifinisat|structură de beton"
    r"|shell|under construction|off.?plan)", re.I)

RO_NOT_A_HOME = re.compile(
    r"(spațiu comercial|spatiu comercial|birou\b|garaj\b|depozit\b"
    r"|pensiune\b|hotel\b|restaurant\b|magazin\b"
    r"|shop\b|office\b|garage\b|warehouse\b)", re.I)

# ─────────────────────────── Bulgaria ────────────────────────
# Kept here so one script can run every country the index harvests, with the
# same vocabularies scripts/harvest_bg.py proved.
# Portugal. Imovirtual is the same group's portal as Otodom and Storia, so it
# is read by scripts/harvest_otodom.py and never by the OLX crawler; what it
# needs from here is the language, not the town list.
#
# "Primeira linha" is the claim. "Frente ao mar" is kept because in Portuguese
# listings it is written about the building and not about the view, but a
# stated distance or a walking time still disqualifies, and those are the two
# ways a Portuguese advert admits the sea is further off than it sounds.
# "Primeira linha" on its own is not a claim about the sea. One advert used it
# about the shops: "todos os servicos e comercio para uma primeira linha de
# necessidades". So the phrase has to be followed by the water, and "beira-mar"
# on its own is gone entirely: four adverts from one agency carried nothing but
# "Venha conhecer este paraiso a Beira Mar!", which is a slogan and not a
# position.
PT_BOUNDARY = re.compile(
    r"(primeir[ao]s? linha (?:de |da |do )?(?:mar|praia|costa|oceano|areia|dunas)"
    r"|1ª linha (?:de |da |do )?(?:mar|praia|costa|oceano)"
    r"|primeira linha(?=[^.]{0,36}(?:\bmar\b|praia|costa|oceano|areia))"
    r"|frente (?:ao |de |para o )?mar\b|frente [àa] praia"
    r"|em frente [àa] praia|em frente ao mar"
    r"|p[ée]s? na areia|[àa] beira da praia"
    # direto and directo are both written, and the preposition is a, à or a
    # with a combining grave depending on who typed the advert
    r"|acesso dire[ct]{1,2}o[^.]{0,4}(?:praia|areia|mar)"
    r"|junto [àa] areia"
    r"|first line(?=[^.]{0,34}(?:sea|beach|water|ocean|coast|shore))"
    # English-language adverts for Portuguese homes are common enough that the
    # English way of saying it belongs in the Portuguese gate
    r"|direct (?:beach|sea|private beach) access|on the (?:beach|sand|shore)"
    r"|beach ?front|ocean ?front|sea ?front)", re.I)

# A distance, a walking time, a second line, or the word that admits the sea is
# near rather than in front: perto, próximo, a poucos passos.
PT_DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:m|metros)\s*(?:da|do|de|at[ée])\s*(?:praia|mar|areia)"
    # Spelled out on purpose. "Apartamento com area total de 222m" is an area
    # and "a praia fica a 300 metros" is a distance, and bare m cannot tell
    # them apart in a language that writes both.
    r"|(?:praia|mar|areia)[^.]{0,36}?\b\d{2,4}\s*metros\b"
    # and a walking time only counts when it is a walk to the water. The number
    # is often a word rather than a digit: "a escassos minutos da praia".
    r"|(?:\b\d+|poucos|escassos|alguns|dois|tr[ê e]s|quatro|cinco|dez)\s*minut\w*"
    r"[^.]{0,26}?(?:praia|mar\b|areia)"
    r"|(?:praia|mar\b|areia)[^.]{0,26}?(?:\b\d+|poucos|escassos|alguns)\s*minut\w*"
    r"|segunda linha|a poucos passos|a dois passos"
    r"|perto d[ao] (?:praia|mar)|pr[óo]xim\w* d[ao] (?:praia|mar))", re.I)

PT_DWELLING = re.compile(
    r"(apartamento|morada|moradia|vivenda|\bcasa\b|\bt[0-5]\b|est[úu]dio"
    r"|studio\b|penthouse|duplex|apartment|house\b|villa\b)", re.I)
PT_SUBJECT_PLOT = re.compile(r"(\bterreno\b|\blote\b|\bparcela\b|\bplot\b|\bland\b)", re.I)
PT_PROJECT = re.compile(
    r"(para recuperar|para remodelar|para obras|em construção|em construcao"
    r"|para reabilita\w*|para reabilitar|para restaurar|a necessitar de obras"
    r"|em planta|na planta|ruína|\bruina\b|devoluto para restauro"
    r"|under construction|off.?plan|shell)", re.I)
PT_NOT_A_HOME = re.compile(
    r"(mobil.?home|casa m[óo]vel|pr[ée].?fabricad\w*|\bcaravana\b|\bbungaló?w?\b"
    r"|espaço comercial|espaco comercial|escrit[óo]rio|\bloja\b|armaz[ée]m"
    r"|\bgaragem\b|\bgarage\b|restaurante|\bhotel\b|hostel\b|pens[ãa]o\b"
    r"|\boffice\b|\bshop\b|warehouse\b)", re.I)

BG_TOWNS = [
    "chernomorets", "lozenets", "kiten", "ahtopol", "sinemorets", "albena",
    "kranevo", "shabla", "byala", "elenite", "ravda", "aheloy", "pomorie",
    "tsarevo", "dyuni", "krapets", "tyulenovo", "shkorpilovtsi", "kamchiya",
    "slanchev-bryag", "zlatni-pyasatsi", "bliznatsi", "topola", "rogachevo",
]

BG_BOUNDARY = re.compile(
    r"(първа линия|на плажа|на самия плаж"
    r"|на брега на морето|директен достъп до плажа|директно на плажа"
    # Bulgarian adverts written in English say it with a hyphen as often as
    # without one, and listing 424 says "first-line location" and was the only
    # published Bulgarian listing the criterion could not read back.
    r"|first.line|beach ?front|sea ?front|on the beach|front ?line)", re.I)

BG_DISQUAL = re.compile(
    r"(\b\d{2,4}\s*(?:м|метра|m|metres?)\s*(?:от|до|from|to)\s*(?:плаж|море|beach|sea)"
    r"|(?:\b\d+|няколко)\s*(?:мин|минути|min|minutes)[^.]{0,26}?(?:плаж|море|beach|sea)|(?:плаж|море|beach|sea)[^.]{0,26}?(?:\b\d+|няколко)\s*(?:мин|минути|min|minutes)"
    r"|втора линия|second line|walking distance|близо до плажа)", re.I)

BG_DWELLING = re.compile(
    r"(апартамент\w*|къща|студио|мезонет|стаен|етаж от къща|\bflat\b|apartment|house\b)", re.I)
BG_SUBJECT_PLOT = re.compile(r"(парцел|земя|дворно място|\bplot\b|\bland\b)", re.I)

BG_PROJECT = re.compile(
    r"(груб строеж|в строеж|за ремонт"
    r"|без акт 16|акт 14|shell|under construction)", re.I)

BG_NOT_A_HOME = re.compile(
    r"(магазин|офис|гараж|склад|заведение|ресторант|хотел\b)", re.I)

COUNTRIES = {
    "pl": {
        "name": "Poland", "flag": "\U0001F1F5\U0001F1F1", "portal": "olx.pl",
        "base": "https://www.olx.pl", "ad": "/d/oferta/", "lang": "pl,en;q=0.8",
        "paths": ["/nieruchomosci/mieszkania/sprzedaz/{t}/?page={p}",
                  "/nieruchomosci/domy/sprzedaz/{t}/?page={p}"],
        "towns": PL_TOWNS, "currency": "PLN",
        # lon_min, lat_min, lon_max, lat_max: the Baltic coast and no further in
        "box": (14.10, 53.85, 19.70, 54.90),
        "boundary": PL_BOUNDARY, "disqual": PL_DISQUAL,
        "project": PL_PROJECT, "not_a_home": PL_NOT_A_HOME,
        "subject_plot": PL_SUBJECT_PLOT, "dwelling": PL_DWELLING,
    },
    "ro": {
        "name": "Romania", "flag": "\U0001F1F7\U0001F1F4", "portal": "olx.ro",
        "base": "https://www.olx.ro", "ad": "/d/oferta/", "lang": "ro,en;q=0.8",
        "paths": ["/imobiliare/apartamente-garsoniere-de-vanzare/{t}/?page={p}",
                  "/imobiliare/case-de-vanzare/{t}/?page={p}"],
        "towns": RO_TOWNS, "currency": "EUR",
        "box": (27.90, 43.55, 29.80, 45.50),
        "boundary": RO_BOUNDARY, "disqual": RO_DISQUAL,
        "project": RO_PROJECT, "not_a_home": RO_NOT_A_HOME,
        "subject_plot": RO_SUBJECT_PLOT, "dwelling": RO_DWELLING,
    },
    "bg": {
        "name": "Bulgaria", "flag": "\U0001F1E7\U0001F1EC", "portal": "olx.bg",
        "base": "https://www.olx.bg", "ad": "/d/ad/", "lang": "bg,en;q=0.8",
        "paths": ["/nedvizhimi-imoti/prodazhbi/{t}/?page={p}"],
        "towns": BG_TOWNS, "currency": "EUR",
        "box": (27.30, 41.90, 28.95, 43.95),
        "boundary": BG_BOUNDARY, "disqual": BG_DISQUAL,
        "project": BG_PROJECT, "not_a_home": BG_NOT_A_HOME,
        "subject_plot": BG_SUBJECT_PLOT, "dwelling": BG_DWELLING,
    },
    "pt": {
        "name": "Portugal", "flag": "\U0001F1F5\U0001F1F9", "portal": "imovirtual.com",
        "base": "https://www.imovirtual.com", "ad": "/pt/anuncio/", "lang": "pt,en;q=0.8",
        # Imovirtual publishes the pin, so there is nothing to crawl by town and
        # nothing to geocode. The box is here for the coastline check alone, and
        # it has to reach the Azores in the west and Madeira in the south.
        "paths": [], "towns": [], "currency": "EUR",
        "box": (-31.40, 30.00, -6.10, 42.20),
        "boundary": PT_BOUNDARY, "disqual": PT_DISQUAL,
        "project": PT_PROJECT, "not_a_home": PT_NOT_A_HOME,
        "subject_plot": PT_SUBJECT_PLOT, "dwelling": PT_DWELLING,
    },
}

# Water that is not the sea. "Pierwsza linia" is a claim about a front row and
# says nothing about which water is in front: a Polish advert used it about a
# private pond and a Romanian one about Lake Siutghiol, and both passed the
# boundary test on the strength of a lake. The claim has to be about the sea.
INLAND_WATER = re.compile(
    r"(jezior\w*|\bstaw\w*|zalew\w*|rzek\w*|kana[łl]\w*"          # Polish
    r"|\blac\b|\blacul\b|lacului|\br[âa]u\b|r[âa]ului|canalul"     # Romanian
    r"|езеро|язовир|река|реката"                                   # Bulgarian
    r"|\blake\b|\bpond\b|\briver\b|\bcanal\b|lagoon)", re.I)
SEA = re.compile(
    r"(morz\w*|morsk\w*|ba[łl]tyk\w*"                                # Polish
    # "mare" alone is also a Romanian adjective and half of a place name:
    # Palazu Mare sits on a lake and read as the sea until this was fixed.
    r"|(?:la|de|lâng[ăa]|langa|spre)\s+mare\b|marea\b|m[ăa]rii|plaj\w*"
    r"|море|морет|плаж"                                             # Bulgarian
    r"|\bsea\b|beach|ocean)", re.I)

# The claim has to be about the home, not about something next to it. One
# Romanian advert read as beachfront on "Blocul are restaurant, piscina pe
# plaja si loc de joaca": the swimming pool is on the beach and the block may
# be anywhere. Checked on the words immediately before whatever matched.
AMENITY_BEFORE = re.compile(
    r"(piscin\w*|restaurant\w*|\bbar\w*|teras\w*|\bclub\w*|ponton\w*|sezlong\w*|solari\w*"
    r"|basen\w*|plac zabaw|kawiarni\w*|leżaki"
    r"|басейн\w*|ресторан\w*|бар\b|шезлон\w*"
    r"|pool|beach bar|sun ?bed|lounger)"
    # The amenity is not always the last word before the claim: "4 swimming
    # pools, a padel court, tennis, and a restaurant, with direct beach access"
    # puts one connective in between, and the claim still belongs to the
    # development's facilities list rather than to the home.
    #
    # The window stops there on purpose. A wider one reads "moradia T4 com
    # piscina na primeira linha de costa" as a sentence about a swimming pool,
    # and that is a house with a pool on the front row. Five published listings
    # were lost to a thirty-character window before it was put back.
    r"(?:\W{0,14}|\W{0,8}(?:and|with|plus|\be\b|\bcom\b|\bi\b|\by\b)\W{0,6})$", re.I)


# A street can be called Beira-Mar, Primera Línea or Slănchev Bryag, and an
# address is not a position: "Apartamento T3 na Avenida Beira-Mar" says which
# street the building is on and nothing at all about where the sea is. The
# word in front of the phrase is what tells them apart, so the street words of
# every language this index reads are listed here.
ADDRESS_BEFORE = re.compile(
    r"\b(avenida|avinguda|\bav\.|alameda|rua|\br\.|travessa|pra[cç]eta|largo"
    r"|estrada|calle|\bc/|carrer|paseo|plaza|via|viale|piazza|corso|strada|bulevardul"
    r"|\bbd\.|\bstr\.|soseaua|\u0219oseaua|aleja|ulica|\bul\.|\bosiedle"
    r"|\u0443\u043b\.|\u0431\u0443\u043b\.|\u0436\u043a\.|\u043a\u0432\."
    r"|street|avenue|boulevard|road)\W{1,3}$", re.I)


# A view of the sea is the commonest false claim in this market, and it gives
# itself away in the words just before the phrase: "vista mar sobre a Praia dos
# Pescadores" is a flat that can see a beach, not one that stands on it.
VIEW_BEFORE = re.compile(
    r"(vist[ao]s?|com vista|panor[âa]mic\w*|debru[çc]ad\w*"
    r"|view of|views over|overlooking|looking out over"
    r"|widok(?:iem)? na|vedere (?:la|spre|panoramic\w*)"
    r"|\u0438\u0437\u0433\u043b\u0435\u0434 \u043a\u044a\u043c)\W{0,22}$", re.I)


def boundary_hit(text, boundary):
    """The first phrase that places the *property* at the water.

    A description can name the water several times, and only some of those are
    about the building. This walks every match and skips the ones whose own
    first words belong to an amenity or to a street name, so one bad sentence
    no longer decides a listing either way.

    The two guards look at what comes immediately before the phrase, which is
    where both of these give themselves away: "piscina na praia" is about the
    pool, and "Avenida Beira-Mar" is about the postman."""
    for m in boundary.finditer(text):
        before = text[:m.start()]
        if AMENITY_BEFORE.search(before):
            continue
        if ADDRESS_BEFORE.search(before):
            continue
        if VIEW_BEFORE.search(before):
            continue
        return m
    return None


# A portal's "for sale" results are not only for sale. Sellers mis-post, and a
# flat on the Portuguese coast at 900 euro is a month's rent and not a price.
# This reads the title alone on purpose: a sale advert often mentions what the
# home could be rented for, and that is not the same statement.
# The forms below are the ones that announce a rental and nothing else.
# "Rentabilidade para arrendamento" is a sale advert telling you what the flat
# would earn, so the bare noun is deliberately not in this list.
# One listing is one home. "Duas moradias + restaurante" is a business, a
# prédio com 6 apartamentos is a building, and six flats sold together are a
# portfolio: all three can be on the front row and none of them is a home a
# reader can buy and move into, which is the only thing this index lists.
# A quarter of a flat is not a flat. "Unidade fracionada (Valor referente a 1/4
# da fracao)" means the price buys a share and a fortnight a year, and published
# beside whole homes it is the cheapest thing in the country and a lie.
# An advert that states its own price per square metre is checkable against the
# price the portal holds, and when the two disagree by a factor there is no
# price to publish. "OFERTA 78 mp 1200 euro/mp" is 93,600 euro; the portal's
# field on the same advert said 20,634. One of the two is wrong and the seller
# is the only one who knows which.
PER_METRE = re.compile(
    r"(?:(€|\$|zł|лв\.?)\s*)?"
    r"(\d[\d .,]{1,9}?)\s*"
    r"(€|eur\b|euro\b|\$|usd\b|zł|pln\b|lei\b|ron\b|лв\.?|bgn\b)?"
    r"\s*/\s*(?:mp\b|m2\b|m²|sqm\b|m\.?p\.?\b|кв\.?\s*м)", re.I)

# Rough enough to compare two numbers that should be the same number. This is
# not the conversion the index publishes: that one lives in
# scripts/build_additions.py, is dated, and says where it came from.
ROUGH_EUR = {"EUR": 1.0, "€": 1.0, "EURO": 1.0, "USD": 0.92, "$": 0.92,
             "PLN": 0.235, "ZŁ": 0.235, "RON": 0.2, "LEI": 0.2,
             "BGN": 0.511, "ЛВ": 0.511, "ЛВ.": 0.511, "GBP": 1.17}


def stated_per_metre(text):
    """What the advert says a square metre costs, and in which currency.

    Returns (value, currency) or None. The currency matters: an advert that
    says 1200 euro a square metre on a portal whose price field holds 110,000
    lei is not agreeing with itself, and comparing the two numbers without
    converting them says it is."""
    m = PER_METRE.search(text or "")
    if not m:
        return None
    raw = m.group(2).replace(" ", "").replace(chr(160), "")
    # 1.200 and 1,200 are both twelve hundred here; a decimal point on a price
    # per square metre is vanishingly rare and a thousands separator is not
    raw = raw.replace(".", "").replace(",", "")
    try:
        v = float(raw)
    except ValueError:
        return None
    if not (50 <= v <= 100000):
        return None
    cur = (m.group(3) or m.group(1) or "").strip().upper()
    return v, cur


def rough_eur(value, currency):
    """The value in something close to euro, or None when the currency is not
    one this comparison knows. Unknown means no comparison, not a free pass."""
    rate = ROUGH_EUR.get((currency or "").strip().upper())
    return None if rate is None else value * rate


FRACTION = re.compile(
    r"(unidade fraci?onada|fra[cç][aã]o de 1/|\b1/\d+\s*da fra[cç]"
    r"|\b\d/\d+\s*(?:da|do)\s*(?:fra[cç][aã]o|im[óo]vel)"
    r"|multipropriedade|cota.?parte"
    r"|timeshare|time.?sharing|fractional ownership|shared ownership"
    r"|\u0442\u0430\u0438\u043c\u0448\u0435\u0440)", re.I)

# A sales desk selling whatever is left in a building says so, usually near the
# end of the text: "Outros Apartamentos de diferentes Tipologias ainda
# disponiveis, entre em contacto". The price and the floor area on such an
# advert describe no particular home, so there is nothing to publish. These
# phrases are read across the whole description, unlike the portfolio words
# above, because they are unambiguous wherever they appear.
SALES_DESK = re.compile(
    r"(outr[oa]s? (?:apartamentos|im[óo]veis|fra[cç][õo]es|moradias|unidades)"
    r"[^.]{0,60}dispon[í i]ve"
    r"|(?:diferentes|v[áa]rias|outras) tipologias"
    r"|[úu]ltimas unidades|unidades (?:ainda )?dispon[í i]veis"
    r"|ostatnie (?:mieszkania|apartamenty) dost[ęe]pne"
    r"|ultimele (?:apartamente|unit[ăa][ţt]i) disponibile"
    r"|last (?:few )?units (?:still )?available)", re.I)

PORTFOLIO = re.compile(
    r"(duas moradias|dois apartamentos|tr[ê e]s moradias"
    r"|\b\d+\s*(?:moradias|apartamentos|fra[cç][õo]es|unidades|t[0-4]\s*\+\s*t[0-4])\b"
    r"|pr[ée]dio (?:com|de|inteiro)|^\s*pr[ée]dio\b|empreendimento com \d+"
    r"|\bt[0-6]\s*\+\s*t[0-6]\b"
    # One advert offering several typologies is a sales desk, not a home:
    # "Condominio Pes na Agua T0 e T1 Duplex" and "Outros Apartamentos de
    # diferentes Tipologias ainda disponiveis" are both selling whatever is
    # left, and the price and the floor area belong to none of it in particular.
    r"|\bt[0-6]\s*(?:,|\be\b|\bou\b|\band\b|/)\s*t[0-6]\b"
    r"|(?:diferentes|v[áa]rias|outras|v[áa]rios)\s+tipologias"
    r"|\+\s*restaurante|\+\s*loja\b"
    r"|dou[ăa] (?:case|apartamente)|bloc de \d+ apartamente"
    r"|\b\d+\s*(?:apartamente|case)\b"
    r"|kamienica|\b\d+\s*(?:mieszka[nc]\w*|apartament[oy]w)\b"
    r"|block of \d+|portfolio of \d+|\b\d+\s*(?:units|flats|apartments)\b)", re.I)

FOR_RENT = re.compile(
    r"(arrenda-se|arrendam-se|arrenda\b|para arrendar\b|aluga-se|aluga\b|aluguer\b"
    r"|de [iî]nchiriat|\bchirie\b"
    r"|do wynaj\w*|wynajem|\bnajem\b"
    r"|под наем|наем\b"
    r"|for rent\b|to let\b|monthly rent|per month)", re.I)

def not_a_home_subject(title, c):
    """The thing for sale, when it is not somewhere to live.

    "Garagem" in a title can be the subject or it can be a feature:
    "Apartamento T1 com garagem" is a flat and the garage is the good news.
    What settles it is which word comes first, so a dwelling word earlier in
    the title than the disqualifying one means the disqualifying one is
    describing the home rather than replacing it."""
    head = (title or "")[:SUBJECT_CHARS]
    nh = c["not_a_home"].search(head)
    if not nh:
        return None
    dw = c["dwelling"].search(head)
    if dw and dw.start() < nh.start():
        return None
    return nh


NEGATED = re.compile(
    r"((?:a )?не (?:е )?(?:на )?първа линия"      # Bulgarian
    r"|nie (?:jest|w) pierwszej linii|nie przy (?:samej )?plaż\w*"   # Polish
    r"|nu (?:este|e) (?:pe|in|în) prim\w* linie|nu pe plaj\w*"       # Romanian
    r"|not (?:on|in) the first line|not beach ?front)", re.I)

# Abbreviations whose full stop does not end a sentence, so a quote cannot
# begin in the middle of a word.
ABBR = ("кв.м", "кв.", "гр.", "с.", "к.к.", "ул.",
        "m.", "ul.", "al.", "nr.", "str.", "bl.", "ap.", "sc.", "et.", "mp.",
        "woj.", "pow.", "gm.", "os.", "jud.")

# The thing being sold is named in the first words of the title. Further in,
# the same nouns describe the neighbours.
SUBJECT_CHARS = 30


def get(url, lang="en", tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                "Accept-Language": lang,
                "Accept-Encoding": "gzip",
            })
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.GzipFile(fileobj=io.BytesIO(raw)).read()
                return raw.decode("utf8", "replace")
        except Exception:
            if i == tries - 1:
                return None
            time.sleep(2 + i * 3)
    return None


def text_of(blk):
    return re.sub(r"\s+", " ", htmlmod.unescape(re.sub(r"<[^>]+>", " ␟ ", blk)))


def clean_desc(s):
    """The seller's text, minus any markup the extraction caught with it, and
    minus the portal's own "Description" heading, which is a label."""
    s = re.sub(r'^[^<>]{0,400}?class="[^"]*">\s*', "", s)
    s = re.sub(r'^\s*(?:[\w-]+="[^"]*"\s*)+/?>\s*', "", s)
    s = re.sub(r"^\s*(?:Описание|Opis|Descriere|Description)\s*", "", s)
    return s.strip()


def sentence_bounds(text, lo, hi):
    """The sentence around text[lo:hi]. Steps over abbreviation stops, and does
    not leave a stop sitting behind an exclamation or question mark."""
    start = lo
    while True:
        i = text.rfind(".", 0, start)
        if i < 0:
            start = 0
            break
        head = text[max(0, i - 6):i + 1].lower()
        if any(head.endswith(a) for a in ABBR):
            start = i
            continue
        start = i + 1
        break
    end = hi
    while True:
        j = text.find(".", end)
        if j < 0:
            end = len(text)
            break
        head = text[max(0, j - 6):j + 1].lower()
        if any(head.endswith(a) for a in ABBR):
            end = j + 1
            continue
        end = j + 1
        break
    out = text[start:end].strip()
    while out[-2:] in ("!.", "?.", "..", ":."):
        out = out[:-1]
    return out


# Money as OLX writes it on a card: "795 000 zl", "74 900 EUR", "250 000 lv".
PRICE = re.compile(r"^([\d\s.,]{3,})\s*(zł|PLN|€|EUR|lei|RON|лв\.|BGN)$")
CUR = {"zł": "PLN", "PLN": "PLN", "€": "EUR", "EUR": "EUR",
       "lei": "RON", "RON": "RON", "лв.": "BGN", "BGN": "BGN"}
# "67,58 m2 - 11763.84 zl/m2" and the Bulgarian "69 kv.m - 3623.19"
AREA = re.compile(r"^([\d.,]+)\s*(?:m²|m2|кв\.м)\b(?:\s*-\s*([\d\s.,]+))?")


def num(s):
    s = s.replace(chr(160), " ").replace(" ", "")  # chr(160) is the no-break space
    if "," in s and "." in s:
        s = s.replace(",", "") if s.rfind(".") > s.rfind(",") else s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def cards(page_html, c):
    page_html = re.sub(r"<style[^>]*>.*?</style>", "", page_html, flags=re.S)
    out = []
    for m in re.finditer(r'data-cy="l-card"[^>]*id="(\d+)"', page_html):
        nxt = page_html.find('data-cy="l-card"', m.end())
        blk = page_html[m.start():(nxt if nxt > 0 else m.start() + 4000)]
        # The href carries a tracking query on promoted cards, so the match
        # stops at the first quote or question mark rather than demanding one.
        href = re.search(r'href="(' + re.escape(c["ad"]) + r'[^"?]+)', blk)
        if not href:
            continue
        parts = [p.strip() for p in text_of(blk).split("␟") if p.strip()]
        # parts[0] is the tag's own attributes; the title is the first line of text
        parts = [p for p in parts if not p.startswith("data-cy=")]
        title = parts[0] if parts else ""
        price = area = ppm = None
        cur = c["currency"]
        for p in parts:
            pm = PRICE.match(p)
            if pm and price is None:
                v = num(pm.group(1))
                if v:
                    price, cur = int(v), CUR.get(pm.group(2), cur)
            am = AREA.match(p)
            if am and area is None:
                area = num(am.group(1))
                if am.group(2):
                    ppm = num(am.group(2))
        loc = next((p for p in parts if " - " in p and re.search(r"20\d\d", p)), "")
        img = re.search(r'src="(https://[^"]+olxcdn[^"]+)"', blk)
        out.append({
            "portal": c["portal"], "country": c["name"], "flag": c["flag"],
            "id": m.group(1), "title": title,
            "url": c["base"] + href.group(1),
            "price": price, "currency": cur, "area": area, "ppm": ppm,
            "loc": loc, "img": img.group(1) if img else None,
        })
    return out


def collect(c, pages):
    seen, out = set(), []
    for tpl in c["paths"]:
        for town in c["towns"]:
            for p in range(1, pages + 1):
                h = get(c["base"] + tpl.format(t=town, p=p), c["lang"])
                time.sleep(1.1 + random.random())
                if not h:
                    break
                got = cards(h, c)
                if not got:
                    break
                fresh = 0
                for x in got:
                    if x["id"] in seen:
                        continue
                    seen.add(x["id"])
                    x["town_slug"] = town
                    out.append(x)
                    fresh += 1
                sys.stderr.write(f"{town} p{p}: {fresh} new ({len(out)} so far)\n")
                if fresh == 0:
                    break
    return out


def verify(cand, c):
    verify.last_desc = ""
    h = get(cand["url"], c["lang"])
    if not h:
        return None, "page would not load"
    h = re.sub(r"<style[^>]*>.*?</style>", "", h, flags=re.S)
    m = re.search(r'data-(?:cy|testid)="ad_description"(.*?)</div>\s*</div>', h, re.S)
    desc = text_of(m.group(1)).replace("␟", " ") if m else ""
    if len(desc) < 60:
        m2 = re.search(r'<meta name="description" content="([^"]{60,})"', h)
        desc = htmlmod.unescape(m2.group(1)) if m2 else ""
    desc = clean_desc(re.sub(r"\s+", " ", desc).strip())
    if len(desc) < 60:
        return None, "no usable description"

    verify.last_desc = desc
    whole = f"{cand['title']}. {desc}"
    nh = not_a_home_subject(cand["title"] or "", c)
    if nh:
        return None, f"not somewhere to live: {nh.group(0)[:40]}"
    title = cand["title"] or ""
    if not c["dwelling"].search(title):
        sp = c["subject_plot"].search(title)
        if sp:
            return None, f"the thing for sale is land, not a home: {sp.group(0)[:40]}"
    pr = c["project"].search(whole)
    if pr:
        return None, f"a shell or a renovation: {pr.group(0)[:40]}"
    d = c["disqual"].search(whole)
    if d:
        return None, f"disqualifying wording: {d.group(0)[:60]}"
    n = NEGATED.search(whole)
    if n:
        return None, f"the claim is denied, not made: {n.group(0)[:60]}"
    b = boundary_hit(whole, c["boundary"])
    if not b:
        if c["boundary"].search(whole):
            return None, "the only thing at the water is an amenity, not the home"
        return None, "nothing in the description places it at the water"
    # Which water. Read the sentence the claim sits in, not the whole advert:
    # a flat on the sea front may well mention a lake ten kilometres inland.
    around = whole[max(0, b.start() - 90):b.end() + 90]
    if INLAND_WATER.search(around) and not SEA.search(around):
        return None, f"the front row is on fresh water: {INLAND_WATER.search(around).group(0)[:30]}"

    out = dict(cand)
    out["evid"] = sentence_bounds(whole, b.start(), b.end())[:400]
    out["desc_len"] = len(desc)
    out["desc"] = desc[:4000]
    return out, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["collect", "verify"])
    ap.add_argument("--country", required=True, choices=sorted(COUNTRIES))
    ap.add_argument("--pages", type=int, default=4)
    ap.add_argument("--all", action="store_true",
                    help="write every candidate, passed or not, with the description "
                         "that was read and the reason, so a vocabulary can be changed "
                         "and re-run without fetching every page again")
    a = ap.parse_args()
    c = COUNTRIES[a.country]

    if a.cmd == "collect":
        rows = collect(c, a.pages)
        for r in rows:
            print(json.dumps(r, ensure_ascii=False))
        sys.stderr.write(f"collected {len(rows)} cards in {c['name']}\n")
        return

    ok, held, reasons = 0, 0, {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        res, why = verify(row, c)
        time.sleep(0.8 + random.random())
        if not res:
            held += 1
            reasons[why.split(":")[0]] = reasons.get(why.split(":")[0], 0) + 1
            if a.all:
                print(json.dumps({**row, "_pass": False, "_why": why,
                                  "desc": (verify.last_desc or "")[:4000]}, ensure_ascii=False),
                      flush=True)
            continue
        ok += 1
        print(json.dumps({**res, "_pass": True} if a.all else res, ensure_ascii=False), flush=True)
    sys.stderr.write(f"{c['name']}: {ok} verified, {held} held back\n")
    for k, v in sorted(reasons.items(), key=lambda x: -x[1]):
        sys.stderr.write(f"  {v:5d}  {k}\n")


if __name__ == "__main__":
    main()
