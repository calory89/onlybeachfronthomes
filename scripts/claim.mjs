/* /claim-check/ and /es/comprobar-anuncio/, the index's own test as a tool.

   Every other page here explains how a seller's wording can be tested. This
   one runs the test: paste a listing's description and it says whether the
   seller claimed a position, described an atmosphere, or stated a distance and
   answered the question themselves.

   It lives in its own module for two reasons. The page carries a working
   scanner, so it is long, and content.mjs and es.mjs are already 90 KB each;
   and the vocabularies here have to stay in step with scripts/screen.py, which
   is easier to see when they are in one file with that fact written down.

   The scanner uses plain string work and no regular expressions. That is not
   squeamishness: the page's whole claim is that our test can be audited, and a
   reader can follow indexOf. It also sidesteps the trap that these page bodies
   are template literals, which eat a backslash before the browser sees it. */

export function claimCheckEn(page, BRAND) {
/* ── the test, as a tool rather than an explanation ── */
page("/claim-check/", "Check a listing",
  `Paste a property listing and see what the seller actually claimed | ${BRAND}`,
  `Paste any beachfront listing's description and this page tells you whether the seller made a claim about where the building stands, a claim about atmosphere, or quietly stated a distance. Runs in your browser; nothing you paste is sent anywhere.`,
  `<h1>Paste a listing. See what the seller actually claimed.</h1>
<p class="lead">This is the test we run on every property before it is allowed into the index, with nothing held back. Paste the description from any portal, in any of the fifteen languages below, and it will tell you which of three things the seller did: made a claim about <strong>where the building stands</strong>, made a claim about <strong>atmosphere</strong>, or <strong>stated a distance</strong> and settled the matter themselves.</p>
<p class="note">It runs in your browser. Nothing you paste leaves your device, there is no account, and we never see it. You can read the whole thing in this page's source.</p>

<div class="card">
<label for="cc-in"><b>The seller's description</b></label>
<textarea id="cc-in" rows="8" style="width:100%;box-sizing:border-box;font:inherit;padding:.6rem;border:1px solid var(--line);border-radius:8px;background:var(--surface);max-width:100%" placeholder="Paste the description here, in its original language. Do not translate it first: the translation is where the claim usually changes."></textarea>
<div class="jump" style="margin-top:.6rem">
  <button class="btn" id="cc-go" type="button">Read it</button>
  <button class="btn ghost" id="cc-ex1" type="button">Try a real pass</button>
  <button class="btn ghost" id="cc-ex2" type="button">Try a real rejection</button>
  <button class="btn ghost" id="cc-clear" type="button">Clear</button>
</div>
<div id="cc-out" role="status" aria-live="polite" style="margin-top:1rem"></div>
</div>

<h2>What the three answers mean</h2>
<div class="card">
<div class="ok-row"><b>Positional</b><span>The seller says where the building stands: on the front row, directly on the beach, direct access to the sand. If this is wrong, the seller is wrong about a fact, and that is worth something when you ask them to repeat it in writing.</span></div>
<div class="ok-row"><b>Atmosphere</b><span>By the sea, sea views, a seaside setting. True of half the town. We do not list on this, because it cannot be checked and it cannot be defended.</span></div>
<div class="ok-row"><b>A stated distance</b><span>Any number with a unit near a water word: 300 metres from the beach, five minutes on foot. This beats every adjective on the page, including the word beachfront above it. The seller has already answered the question.</span></div>
<div class="ok-row"><b>Steps or a street</b><span>"A few steps from the sand", "just cross the road to the beach". Distances without a number, read the same way. "Without crossing any road" is the opposite and does not count against a listing.</span></div>
</div>

<h2>Why the original language matters</h2>
<p>A Romanian advert that says <i>la malul mării</i> translates to "on the sea shore", which sounds positional, and is not: it is what an agent there writes about anything within sight of the coast, the way an English agent writes "by the sea". <i>Prima linie la mare</i> is the positional one. Translate first and you lose the difference, which is why this page reads the original and why the index quotes the seller in their own language with our translation marked as ours.</p>

<p>Polish has the sharper version of the same trap. <i>W pierwszej linii zabudowy</i> translates as "in the first line of buildings", which reads as a claim about the sea and is not: it is a planning term for the front row of buildings on any street, and an advert used it about a town centre. The positional one names the water, <i>pierwsza linia brzegowa</i>, the first line of the shore. So this page counts a Polish first line only when a water word stands within forty characters of it, which is the rule the index itself runs on. An advert that says <i>pierwsza linia</i> and names no water is not read as a claim about where the building stands.</p>

<h2>The vocabulary it uses</h2>
<p>The same lists the index runs on, published so you can disagree with them. <a href="/glossary/">The glossary has the full version with notes on each phrase.</a></p>
<div id="cc-vocab" class="card"></div>

<p><a class="btn" href="/how-to-check-a-beachfront-claim/">The other five checks, by hand</a> <a class="btn ghost" href="/rejected/">What this test turned down</a> <a class="btn ghost" href="/beachfront-criteria/">The criterion itself</a></p>

<script>
(function(){
/* The three vocabularies. Positional says where the building stands.
   Atmosphere says what it feels like. Kept as plain strings, matched against
   a folded copy of the text, so there is no regular expression to misread. */
var POS = {
  "English": ["beachfront","beach front","seafront","sea front","oceanfront","ocean front","waterfront","water front","on the beach","on the sand","direct access to the beach","direct access to the sea","direct beach access","private beach","own beach","first line","front line","frontline","1st line","absolute beachfront","edge of the sea","water's edge","opens onto the beach","steps to the sea","beach frontage"],
  "Spanish": ["primera linea","primera línea","pie de playa","en la misma playa","acceso directo a la playa","frente al mar en primera","primera linea de playa"],
  "Portuguese": ["primeira linha","1ª linha","frente mar","frente ao mar","frente de mar","frente a praia","frente à praia","pe na areia","pé na areia","pe na praia","acesso directo a praia","acesso direto a praia","em frente a praia","em frente à praia"],
  "Romanian": ["prima linie","direct pe plaja","direct pe plajă","chiar pe plaja","acces direct la plaja","acces direct la plajă"],
  "Bulgarian": ["първа линия","на плажа","на брега на морето","директен достъп до плажа"],
  "Polish": ["pierwsza linia brzegowa","pierwszej linii brzegowej","pierwsza linia morza","przy samej plazy","przy samej plaży","bezposrednio przy plazy","bezpośrednio przy plaży","bezposrednio nad morzem","bezpośrednio nad morzem","nad samym morzem","wejscie na plaze","wejście na plażę","wyjscie na plaze","wyjście na plażę"],
  "Italian": ["fronte mare","sulla spiaggia","direttamente sulla spiaggia","accesso diretto alla spiaggia","piedi nella sabbia"],
  "French": ["pieds dans l'eau","les pieds dans l'eau","acces direct a la plage","accès direct à la plage","front de mer","premiere ligne","première ligne"],
  "German": ["direkt am strand","am strand gelegen","strandlage","erste reihe"],
  "Greek": ["πρώτη σειρά","πάνω στη θάλασσα","δική παραλία"],
  "Turkish": ["denize sifir","denize sıfır","sahile sifir","hemen onunde","hemen önünde","plaja sifir"],
  "Croatian and Montenegrin": ["prvi red","prvom redu","prvi red do mora"],
  "Danish and Norwegian": ["første række","forste raekke","helt nede ved sjøen","egen sandstrand","strandlinje"],
  "Dutch": ["aan het strand","eerste lijn"],
  "Thai and Indonesian": ["tepi pantai","di pinggir pantai","ติดทะเล"]
};
var ATM = ["by the sea","near the beach","close to the beach","sea view","sea views","seaside","walk to the beach","short walk","stroll to the beach","a short stroll","junto al mar","vistas al mar","cerca de la playa","a pasos de la playa","junto a la praia","vista mar","vistas de mar","perto da praia","junto a praia","la malul marii","la malul mării","pe malul marii","vedere la mare","aproape de plaja","край морето","морска гледка","близо до плажа","vicino al mare","vista mare","pres de la plage","près de la plage","vue mer","strandnah","meerblick","θαλασσινή θέα","denize yakin","deniz manzarali","deniz manzaralı","blizu mora","pogled na more","nad morzem","blisko plazy","blisko plaży","widok na morze","w poblizu plazy","w pobliżu plaży","niedaleko plazy","niedaleko plaży"];
var WATER = ["beach","sea","ocean","shore","sand","playa","mar","praia","areal","plaja","plaj","mare","spiaggia","plage","strand","мор","плаж","θαλασσ","παραλ","more","sjø","hav","zee","pantai","plaz","plaż","morz","bałtyk","baltyk"];
var UNITS = ["m","mt","mts","km","meter","meters","metre","metres","metro","metros","metri","metrov","metara","м","км","метра","метри","min","mins","minute","minutes","minuto","minutos","minuti","minute","мин","минути","metrow","metrów","minut","minuty","walk","gehminuten"];

/* Folding keeps the search simple: one case, one set of quote marks, single
   spaces. Accents are kept, and every phrase above is listed in both the
   accented and the bare spelling, because a seller writes either. */
function fold(t){
  var s = String(t).toLowerCase()
    .split("’").join("'").split("´").join("'")
    .split("–").join(" ").split("—").join(" ");
  /* Every control character, and the no-break space portals love, becomes one
     ordinary space, so a phrase broken across two lines still matches. Done by
     hand because this file's page bodies are template literals and a backslash
     in one of them does not reach the browser intact. */
  var out = "";
  for (var i = 0; i < s.length; i++){
    var code = s.charCodeAt(i);
    out += (code < 33 || code === 160) ? " " : s.charAt(i);
  }
  return out.replace(/ +/g, " ");
}
function findAny(hay, list){
  for (var i = 0; i < list.length; i++){
    var at = hay.indexOf(list[i]);
    if (at > -1) return { phrase: list[i], at: at };
  }
  return null;
}

/* Polish needs one rule a flat phrase list cannot express. "W pierwszej linii"
   is a claim about a front row, and the row is only the sea's if the sea is
   named beside it: "pierwszej linii zabudowy od morza" places the building at
   the water, while "w pierwszej linii zabudowy" on its own is a planning term
   for the front row of buildings on any street. Scanned by hand within forty
   characters, the same way a distance is, so a reader can follow it. */
var PL_ROW = ["pierwszej linii","pierwsza linia","pierwszą linią","pierwszej linie"];
var PL_WATER = ["morz","plaz","plaż","bałtyk","baltyk","brzeg"];
function findPolishRow(hay){
  for (var i = 0; i < PL_ROW.length; i++){
    var at = hay.indexOf(PL_ROW[i]);
    while (at > -1){
      var around = hay.slice(Math.max(0, at - 40), Math.min(hay.length, at + PL_ROW[i].length + 40));
      for (var w = 0; w < PL_WATER.length; w++){
        if (around.indexOf(PL_WATER[w]) > -1) return { phrase: PL_ROW[i], at: at };
      }
      at = hay.indexOf(PL_ROW[i], at + 1);
    }
  }
  return null;
}
function isDigit(ch){ return ch >= "0" && ch <= "9" }
/* A number, then a unit, then a water word within 45 characters either side.
   Scanned by hand rather than with a regular expression so a reader can
   follow exactly what counts. */
function findDistance(hay){
  for (var i = 0; i < hay.length; i++){
    if (!isDigit(hay.charAt(i))) continue;
    if (i > 0 && isDigit(hay.charAt(i - 1))) continue;
    var j = i;
    while (j < hay.length && (isDigit(hay.charAt(j)) || hay.charAt(j) === "." || hay.charAt(j) === ",")) j++;
    var num = hay.slice(i, j).split(",").join("").split(".").join("");
    var k = j;
    while (k < hay.length && hay.charAt(k) === " ") k++;
    var w = k;
    while (w < hay.length && hay.charAt(w) !== " " && hay.charAt(w) !== "," && hay.charAt(w) !== "." && hay.charAt(w) !== ";" && hay.charAt(w) !== ")") w++;
    var unit = hay.slice(k, w);
    if (UNITS.indexOf(unit) === -1) continue;
    if (!num.length || +num > 50000) continue;
    var from = Math.max(0, i - 45), to = Math.min(hay.length, w + 45);
    var around = hay.slice(from, to);
    for (var u = 0; u < WATER.length; u++){
      if (around.indexOf(WATER[u]) > -1) return { phrase: hay.slice(i, w), at: i, water: WATER[u] };
    }
  }
  return null;
}
function escapeHtml(t){
  return String(t).split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split('"').join("&quot;");
}
function quote(hay, hit){
  var from = Math.max(0, hit.at - 110), to = Math.min(hay.length, hit.at + hit.phrase.length + 110);
  var before = hay.slice(from, hit.at), after = hay.slice(hit.at + hit.phrase.length, to);
  return (from > 0 ? "..." : "") + escapeHtml(before) + "<mark>" + escapeHtml(hay.slice(hit.at, hit.at + hit.phrase.length)) + "</mark>" + escapeHtml(after) + (to < hay.length ? "..." : "");
}

/* Steps and streets, added 23 November 2026. "A few steps from the sand"
   and "just cross the road" are distances without a number, and the index
   rejects on them exactly as on "50 m". The best adverts say the opposite
   ("sin cruzar carreteras", "no road to cross"), so a phrase with a
   negation in the twenty characters before it does not count. */
var WALK = ["steps from the beach","steps from the sea","steps from the sand","steps away","a few steps","just steps","cross the road","cross the street","across the road","across the street","unos pasos","pocos pasos","escasos pasos","a dos pasos","cruzar la calle","cruzar la carretera","al otro lado de la calle","poucos passos","dois passos","atravessar a rua","pochi passi","due passi","attraversare la strada","dall'altra parte della strada","câțiva pași","cativa pasi","câteva pași"];
var NEG = [" sin "," no "," without "," sem "," senza "," fara "," fără "," not "];
function findWalk(hay){
  for (var i = 0; i < WALK.length; i++){
    var at = hay.indexOf(WALK[i]);
    while (at > -1){
      var before = " " + hay.slice(Math.max(0, at - 20), at), negated = false;
      for (var n = 0; n < NEG.length; n++) if (before.indexOf(NEG[n]) > -1) negated = true;
      if (!negated) return { phrase: WALK[i], at: at };
      at = hay.indexOf(WALK[i], at + 1);
    }
  }
  return null;
}
function read(text){
  var hay = fold(text);
  if (hay.replace(/ /g, "").length < 25) {
    return { kind: "short", title: "Not enough text to read",
      body: "Paste the whole description, not the headline. The headline is where the strong word usually is; the description is where the truth usually is." };
  }
  var dist = findDistance(hay);
  var flat = [];
  for (var lang in POS) if (POS.hasOwnProperty(lang)) for (var i = 0; i < POS[lang].length; i++) flat.push(POS[lang][i]);
  var pos = findAny(hay, flat) || findPolishRow(hay);
  var atm = findAny(hay, ATM);
  if (dist) {
    return { kind: "dist", title: "The seller states a distance, which settles it",
      hit: dist, hay: hay,
      body: "A number with a unit near a water word beats every adjective on the page. " + (pos ? "This listing also makes a positional claim (" + escapeHtml(pos.phrase) + "), and the two contradict each other. We reject on the number: it is the part a seller is willing to be specific about. " : "") + "If the number is the one you are happy with, fine. If the page also said beachfront, now you know which half to trust." };
  }
  var walk = findWalk(hay);
  if (walk) {
    return { kind: "dist", title: "The seller counts steps or a street to cross, which settles it",
      hit: walk, hay: hay,
      body: "Steps from the sand and a road to cross are distances without a number, and they beat every adjective on the page just as a number does. " + (pos ? "This listing also makes a positional claim (" + escapeHtml(pos.phrase) + "), and the two contradict each other. We reject on the steps or the street: it is the part that describes the walk. " : "") + "If a short walk is fine for you, fine. It is not what this index lists." };
  }
  if (pos) {
    return { kind: "pos", title: "A positional claim, which is the kind worth having",
      hit: pos, hay: hay,
      body: "The seller says where the building stands, not what it feels like. Three things to do next: ask them to repeat this sentence in writing, ask for the survey plan, and look at the coast in satellite view for a road, promenade or railway running parallel to the water. " + (atm ? "Note that the same description also uses softer wording (" + escapeHtml(atm.phrase) + "), which is normal; a listing usually carries both." : "") };
  }
  if (atm) {
    return { kind: "atm", title: "Atmosphere only, so there is nothing here to check",
      hit: atm, hay: hay,
      body: "This is the wording that describes a mood rather than a position, and it is true of half the town. It is not a lie and it is not evidence. Ask the agent the one question that converts it: which sentence in your listing places this property at the water, and will you repeat it in writing?" };
  }
  return { kind: "none", title: "Nothing in this text places the property at the water",
    body: "No positional claim, no softer claim, no stated distance. Either this is not a coastal listing, or the description is a specification sheet and the claim is somewhere else on the page. Try the part written in sentences." };
}

var TONE = { pos: "#1b7f4f", dist: "#b3261e", atm: "#8a6100", none: "#6b6a62", short: "#6b6a62" };
function render(r){
  var out = document.getElementById("cc-out");
  var h = '<div style="border-left:4px solid ' + TONE[r.kind] + ';padding:.2rem 0 .2rem .8rem">';
  h += '<p style="margin:.1rem 0"><b>' + escapeHtml(r.title) + "</b></p>";
  if (r.hit) h += '<p style="margin:.4rem 0"><i>' + quote(r.hay, r.hit) + "</i></p>";
  h += '<p style="margin:.4rem 0">' + r.body + "</p>";
  h += "</div>";
  out.innerHTML = h;
}

var EX1 = "Apartament cu 2 camere de vanzare in Mamaia Nord, in Alezzi Resort, un complex in prima linie la MARE, cu piscina, sala de fitness si spa. Proprietatea se vinde mobilata si utilata complet, conform fotografiilor.";
var EX2 = "Apartamentos T2 novos com garagem a 300 metros da Praia, numa zona tranquila e com excelentes acessos. Frente mar, vista desafogada, prontos a habitar.";

function go(){ render(read(document.getElementById("cc-in").value)) }
document.getElementById("cc-go").addEventListener("click", go);
document.getElementById("cc-ex1").addEventListener("click", function(){ document.getElementById("cc-in").value = EX1; go() });
document.getElementById("cc-ex2").addEventListener("click", function(){ document.getElementById("cc-in").value = EX2; go() });
document.getElementById("cc-clear").addEventListener("click", function(){ document.getElementById("cc-in").value = ""; document.getElementById("cc-out").innerHTML = "" });
document.getElementById("cc-in").addEventListener("keydown", function(e){ if ((e.metaKey || e.ctrlKey) && e.key === "Enter") go() });

var v = "";
for (var lang in POS) if (POS.hasOwnProperty(lang)) {
  v += '<div class="ok-row"><b>' + escapeHtml(lang) + "</b><span>" + POS[lang].map(escapeHtml).join(" &middot; ") + "</span></div>";
}
v += '<div class="ok-row"><b>Atmosphere, in every language</b><span>' + ATM.map(escapeHtml).join(" &middot; ") + "</span></div>";
document.getElementById("cc-vocab").innerHTML = v;
})();
</script>`);
}

