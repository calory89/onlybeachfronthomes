#!/usr/bin/env python3
"""A stricter re-reading of the evidence, run offline on the text already stored.

The first pass asked whether the seller's description contained any of the
vocabulary the site publishes at /glossary/. Reading a few hundred of the
results showed that question is too generous. In Romanian, "la malul mării"
is what an estate agent writes about anything within sight of the coast, the
way an English agent writes "by the sea". It is a mood, not a position.

So the vocabulary splits in two:

  STRONG  a claim about where the building stands: the front row, on the beach,
          direct access to the beach, on the shore itself. If the seller is
          wrong about this, the seller is wrong about a fact.
  WEAK    a claim about atmosphere: by the sea, sea views, a seaside lifestyle.
          True of half the town. Not enough to be listed here.

Only STRONG passes. Everything else is published at /rejected/ with the reason,
because a rejection with a reason attached is worth more to a reader than a
listing with none.
"""
import json, re, sys

STRONG = re.compile(
    # Romanian
    r"(prima linie|direct pe plaj[ăa]|chiar pe plaj[ăa]|pe plaj[ăa] din"
    r"|acces direct la plaj[ăa]|situat direct pe plaj|amplasat direct pe plaj"
    # Bulgarian
    r"|първа линия"
    r"|на брега на морето"
    r"|на плажа|директен достъп до плажа"
    # Portuguese
    r"|primeira linha|1ª linha|frente ?(?:ao |de )?mar(?!ítim)\b|frente [àa] praia|frente de praia"
    r"|p[ée] na areia|p[ée] na praia|em frente [àa] praia|em frente ao mar"
    r"|acesso direct?o [àa] praia|acesso direct?o ao mar"
    # English, Spanish, Italian
    r"|beach ?front|sea ?front|ocean ?front|on the beach|direct access to the (?:beach|sea)"
    r"|pie de playa|primera l[íi]nea|acceso directo a la playa|acceso directo al mar"
    r"|fronte mare|sulla spiaggia|in prima fila|prima linea|direttamente sul mare"
    r"|direttamente sulla spiaggia|accesso diretto al mare|accesso diretto alla spiaggia"
    # Greek
    r"|πρώτη σειρά|πρώτο στη θάλασσα|πάνω στην παραλία|πάνω στη θάλασσα"
    r"|δίπλα στο κύμα|απευθείας πρόσβαση στην παραλία)", re.I)

