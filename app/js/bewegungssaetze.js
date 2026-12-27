// Funktion in ganzen Sätzen: „abduziert den Oberschenkel“, „rotiert den Arm nach außen“, „hebt den Fuß“ → die Bewegungen,
// wie sie auf den Karten heißen. Rein, ohne DOM.

/** Tätigkeitswörter, die eine Bewegung schon genau benennen. */
const VERBEN = {
  abduzier: "Abduktion", adduzier: "Adduktion", flektier: "Flexion", extendier: "Extension", pronier: "Pronation", supinier: "Supination",
  antevertier: "Anteversion", retrovertier: "Retroversion", invertier: "Inversion", evertier: "Eversion", elevier: "Elevation", opponier: "Opposition",
  protrahier: "Protraktion", retrahier: "Retraktion", inklinier: "Inklination", reklinier: "Reklination",
};
const VERB = new RegExp(String.raw`\b(${Object.keys(VERBEN).join("|")})(?:t|en|end)\b`, "gu");

const DREHEN = String.raw`(?:dreh|rotier)(?:t|en)`;
const FUSS = String.raw`(?:vor)?fuss(?:es|spitze|spitzen|ruecken)?\b`;
const RUMPF = /\b(?:kopf|hals|hws|bws|lws|rumpf|oberkoerper|wirbelsaeule|schulterblatt|scapula|angulus)/u;
const HAND = /\b(?:unterarm|hand|handflaeche|handteller|radius)\b/u;
const ARM = /\b(?:arm|oberarm)\b/u;
const GLIED = /\b(?:arm|oberarm|bein|oberschenkel|humerus|femur|daumen|finger|zehen?|grosszehe|kleinzehe)\b/u;