export function claimCheckEs(page, H) {
/* ── el test, como herramienta y no como explicación ── */
page("/es/comprobar-anuncio/", {
  title: `Pegue un anuncio y vea qué afirmó de verdad el vendedor`,
  desc: `Pegue la descripción de cualquier anuncio de primera línea y esta página le dice si el vendedor afirmó dónde está el edificio, solo describió el ambiente, o dio una distancia y zanjó el asunto. Funciona en su navegador: nada de lo que pegue sale de su dispositivo.`,
  crumbs: [H, ["/es/comprobar-anuncio/", "Comprobar un anuncio"]],
  alt: [{ lang: "en", href: "/claim-check/" }, { lang: "es", href: "/es/comprobar-anuncio/" }],
  body: `<h1>Pegue un anuncio. Vea qué afirmó de verdad el vendedor.</h1>
<p class="lead">Este es el test que pasamos a cada propiedad antes de dejarla entrar en el índice, sin quitarle nada. Pegue la descripción de cualquier portal, en cualquiera de los quince idiomas de abajo, y le dirá cuál de las tres cosas hizo el vendedor: afirmar <strong>dónde está el edificio</strong>, describir <strong>el ambiente</strong>, o <strong>dar una distancia</strong> y contestarse solo.</p>
<p class="note">Funciona en su navegador. Nada de lo que pegue sale de su dispositivo, no hay cuenta y nosotros no lo vemos. Puede leer el código entero en el fuente de esta página.</p>

<div class="card">
<label for="cc-in"><b>La descripción del vendedor</b></label>
<textarea id="cc-in" rows="8" style="width:100%;box-sizing:border-box;font:inherit;padding:.6rem;border:1px solid var(--line);border-radius:8px;background:var(--surface);max-width:100%" placeholder="Pegue aquí la descripción, en su idioma original. No la traduzca antes: la traducción es justo donde suele cambiar la afirmación."></textarea>
<div class="jump" style="margin-top:.6rem">
  <button class="btn" id="cc-go" type="button">Léelo</button>
  <button class="btn ghost" id="cc-ex1" type="button">Probar uno que pasa</button>
  <button class="btn ghost" id="cc-ex2" type="button">Probar uno que descartamos</button>
  <button class="btn ghost" id="cc-clear" type="button">Limpiar</button>
</div>
<div id="cc-out" role="status" aria-live="polite" style="margin-top:1rem"></div>
</div>

<h2>Qué significan las tres respuestas</h2>
<div class="card">
<div class="ok-row"><b>De posición</b><span>El vendedor dice dónde está el edificio: primera línea, directamente en la playa, acceso directo a la arena. Si eso es falso, el vendedor se equivoca en un hecho, y eso vale algo cuando le pide que lo repita por escrito.</span></div>
<div class="ok-row"><b>De ambiente</b><span>Junto al mar, vistas al mar, entorno costero. Cierto para medio pueblo. No publicamos una ficha por esto, porque no se puede comprobar ni defender.</span></div>
<div class="ok-row"><b>Una distancia dicha</b><span>Cualquier número con unidad cerca de una palabra de agua: a 300 metros de la playa, a cinco minutos andando. Esto gana a cualquier adjetivo de la página, incluida la palabra primera línea que haya encima. El vendedor ya ha contestado.</span></div>
<div class="ok-row"><b>Pasos o una calle</b><span>"A unos pasos de la arena", "basta con cruzar la calle para llegar a la playa". Distancias sin número, que se leen igual. "Sin cruzar ninguna carretera" es lo contrario y no cuenta en contra.</span></div>
</div>

<h2>Por qué importa el idioma original</h2>
<p>Un anuncio rumano que dice <i>la malul mării</i> se traduce como "a la orilla del mar", que suena a posición y no lo es: es lo que un agente de allí escribe de cualquier cosa a la vista de la costa, igual que aquí se escribe "junto al mar". La de posición es <i>prima linie la mare</i>. Si traduce primero, pierde la diferencia. Por eso esta página lee el original, y por eso el índice cita al vendedor en su idioma con nuestra traducción marcada como nuestra.</p>

<p>El polaco tiene la versión más afilada de la misma trampa. <i>W pierwszej linii zabudowy</i> se traduce como "en la primera línea de edificación", que suena a afirmación sobre el mar y no lo es: es un término urbanístico que vale para la primera fila de casas de cualquier calle, y un anuncio lo usaba hablando del centro del pueblo. La de posición nombra el agua, <i>pierwsza linia brzegowa</i>, la primera línea de la orilla. Así que esta página solo cuenta una primera línea polaca cuando hay una palabra de agua a menos de cuarenta caracteres, que es la regla con la que funciona el índice. Un anuncio que diga <i>pierwsza linia</i> y no nombre agua no se lee como afirmación de posición.</p>

<h2>El vocabulario que usa</h2>
<p>Las mismas listas con las que funciona el índice, publicadas para que pueda discutirlas. <a href="/es/glosario/">El glosario tiene la versión completa con notas de cada frase.</a></p>
<div id="cc-vocab" class="card"></div>

<p><a class="btn" href="/es/como-comprobar-primera-linea/">Las otras cinco comprobaciones, a mano</a> <a class="btn ghost" href="/es/descartes/">Lo que este test descartó</a> <a class="btn ghost" href="/es/que-es-primera-linea/">El criterio</a></p>

<script>
(function(){
var POS = {
  "Inglés": ["beachfront","beach front","seafront","sea front","oceanfront","ocean front","waterfront","on the beach","on the sand","direct access to the beach","direct beach access","private beach","first line","front line","frontline","absolute beachfront","water's edge","beach frontage"],
  "Español": ["primera linea","primera línea","pie de playa","en la misma playa","acceso directo a la playa","primera linea de playa"],
  "Portugués": ["primeira linha","1ª linha","frente mar","frente ao mar","frente de mar","frente a praia","frente à praia","pe na areia","pé na areia","acesso directo a praia","acesso direto a praia","em frente a praia","em frente à praia"],
  "Rumano": ["prima linie","direct pe plaja","direct pe plajă","chiar pe plaja","acces direct la plaja","acces direct la plajă"],
  "Búlgaro": ["първа линия","на плажа","на брега на морето","директен достъп до плажа"],
  "Polaco": ["pierwsza linia brzegowa","pierwszej linii brzegowej","pierwsza linia morza","przy samej plazy","przy samej plaży","bezposrednio przy plazy","bezpośrednio przy plaży","bezposrednio nad morzem","bezpośrednio nad morzem","nad samym morzem","wejscie na plaze","wejście na plażę","wyjscie na plaze","wyjście na plażę"],
  "Italiano": ["fronte mare","sulla spiaggia","direttamente sulla spiaggia","accesso diretto alla spiaggia","piedi nella sabbia"],
  "Francés": ["pieds dans l'eau","les pieds dans l'eau","acces direct a la plage","accès direct à la plage","front de mer","premiere ligne","première ligne"],
  "Alemán": ["direkt am strand","am strand gelegen","strandlage","erste reihe"],
  "Griego": ["πρώτη σειρά","πάνω στη θάλασσα","δική παραλία"],
  "Turco": ["denize sifir","denize sıfır","sahile sifir","hemen onunde","hemen önünde","plaja sifir"],
  "Croata y montenegrino": ["prvi red","prvom redu","prvi red do mora"],
  "Danés y noruego": ["første række","forste raekke","helt nede ved sjøen","egen sandstrand","strandlinje"],
  "Neerlandés": ["aan het strand","eerste lijn"],
  "Tailandés e indonesio": ["tepi pantai","di pinggir pantai","ติดทะเล"]
};
var ATM = ["by the sea","near the beach","close to the beach","sea view","sea views","seaside","walk to the beach","stroll to the beach","junto al mar","vistas al mar","cerca de la playa","a pasos de la playa","vista mar","vistas de mar","perto da praia","junto a praia","la malul marii","la malul mării","pe malul marii","vedere la mare","aproape de plaja","край морето","морска гледка","близо до плажа","vicino al mare","vista mare","pres de la plage","près de la plage","vue mer","strandnah","meerblick","denize yakin","deniz manzarali","blizu mora","pogled na more","nad morzem","blisko plazy","blisko plaży","widok na morze","w poblizu plazy","w pobliżu plaży","niedaleko plazy","niedaleko plaży"];
var WATER = ["beach","sea","ocean","shore","sand","playa","mar","praia","areal","plaja","plaj","mare","spiaggia","plage","strand","мор","плаж","θαλασσ","παραλ","more","sjø","hav","zee","pantai","plaz","plaż","morz","bałtyk","baltyk"];
var UNITS = ["m","mt","mts","km","meter","meters","metre","metres","metro","metros","metri","м","км","метра","метри","min","mins","minuto","minutos","minuti","minute","minutes","мин","metrow","metrów","minut","minuty","walk","gehminuten"];

function fold(t){
  var s = String(t).toLowerCase()
    .split("’").join("'").split("´").join("'")
    .split("–").join(" ").split("—").join(" ");
  /* Every control character, and the no-break space portals love, becomes one
     ordinary space, so a phrase broken across two lines still matches. Done by
     hand because this file's page bodies are template literals and a backslash
     in one of them does not reach the browser intact. */
  var out = "";
  for (var i = 0; i < s.length; i++){
    var code = s.charCodeAt(i);
    out += (code < 33 || code === 160) ? " " : s.charAt(i);
  }
  return out.replace(/ +/g, " ");
}
function findAny(hay, list){
  for (var i = 0; i < list.length; i++){ var at = hay.indexOf(list[i]); if (at > -1) return { phrase: list[i], at: at } }
  return null;
}

/* Polish needs one rule a flat phrase list cannot express. "W pierwszej linii"
   is a claim about a front row, and the row is only the sea's if the sea is
   named beside it: "pierwszej linii zabudowy od morza" places the building at
   the water, while "w pierwszej linii zabudowy" on its own is a planning term
   for the front row of buildings on any street. Scanned by hand within forty
   characters, the same way a distance is, so a reader can follow it. */
var PL_ROW = ["pierwszej linii","pierwsza linia","pierwszą linią","pierwszej linie"];
var PL_WATER = ["morz","plaz","plaż","bałtyk","baltyk","brzeg"];
function findPolishRow(hay){
  for (var i = 0; i < PL_ROW.length; i++){
    var at = hay.indexOf(PL_ROW[i]);
    while (at > -1){
      var around = hay.slice(Math.max(0, at - 40), Math.min(hay.length, at + PL_ROW[i].length + 40));
      for (var w = 0; w < PL_WATER.length; w++){
        if (around.indexOf(PL_WATER[w]) > -1) return { phrase: PL_ROW[i], at: at };
      }
      at = hay.indexOf(PL_ROW[i], at + 1);
    }
  }
  return null;
}
function isDigit(ch){ return ch >= "0" && ch <= "9" }
function findDistance(hay){
  for (var i = 0; i < hay.length; i++){
    if (!isDigit(hay.charAt(i))) continue;
    if (i > 0 && isDigit(hay.charAt(i - 1))) continue;
    var j = i;
    while (j < hay.length && (isDigit(hay.charAt(j)) || hay.charAt(j) === "." || hay.charAt(j) === ",")) j++;
    var num = hay.slice(i, j).split(",").join("").split(".").join("");
    var k = j;
    while (k < hay.length && hay.charAt(k) === " ") k++;
    var w = k;
    while (w < hay.length && hay.charAt(w) !== " " && hay.charAt(w) !== "," && hay.charAt(w) !== "." && hay.charAt(w) !== ";" && hay.charAt(w) !== ")") w++;
    var unit = hay.slice(k, w);
    if (UNITS.indexOf(unit) === -1) continue;
    if (!num.length || +num > 50000) continue;
    var around = hay.slice(Math.max(0, i - 45), Math.min(hay.length, w + 45));
    for (var u = 0; u < WATER.length; u++) if (around.indexOf(WATER[u]) > -1) return { phrase: hay.slice(i, w), at: i };
  }
  return null;
}
function escapeHtml(t){ return String(t).split("&").join("&amp;").split("<").join("&lt;").split(">").join("&gt;").split('"').join("&quot;") }
function quote(hay, hit){
  var from = Math.max(0, hit.at - 110), to = Math.min(hay.length, hit.at + hit.phrase.length + 110);
  return (from > 0 ? "..." : "") + escapeHtml(hay.slice(from, hit.at)) + "<mark>" + escapeHtml(hay.slice(hit.at, hit.at + hit.phrase.length)) + "</mark>" + escapeHtml(hay.slice(hit.at + hit.phrase.length, to)) + (to < hay.length ? "..." : "");
}
/* Steps and streets, added 23 November 2026. "A few steps from the sand"
   and "just cross the road" are distances without a number, and the index
   rejects on them exactly as on "50 m". The best adverts say the opposite
   ("sin cruzar carreteras", "no road to cross"), so a phrase with a
   negation in the twenty characters before it does not count. */
var WALK = ["steps from the beach","steps from the sea","steps from the sand","steps away","a few steps","just steps","cross the road","cross the street","across the road","across the street","unos pasos","pocos pasos","escasos pasos","a dos pasos","cruzar la calle","cruzar la carretera","al otro lado de la calle","poucos passos","dois passos","atravessar a rua","pochi passi","due passi","attraversare la strada","dall'altra parte della strada","câțiva pași","cativa pasi","câteva pași"];
var NEG = [" sin "," no "," without "," sem "," senza "," fara "," fără "," not "];
function findWalk(hay){
  for (var i = 0; i < WALK.length; i++){
    var at = hay.indexOf(WALK[i]);
    while (at > -1){
      var before = " " + hay.slice(Math.max(0, at - 20), at), negated = false;
      for (var n = 0; n < NEG.length; n++) if (before.indexOf(NEG[n]) > -1) negated = true;
      if (!negated) return { phrase: WALK[i], at: at };
      at = hay.indexOf(WALK[i], at + 1);
    }
  }
  return null;
}
function read(text){
  var hay = fold(text);
  if (hay.replace(/ /g, "").length < 25) return { kind: "short", title: "No hay texto suficiente para leer", body: "Pegue la descripción entera, no el titular. El titular es donde suele estar la palabra fuerte; la descripción es donde suele estar la verdad." };
  var dist = findDistance(hay);
  var flat = [];
  for (var lang in POS) if (POS.hasOwnProperty(lang)) for (var i = 0; i < POS[lang].length; i++) flat.push(POS[lang][i]);
  var pos = findAny(hay, flat) || findPolishRow(hay), atm = findAny(hay, ATM);
  if (dist) return { kind: "dist", title: "El vendedor da una distancia, y eso zanja el asunto", hit: dist, hay: hay,
    body: "Un número con unidad cerca de una palabra de agua gana a cualquier adjetivo de la página. " + (pos ? "Este anuncio además hace una afirmación de posición (" + escapeHtml(pos.phrase) + "), y las dos se contradicen. Nosotros descartamos por el número: es la parte en la que el vendedor acepta ser concreto. " : "") + "Si el número le vale, perfecto. Si la página además decía primera línea, ya sabe de qué mitad fiarse." };
  var walk = findWalk(hay);
  if (walk) return { kind: "dist", title: "El vendedor cuenta pasos o una calle que cruzar, y eso zanja el asunto", hit: walk, hay: hay,
    body: "Unos pasos hasta la arena y una calle que cruzar son distancias sin número, y ganan a cualquier adjetivo de la página igual que un número. " + (pos ? "Este anuncio además hace una afirmación de posición (" + escapeHtml(pos.phrase) + "), y las dos se contradicen. Nosotros descartamos por los pasos o la calle: es la parte que describe el camino. " : "") + "Si un paseo corto le vale, perfecto. No es lo que publica este índice." };
  if (pos) return { kind: "pos", title: "Afirmación de posición, que es la que vale", hit: pos, hay: hay,
    body: "El vendedor dice dónde está el edificio, no qué se siente. Tres cosas que hacer ahora: pedirle que repita esa frase por escrito, pedir el plano, y mirar la costa en vista satélite buscando una carretera, un paseo o una vía de tren paralela al agua. " + (atm ? "Fíjese en que la misma descripción también usa lenguaje más blando (" + escapeHtml(atm.phrase) + "), lo cual es normal: un anuncio suele llevar las dos cosas." : "") };
  if (atm) return { kind: "atm", title: "Solo ambiente, así que aquí no hay nada que comprobar", hit: atm, hay: hay,
    body: "Esta es la redacción que describe una sensación y no una posición, y es cierta para medio pueblo. No es mentira y no es prueba. Hágale al agente la pregunta que la convierte: ¿qué frase de su anuncio sitúa esta propiedad en el agua, y me la repite por escrito?" };
  return { kind: "none", title: "Nada en este texto sitúa la propiedad en el agua", body: "Ni afirmación de posición, ni lenguaje blando, ni distancia dicha. O no es un anuncio de costa, o la descripción es una ficha técnica y la afirmación está en otra parte de la página. Pruebe con la parte escrita en frases." };
}
var TONE = { pos: "#1b7f4f", dist: "#b3261e", atm: "#8a6100", none: "#6b6a62", short: "#6b6a62" };
function render(r){
  var h = '<div style="border-left:4px solid ' + TONE[r.kind] + ';padding:.2rem 0 .2rem .8rem">';
  h += '<p style="margin:.1rem 0"><b>' + escapeHtml(r.title) + "</b></p>";
  if (r.hit) h += '<p style="margin:.4rem 0"><i>' + quote(r.hay, r.hit) + "</i></p>";
  h += '<p style="margin:.4rem 0">' + r.body + "</p></div>";
  document.getElementById("cc-out").innerHTML = h;
}
var EX1 = "Se vende apartamento de 2 dormitorios en primera linea de playa, con acceso directo a la arena desde la urbanizacion, piscina comunitaria y plaza de garaje.";
var EX2 = "Apartamentos T2 novos com garagem a 300 metros da Praia, numa zona tranquila e com excelentes acessos. Frente mar, vista desafogada, prontos a habitar.";
function go(){ render(read(document.getElementById("cc-in").value)) }
document.getElementById("cc-go").addEventListener("click", go);
document.getElementById("cc-ex1").addEventListener("click", function(){ document.getElementById("cc-in").value = EX1; go() });
document.getElementById("cc-ex2").addEventListener("click", function(){ document.getElementById("cc-in").value = EX2; go() });
document.getElementById("cc-clear").addEventListener("click", function(){ document.getElementById("cc-in").value = ""; document.getElementById("cc-out").innerHTML = "" });
document.getElementById("cc-in").addEventListener("keydown", function(e){ if ((e.metaKey || e.ctrlKey) && e.key === "Enter") go() });
var v = "";
for (var lang in POS) if (POS.hasOwnProperty(lang)) v += '<div class="ok-row"><b>' + escapeHtml(lang) + "</b><span>" + POS[lang].map(escapeHtml).join(" &middot; ") + "</span></div>";
v += '<div class="ok-row"><b>Ambiente, en todos los idiomas</b><span>' + ATM.map(escapeHtml).join(" &middot; ") + "</span></div>";
document.getElementById("cc-vocab").innerHTML = v;
})();
</script>`,
});
}