# A stated distance, a stated walk, or a promenade in between. Anything here
# beats anything in STRONG: a seller who gives a number has settled the matter.
DISTANCE = re.compile(
    r"(\b\d{1,4}\s*(?:m|м|metri|metros|metres?|meters?)\.?\s*(?:de|da|do|from|от|до|până la|at[ée]|la)\s*(?:la\s+)?"
    r"(?:mare|mării|marii|plaj|praia|beach|sea|mar|мор|плаж)"
    r"|\b(?:la\s+)?(?:doar\s+)?\d{1,3}\s*(?:min|minute|minutos|minutes|мин)\.?\s*"
    r"(?:de\s+mers|pe\s+jos|a\s+p[ée]|walk|from|de|до|от|pé)"
    r"|до морето около \d+"
    r"|la \d+\s*(?:m|metri|minute) de (?:plaj|mare)"
    r"|a \d+\s*(?:m|metros|minutos) d[ae] (?:praia|areal)"
    r"|\d+\s*metros do areal|a poucos passos|a dois passos|a uns passos"
    # Spanish, added 23 Nov after a Vera Playa advert said "a solo unos pasos"
    r"|a (?:solo |sólo |escasos |pocos )?(?:unos )?pasos? de (?:la playa|el mar|del mar)|a (?:solo |sólo )?unos pasos|a escasos pasos|a pocos pasos|a dos pasos"
    r"|c[âa]țiva pași|(?:just |only |a few )steps (?:from|away)"
    r"|second line|linia a doua|segunda linha|втора линия"
    r"|walking distance|aproape de plaj|perto da praia|junto [àa] praia"
    # A road to cross, added 23 Nov after a Mojácar advert said "basta con
    # cruzar la calle para llegar a la playa". A street between the building
    # and the sand is the same fact as a distance, whatever the title says.
    # Negated forms ("sin cruzar carreteras", "no road to cross", "without
    # crossing the road") are what the best adverts say, so the verb has to
    # come first and nothing negating may sit right before it.
    r"|(?<!sin )(?<!without )(?<!sem )(?<!senza )(?:basta con |solo hay que |just )?(?:cruzar|cross|atravessar|attraversare)(?:e|ing)? (?:la |the |a |una )?(?:calle|carretera|road|street|rua|estrada|strada)\b"
    r"|across the (?:road|street) from the (?:beach|sea|sand)|al otro lado de la (?:calle|carretera)"
    r"|dall'altra parte della strada|peste drum de plaj"
    # "en apenas unos pasos", the one walk phrasing the Vera rule missed
    r"|apenas unos pasos"
    # "proximity" counts only when it is proximity to the water: a flat near
    # restaurants is still allowed to be on the beach.
    r"|proximi(?:tate|dade)[^.]{0,40}?(?:plaj|praia|mare|mării|marii|mar\b|sea|beach)"
    r"|próximo d[ae] praia|aproape de mare"
    # The promenade this file's own comment promises to catch. Only the
    # Spanish form is encoded, and only where the advert puts the building
    # on or facing the paseo: a Spanish flat "en primera línea de playa,
    # sobre el paseo marítimo" has a public promenade between it and the
    # sand, which is not direct access. The Italian lungomare is left out
    # on purpose, because in many southern towns it is the shore road
    # itself and the front row sits on it.
    r"|sobre el paseo marítimo|frente al paseo marítimo|junto al paseo marítimo"
    r"|sobre el paseo maritimo|frente al paseo maritimo|junto al paseo maritimo"
    # Greek. Spitogatos prints the distance in a field of its own,
    # "Απόσταση απο τη θάλασσα: 2500μ.", and a field beats an adjective
    # for the same reason a sentence does.
    r"|απόσταση[^.]{0,30}?θάλασσα[^.]{0,12}?\d+"
    r"|\d{1,4}\s*(?:μ|μέτρα|μ\.)\s*(?:απ[όο]|από τη[νς]?)\s*(?:θάλασσα|παραλία)"
    r"|λίγα μέτρα απ[όο]|μ[όο]λις \d+\s*(?:μ|μέτρα)|λεπτ[άα] (?:με τα π[όο]δια|περπατ))", re.I)

# A river is not a sea. An index of beachfront homes that lists a flat on the
# first line of the Douro is lying by omission.
RIVER = re.compile(r"(linha de rio|primeira linha de rio|frente ?rio|frente ao rio"
                   r"|rio douro|rio tejo|rio sado|margem do rio)", re.I)

# Work still to do. The portal's own construction_status field catches most of
# these; sellers who leave that field alone still say it in the description.
PROJECT = re.compile(
    r"(para reabilita|em fase de constru|em construção|para recupera|para restaurar"
    r"|para obras|necessita de obras|a necessitar de obras|em ruínas|ruína"
    r"|la roșu|semifinisat|de renovat|necesită renovare|груб строеж"
    r"|в строеж|новостроящ|в процес на строеж|предстоящо строителство|needs renovation|to renovate|renovation project|shell)", re.I)

# A view over the beach is a view. The claim has to be about the building.
VIEW_ONLY = re.compile(
    r"(vist[ao]s?[^.]{0,60}$|vedere[^.]{0,60}$|гледка[^.]{0,60}$)", re.I)

# What the claim is attached to decides whether it is a claim at all. A
# terrace, a balcony, a window or a view can be "fronte mare" in a building
# that stands two streets back, and reading a few hundred Italian adverts is
# enough to see that this is the commonest way the phrase is used. So when the
# words immediately before the claim name a feature rather than the home, the
# claim is about that feature and not about where the building stands.
FEATURE = re.compile(
    r"(?:terrazz|terraz|balcon|balcón|balcone|veranda|finestr|ventana|vetrat"
    r"|giardin|jardín|piscina|vista|vistas|affacc|esposizione|loggia|solarium"
    r"|μπαλκ|βερ[άα]ντ|θ[έε]α)[^.,;]{0,40}$", re.I)