/** Ein Satzteil („dreht die Handfläche nach oben“) → Bewegungen; `m`: Muster, `wenn`: was der Satzteil sonst nennen muss. */
const SAETZE = [
  // Fuß
  { m: String.raw`\b(?:hebt|heben|zieht)\b[^,.;]*\b${FUSS}`, nicht: /\b(?:nach unten|plantar)/u, ist: "Dorsalextension" },
  { m: String.raw`\b(?:senkt|senken|drueckt)\b[^,.;]*\b${FUSS}`, ist: "Plantarflexion" },
  { m: String.raw`\b(?:hebt|heben|zieht)\b[^,.;]*\bfersen?\b|\bzehen(?:spitzen)?stand\b|\bauf (?:die|den) zehenspitzen\b`, ist: "Plantarflexion" },
  { m: String.raw`\b${FUSS}[^,.;]*\b(?:plantar|plantarwaerts|sohlenwaerts)\b`, wenn: /\b(?:beug|streck|flektier|beweg|zieh)/u, ist: "Plantarflexion" },
  { m: String.raw`\b${FUSS}[^,.;]*\b(?:dorsal|dorsalwaerts)\b`, wenn: /\b(?:beug|streck|flektier|extendier|beweg|zieh)/u, ist: "Dorsalextension" },
  { m: String.raw`\b(?:hebt|heben)\b[^,.;]*(?:\b(?:inneren|medialen) fussrand|fussinnenrand)\b`, ist: "Supination" },
  { m: String.raw`\b(?:hebt|heben)\b[^,.;]*(?:\b(?:aeusseren|lateralen) fussrand|fussaussenrand)\b`, ist: "Pronation" },
  // Drehen
  { m: String.raw`\b${DREHEN}\b[^,.;]*\b(?:nach aussen|auswaerts)\b|\b(?:nach aussen|auswaerts) (?:zu )?(?:ge)?(?:dreh|rotier)`, nicht: RUMPF, ist: (t) => (HAND.test(t) ? "Supination" : "Außenrotation") },
  { m: String.raw`\b${DREHEN}\b[^,.;]*\b(?:nach innen|einwaerts)\b|\b(?:nach innen|einwaerts) (?:zu )?(?:ge)?(?:dreh|rotier)`, nicht: RUMPF, ist: (t) => (HAND.test(t) ? "Pronation" : "Innenrotation") },
  { m: String.raw`\b(?:aussen|auswaerts)(?:rotier|dreh|gedreh)\p{L}*`, ist: "Außenrotation" },
  { m: String.raw`\b(?:innen|einwaerts)(?:rotier|dreh|gedreh)\p{L}*`, ist: "Innenrotation" },
  { m: String.raw`\b${DREHEN}\b[^,.;]*\bhand(?:flaeche|teller)?\b[^,.;]*\bnach oben\b`, ist: "Supination" },
  { m: String.raw`\b${DREHEN}\b[^,.;]*\bhand(?:flaeche|teller)?\b[^,.;]*\bnach unten\b`, ist: "Pronation" },
  { m: String.raw`\b${DREHEN}\b`, wenn: RUMPF, ist: "Rotation" },
  // Heranführen, Wegführen, Heben, Neigen
  { m: String.raw`\b(?:zieht|fuehrt|bringt)\b[^,.;]*\b(?:heran|(?:an den|zum) (?:koerper|rumpf)|zur (?:koerper)?mitte)\b`, wenn: GLIED, nicht: RUMPF, ist: "Adduktion" },
  { m: String.raw`\b(?:hebt|fuehrt|bewegt|bringt)\b[^,.;]*\b(?:vom koerper weg|zur seite|seitlich|seitwaerts)\b`, wenn: GLIED, ist: "Abduktion" },
  { m: String.raw`\b(?:hebt|fuehrt|bewegt|bringt|zieht)\b[^,.;]*\bnach vorne?\b`, wenn: ARM, ist: "Anteversion" },
  { m: String.raw`\b(?:hebt|fuehrt|bewegt|bringt|zieht)\b[^,.;]*\bnach hinten\b`, wenn: ARM, ist: "Retroversion" },
  { m: String.raw`\b(?:hebt|zieht)\b[^,.;]*\b(?:schultern?|schulterblatt|scapula)\b`, nicht: /\b(?:nach unten|runter|zur wirbelsaeule|zusammen|nach (?:kaudal|ventral|vorne?))\b/u, wenn: /\bhebt\b|\b(?:hoch|nach (?:oben|kranial))\b/u, ist: "Elevation" },
  { m: String.raw`\b(?:zieht|ziehen|fuehrt)\b[^,.;]*\b(?:schulterblatt|schulterblaetter|scapula)\b[^,.;]*\b(?:(?:zur|an die) wirbelsaeule|zusammen|nach hinten)`, ist: "Retraktion" },
  { m: String.raw`\b(?:zieht|ziehen|fuehrt)\b[^,.;]*\b(?:schulterblatt|schulterblaetter|scapula)\b[^,.;]*\bnach (?:vorne?|ventral)\b`, ist: "Protraktion" },
  { m: String.raw`\badduktion\b[^,.;]*\b(?:schulterblatt|scapula)`, ist: "Retraktion" },
  { m: String.raw`\babduktion\b[^,.;]*\b(?:schulterblatt|scapula)`, ist: "Protraktion" },
  { m: String.raw`\b(?:senkt|zieht)\b[^,.;]*\b(?:schultern?|schulterblatt|scapula)\b`, wenn: /\bsenkt\b|\b(?:runter|nach (?:unten|kaudal))\b/u, ist: "Depression" },
  { m: String.raw`\b(?:hebt|heben)\b[^,.;]*\brippen?\b`, ist: "Elevation" },
  { m: String.raw`\b(?:senkt|senken)\b[^,.;]*\brippen?\b`, ist: "Depression" },
  { m: String.raw`\bneigung\b[^,.;]*\bzur (?:selben|gleichen) seite\b`, ist: "Seitneigung" },
  { m: String.raw`\bneig(?:t|en)\b`, wenn: /\bseit(?:e|lich|waerts)\b/u, ist: "Seitneigung" },
  // „Streckmuskel“, „Beugemuskel“
  { m: String.raw`streckmuskel`, ist: "Extension" },
  { m: String.raw`beugemuskel`, ist: "Flexion" },
  { m: String.raw`\bplantar(?:beug|flekt)`, ist: "Plantarflexion" },
  // Atmen
  { m: String.raw`\b(?:einatmen|atmet ein)\b`, ist: "Inspiration" },
  { m: String.raw`\b(?:ausatmen|atmet aus)\b`, ist: "Exspiration" },
].map((s) => ({ ...s, m: new RegExp(s.m, "u") }));

/** Kleinschreibung ohne Umlaute und ß: `\b` kennt nur ASCII („Fuß“ endete sonst nie). */
const ascii = (text) => String(text ?? "").toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss");

/** Bewegungen, die ein Text in Sätzen beschreibt, als Namen der Karten; Verneintes zählt nicht. */
export function bewegungenAusSaetzen(text) {
  const aus = new Set();
  for (const satz of ascii(text).split(/[.;,]|\s(?:und|sowie)\s(?=\p{L}+t\b)/u)) {
    if (/\bnicht\b/u.test(satz)) continue;
    for (const [, verb] of satz.matchAll(VERB)) aus.add(VERBEN[verb]);
    for (const s of SAETZE) {
      if (!s.m.test(satz) || (s.wenn && !s.wenn.test(satz)) || s.nicht?.test(satz)) continue;
      aus.add(typeof s.ist === "function" ? s.ist(satz) : s.ist);
    }
  }
  return [...aus];
}