# Galleries and photo lists that leak into a scraped description and make a
# quote unreadable.
JUNK = re.compile(r"((?:img_\d+\s*){3,}|Fotos\b|Seguir imóvel|&nbsp;|Ref:\s*\S+)")

# Rubbish the first pass let into the quote because the page markup leaked.
LEAK = re.compile(r'^\s*(?:data-[\w-]+="[^"]*"\s*)*(?:class="[^"]*"\s*)*>?\s*'
                  r'(?:Описание|Descriere|Descrição|Description)?\s*')


# A Bulgarian ad ends half its clauses with "гр." for град, and a Romanian one with
# "nr." or "ap.". Cutting the quote at that full stop leaves the reader with
# "on the front row in the town of." Abbreviations do not end sentences.
ABBR = re.compile(
    r"(?:\b(?:гр|с|к\.к|ул|бл|ет|кв|м|к\.с|к-с|обст|дк|nr|str|ap|et|bl|sc"
    r"|aprox|resp|etc|mp|mq|no|ref|ex)\.|\b[A-ZА-Я]\.|\b\d+\.)\s*$", re.I)


def sentence_for(text, m):
    start = max(0, text.rfind(".", 0, m.start()) + 1)
    end = m.end()
    for _ in range(6):
        nxt = text.find(".", end)
        if nxt < 0:
            end = len(text)
            break
        end = nxt + 1
        if not ABBR.search(text[start:end]):
            break
    s = text[start:end]
    return re.sub(r"\s+", " ", LEAK.sub("", s)).strip()


def screen(row):
    desc = JUNK.sub(" ", row.get("desc") or "")
    whole = re.sub(r"\s+", " ", f"{row.get('title','')}. {desc}")
    pr = PROJECT.search(whole)
    if pr:
        return None, f"the seller says there is work to do: “{pr.group(0).strip()}”"
    d = DISTANCE.search(whole)
    if d:
        return None, f"the seller states a distance or a walk: “{d.group(0).strip()}”"
    m = None
    for cand in STRONG.finditer(whole):
        # "first line" of what? The word that answers it can sit on either side.
        seg = whole[max(0, cand.start() - 80):cand.end() + 40]
        if RIVER.search(seg):
            continue
        if re.search(r"vist[ao]s?[^.]{0,50}$|vedere[^.]{0,50}$", seg, re.I):
            continue
        if FEATURE.search(whole[max(0, cand.start() - 60):cand.start()]):
            continue
        m = cand
        break
    if not m and RIVER.search(whole) and STRONG.search(whole):
        return None, "the first line it is on is a river, not the sea"
    if not m:
        if STRONG.search(whole):
            return None, ("the claim is about a terrace, a balcony or a view facing the sea, "
                          "not about where the building stands")
        return None, ("the description places it near the sea but makes no claim about "
                      "where the building stands")
    row = dict(row)
    row["evid"] = sentence_for(whole, m)[:400]
    row["claim"] = m.group(0).lower()
    if len(row["evid"]) < 25:
        # a one-line ad whose only sentence is the claim itself still counts,
        # but the quote has to carry enough of it to be worth reading
        row["evid"] = re.sub(r"\s+", " ", LEAK.sub("", whole))[:200].strip()
    return row, None


def main():
    ok = no = 0
    why = {}
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        r, reason = screen(json.loads(line))
        if r:
            ok += 1
            print(json.dumps(r, ensure_ascii=False))
        else:
            no += 1
            why[reason] = why.get(reason, 0) + 1
    sys.stderr.write(f"kept {ok}, dropped {no}\n")
    for k, v in sorted(why.items(), key=lambda x: -x[1])[:12]:
        sys.stderr.write(f"  {v:4d}  {k}\n")


if __name__ == "__main__":
    main()
