// Bewertung freier Antworten („Mündliche Prüfung üben“) gegen Kartenzeilen. Rein, ohne DOM, ohne KI.
// Ablauf: Kartenzeile → Kernbegriffe (Pflicht/optional, mit Aliasen) → Antwort in Wörter des Wortschatzes übersetzen
// (Tippfehler, Abkürzungen, zerrissene Wörter) → je Begriff Abdeckung prüfen → Rest als Verwechslung/überzählig.
import { bewegungenAusSaetzen } from "./bewegungssaetze.js";
import { klang, lagewort, normalisiere } from "./text.js";
import { damerau } from "./suche.js";
import { baueNamen, genannteNerven, namensform, pruefeInnervation, schluessel } from "./pruefen.js";
import { falscheReihen, istZahl, zahlenGleich } from "./zahlen.js";
import { kernWerte } from "./quiz.js";

export const FELDER = ["name", "U", "A", "I", "funktion", "klinik"];

// ---------------------------------------------------------------- Wortebene

/** Erlaubter Tippfehler-Abstand je Wort (kürzeres der beiden): ≤ 3 Zeichen exakt, ≤ 7 → 1, sonst 2.
 *  Beispiel: „femoralis“ (9) und „femoris“ (7) bleiben getrennt, „tuberositas“ ↔ „tuberocitas“ passt. */
export function wortGrenze(laenge) {
  return laenge <= 3 ? 0 : laenge <= 7 ? 1 : 2;
}

/** Vorsätze und Füllwörter, die nie ein Kernbegriff sind. */
const VORSATZ = new Set(["m", "mm", "musculus", "musculi", "n", "nn", "nervus", "nervi", "lig", "ligg", "ligamentum", "ligamenta"]);
const FUELL = new Set((
  "der die das des dem den ein eine einen einer eines von vom und oder bzw sowie mit ohne an am im in ins bei beim auf aus ueber unter " +
  "durch zum zur zu zwischen nach vor hinter neben als auch ca etwa wohl ggf ggfs evtl teils jeweils jeweiligen ist sind wird werden " +
  "sein seine seinen seiner seinem ihr ihre ihren ihrer hat haben " + // „seinen“ läge sonst einen Buchstaben neben „Sehnen“
  "dem dort dann dabei sich es sie er nur noch mehr sehr bis ab fuer gegen entlang unterhalb oberhalb ist das dc wp ein rechts links"
).split(" "));
const OPTIONAL_MARKER = new Set(["ggf", "ggfs", "evtl", "wohl", "teils", "selten", "manchmal", "variabel", "haeufig", "akzessorisch", "kleiner", "propriozeption", "propriozeptiv", "moeglich"]);
/** Reine Lage-/Richtungswörter: stehen sie allein in einem Teilstück, ist es ein Anhängsel („… posterior und anterior“). */
const QUALIFIER = new Set(["anterior", "posterior", "superior", "inferior", "medialis", "lateralis", "mediale", "laterale", "proximal", "distal", "major", "minor", "externa", "interna", "externus", "internus", "superficialis", "profundus", "dorsalis", "ventralis", "proximale", "distale", "medial", "lateral"]);

/** Abkürzungen (Antwort und Karte) → mögliche Langformen. Mehrdeutiges („Tub.“) liefert beide. */
const ABK = {
  proc: ["processus"], procc: ["processus"], proz: ["processus"],
  tub: ["tuberculum", "tuberositas", "tuber"], tuberc: ["tuberculum"], tuberos: ["tuberositas"], tubercula: ["tuberculum"],
  art: ["articulatio"], artt: ["articulatio"], for: ["foramen"], fac: ["facies"], lin: ["linea"], mall: ["malleolus"],
  epic: ["epicondylus"], cond: ["condylus"], spin: ["spina"], sup: ["superior"], inf: ["inferior"], prof: ["profundus"],
  superf: ["superficialis"], comm: ["communis"], ant: ["anterior"], post: ["posterior"], lat: ["lateralis"], med: ["medialis", "medianus"],
  pl: ["plexus"], plex: ["plexus"], r: ["ramus"], rr: ["rami"], ramus: ["ramus"], rami: ["rami"], pars: ["pars"],
  caput: ["caput"], cap: ["caput"], hwk: ["halswirbel"], bwk: ["brustwirbel"], lwk: ["lendenwirbel"],
};
/** Fachlich gleichbedeutende Wörter (alles klein, ohne Umlaute) → eine Normalform. */
const SYNONYM = {
  peroneus: "fibularis", peronaeus: "fibularis", peronealis: "fibularis", peroneal: "fibularis", posteriores: "dorsales", ischiadicus: "ischiadicus",
  muskel: "", nerv: "", band: "", musculi: "", sehne: "sehne",
};

/** Endungen, die dasselbe Wort meinen („Tuberositas ulnae“ ↔ „Ulna“, „Radii“ ↔ „Radius“). */
const DEKLINATION = {
  ulnae: "ulna", tibiae: "tibia", fibulae: "fibula", patellae: "patella", scapulae: "scapula", claviculae: "clavicula",
  costae: "costa", vertebrae: "vertebra", radii: "radius", humeri: "humerus", cubiti: "cubitus",
};

const ZAHLWORT = { null: 0, eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12 };

// ---------------------------------------------------------------- Segmente (C5–C6, Th12–L4)

const SEG_REIHE = [
  ...Array.from({ length: 8 }, (_, i) => `c${i + 1}`),
  ...Array.from({ length: 12 }, (_, i) => `th${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `l${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `s${i + 1}`),
];
const SEG_POS = new Map(SEG_REIHE.map((seg, i) => [seg, i]));

/** Zahlwörter hinter Segmentbuchstaben zu Ziffern („C fünf“ → „c5“); Rest klein, ohne Umlaute. */
function segmentText(roh) {
  let text = String(roh ?? "").toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss");
  text = text.replace(/\b(th|c|l|s)\s*(null|eins|ein|eine|zwei|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|elf|zwoelf)\b/g, (_, buchstabe, wort) => `${buchstabe}${ZAHLWORT[wort]}`);
  // Segmentzahl ohne Buchstaben nach „bis“ („C5 bis 6“, „C5-6“) übernimmt den Buchstaben davor.
  text = text.replace(/\b(th|c|l|s)(\d{1,2})\s*(?:-|–|—|bis)\s*(\d{1,2})\b/g, (_, buchstabe, a, b) => `${buchstabe}${a}-${buchstabe}${b}`);
  return text;
}

/** Alle Segmente im Text (Bereiche ausgefüllt) und der Text ohne sie. Aufeinanderfolgende Segmente, getrennt durch
 *  Bindestrich, „bis“ oder Leerraum, gelten als Bereich; durch Komma, „und“, „+“ als Aufzählung. */
export function segmente(roh) {
  const text = segmentText(roh);
  const muster = /\b(th|c|l|s)\s?(\d{1,2})\b/g;
  const treffer = [...text.matchAll(muster)].filter((m) => SEG_POS.has(`${m[1]}${m[2]}`));
  const menge = new Set();
  let rest = "";
  let ende = 0;
  let zuletzt = null;
  for (const m of treffer) {
    const seg = `${m[1]}${m[2]}`;
    const zwischen = text.slice(ende, m.index);
    rest += zuletzt ? " " : text.slice(ende, m.index);
    if (zuletzt && /^\s*(?:-|–|—|bis|\s)\s*$/.test(zwischen)) {
      for (let i = SEG_POS.get(zuletzt); i <= SEG_POS.get(seg); i++) menge.add(SEG_REIHE[i]);
    } else {
      if (zuletzt) rest += zwischen;
      menge.add(seg);
    }
    zuletzt = seg;
    ende = m.index + m[0].length;
  }
  rest += text.slice(ende);
  return { menge, text: rest };
}

// ---------------------------------------------------------------- Text → Wörter

/** Wörter eines Textes: normalisiert, Vorsätze/Füllwörter weg, Synonyme vereinheitlicht. Abkürzungen bleiben stehen
 *  (sie werden beim Abgleich zu allen Langformen aufgefaltet). Segmente sind vorher herausgenommen. */
export function woerter(text, { fuellwoerter = true } = {}) {
  const ausgabe = [];
  for (let wort of normalisiere(zahlenGleich(text)).split(" ")) {
    if (!wort) continue;
    if (SYNONYM[wort] !== undefined) wort = SYNONYM[wort];
    if (!wort || VORSATZ.has(wort)) continue;
    if (fuellwoerter && FUELL.has(wort)) continue;
    if (ABK[wort]?.length === 1) wort = ABK[wort][0];
    if (DEKLINATION[wort]) wort = DEKLINATION[wort];
    ausgabe.push(lagewort(wort));
  }
  return ausgabe;
}

/** Kurzfassung, damit zwei Wörter gleichen Stamm teilen („tuberositaet“ ↔ „tuberositas“ geht über den Abstand). */
function aehnlich(a, b) {
  if (a === b) return true;
  const grenze = wortGrenze(Math.min(a.length, b.length));
  return grenze > 0 && Math.abs(a.length - b.length) <= grenze && damerau(a, b, grenze) <= grenze;
}

// ---------------------------------------------------------------- Kontext

/** Wörter, die ein Fach-Wortschatz kennt, nach Länge geordnet (schnelle Suche mit Tippfehler-Grenze). */
class Wortschatz {
  constructor() {
    this.menge = new Set();
    this.nachLaenge = new Map();
    this.nachKlang = new Map();
    this.cache = new Map();
  }
  add(wort) {
    if (this.menge.has(wort)) return;
    this.menge.add(wort);
    if (!this.nachLaenge.has(wort.length)) this.nachLaenge.set(wort.length, []);
    this.nachLaenge.get(wort.length).push(wort);
    if (istZahl(wort)) return this.cache.clear();
    const k = klang(wort);
    this.nachKlang.set(k, [...(this.nachKlang.get(k) ?? []), wort]);
    this.cache.clear();
  }
  /** Alle Wortschatz-Wörter, die zum Eingabewort passen (exakt samt anderer Schreibweise, „Meniskus“ = „Meniscus“; sonst innerhalb der Grenze). */
  passende(eingabe) {
    if (this.cache.has(eingabe)) return this.cache.get(eingabe);
    let ergebnis;
    if (this.menge.has(eingabe)) ergebnis = [eingabe, ...(this.nachKlang.get(klang(eingabe)) ?? []).filter((w) => w !== eingabe && !istZahl(eingabe))];
    else {
      ergebnis = [];
      let bester = Infinity;
      for (let laenge = eingabe.length - 2; laenge <= eingabe.length + 2; laenge++) {
        for (const wort of this.nachLaenge.get(laenge) ?? []) {
          const grenze = wortGrenze(Math.min(eingabe.length, wort.length));
          if (!grenze) continue;
          const abstand = damerau(eingabe, wort, grenze);
          if (abstand > grenze || abstand > bester) continue;
          if (abstand < bester) { bester = abstand; ergebnis = []; }
          ergebnis.push(wort);
        }
      }
    }
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(eingabe, ergebnis);
    return ergebnis;
  }
}

/** Namen je Schlüssel (latein, deutsch, eindeutige Suchbegriffe) als Wortlisten, plus Gruppennamen. */
function namenAlsWoerter(namen) {
  const proKey = new Map();
  for (const [key, liste] of namen.nachSchluessel) {
    proKey.set(key, liste.map((name) => woerter(name)).filter((w) => w.length));
  }
  const gruppen = [];
  for (const [name, keys] of namen.gruppen) gruppen.push({ woerter: woerter(name), keys });
  return { proKey, gruppen };
}

/** Einmal je Strukturliste berechnen; `bewerteAntwort` bekommt das Ergebnis als `kontext`. */
export function baueBewertungskontext(strukturen) {
  const namen = baueNamen(strukturen);
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const nachKey = new Map(); // erste Struktur je Schlüssel (links/rechts zusammen)
  for (const s of strukturen) if (!nachKey.has(schluessel(s))) nachKey.set(schluessel(s), s);
  const { proKey, gruppen } = namenAlsWoerter(namen);
  const wortschatz = new Wortschatz();
  for (const liste of proKey.values()) for (const w of liste) w.forEach((x) => wortschatz.add(x));
  for (const g of gruppen) g.woerter.forEach((x) => wortschatz.add(x));
  for (const name of namen.ungenau) woerter(name).forEach((x) => wortschatz.add(x)); // „Karpaltunnel“ ist kein vertippter Tarsaltunnel
  // Nachbarn: gleiche Region und Art (links/rechts zusammen).
  const nachRegion = new Map();
  for (const [key, s] of nachKey) {
    const gk = `${s.typ}|${s.region ?? ""}`;
    if (!nachRegion.has(gk)) nachRegion.set(gk, []);
    nachRegion.get(gk).push(key);
  }
  const kontext = {
    strukturen, namen, nachId, nachKey, nachRegion, namenWoerter: proKey, gruppenWoerter: gruppen, wortschatz, fachwoerter: wortschatz.menge,
    nerven: new Map(), // Wortliste (Text) → Schlüssel; unten gefüllt
    begriffe: new Map(), // `${key}|${feld}` → Kernbegriffe
    wortIndex: new Map(), // Wort → Schlüssel der Namen, die es enthalten
  };
  for (const [key, liste] of proKey) for (const w of liste) for (const x of w) {
    if (!kontext.wortIndex.has(x)) kontext.wortIndex.set(x, new Set());
    kontext.wortIndex.get(x).add(key);
  }
  for (const [key, s] of nachKey) {
    if (s.typ !== "nerv") continue;
    for (const w of proKey.get(key) ?? []) kontext.nerven.set(w.join(" "), key);
  }
  // Bewegungswörter und Kartenwörter von Muskeln/Punkten in den Wortschatz (Ursprung/Ansatz/Innervation).
  for (const w of BEWEGUNG_WOERTER) wortschatz.add(w);
  for (const s of nachKey.values()) {
    if (s.typ !== "muskel" && s.typ !== "punkt") continue;
    const werte = kernWerte(s.kern);
    for (const feld of ["U", "A", "I"]) if (werte[feld]) for (const b of begriffeAusText(werte[feld], feld, kontext, s)) b.alle.forEach((a) => a.forEach((x) => wortschatz.add(x)));
  }
  // Alle Begriffe vorberechnen, damit auch die erste Bewertung einer Struktur schnell ist.
  for (const s of nachKey.values()) for (const feld of ["name", "U", "A", "I"]) kernbegriffe(s, feld, kontext);
  return kontext;
}

// ---------------------------------------------------------------- Kernbegriffe

/** Abdeckungsregel: bis 4 Wörter müssen alle da sein, ab 5 Wörtern mindestens drei Viertel. */
function noetig(k) {
  return k <= 4 ? k : Math.ceil(k * 0.75);
}

/** Genug Wörter eines Namens da? Zahlen müssen alle stimmen und zählen zusammen als ein Wort („Finger II–V“). */
function genug(alias, hat) {
  const zahlen = alias.filter(istZahl);
  if (!zahlen.every(hat)) return false;
  const uebrige = alias.filter((w) => !istZahl(w));
  const mit = zahlen.length ? 1 : 0;
  return uebrige.filter(hat).length + mit >= noetig(uebrige.length + mit);
}

function begriffObjekt(label, aliasListen, extra = {}) {
  const alle = aliasListen.filter((a) => a.length);
  return { label, alle, pflicht: true, segmente: new Set(), gruppe: null, ...extra };
}

/** Aliase eines Teilstücks: stimmt es mit einem Strukturnamen überein, kommen die anderen Namen (Latein/Deutsch/
 *  Suchbegriffe) dazu – so zählt „kleiner Rollhügel“ für „Trochanter minor“. Gruppennamen („Quadriceps“) nicht. */
function aliaseZu(woerterListe, kontext) {
  const text = woerterListe.join(" ");
  const aliase = [woerterListe];
  for (const [key, liste] of kontext.namenWoerter) {
    if (!liste.some((w) => w.join(" ") === text)) continue;
    for (const w of liste) if (w.join(" ") !== text) aliase.push(w);
  }
  return aliase;
}

/** „Biceps brachii, Caput longum“ darf auch als „Biceps Caput longum“ genannt werden: das letzte Wort eines
 *  Gruppennamens („brachii“) darf fehlen, wenn danach noch mindestens drei Wörter bleiben. */
function aliasMitVarianten(aliase, kontext) {
  const neu = [...aliase];
  for (const alias of aliase) {
    for (const g of kontext.gruppenWoerter) {
      if (g.woerter.length < 2 || g.woerter.length >= alias.length - 1) continue;
      if (g.woerter.every((w, i) => alias[i] === w)) neu.push([...alias.slice(0, g.woerter.length - 1), ...alias.slice(g.woerter.length)]);
    }
  }
  return neu;
}

/** Gruppennamen, die zu diesem Schlüssel gehören („Quadriceps“, „Trapezius“): nennen reicht nicht, zählt als Teil. */
function gruppenAliase(key, kontext) {
  return kontext.gruppenWoerter.filter((g) => g.keys.includes(key) && g.woerter.length).map((g) => g.woerter);
}

/** Teilstücke eines Zeilenwerts: an ; , + „und“ „sowie“ und Präpositionen geteilt, Klammern entfernt. */
function teilstuecke(text) {
  const ohneKlammer = String(text).replace(/\([^)]*\)/g, " ").replace(/\b(?:DC|WP)\b/g, " ");
  const stuecke = [];
  for (const grob of ohneKlammer.split(/[;,+\n]|\s(?:und|sowie|bzw\.?|oder)\s|\s(?:an|über|durch|zu|zur|zum)\s/i)) {
    const ohneVorlauf = grob.includes(":") ? grob.split(":").slice(1).join(":") : grob; // „Caput humerale: Epicondylus …“
    const s = ohneVorlauf.trim();
    if (s) stuecke.push(s);
  }
  return stuecke;
}

function enthaeltMarker(text) {
  return normalisiere(text).split(" ").some((w) => OPTIONAL_MARKER.has(w));
}

/** Begriffe für U/A (und allgemein Namen in Zeilen): ein Begriff je Teilstück. */
function begriffeAusText(text, feld, kontext, struktur) {
  const ergebnis = [];
  for (const stueck of teilstuecke(text)) {
    const seg = segmente(stueck);
    const ws = woerter(seg.text);
    if (!ws.length || ws.every((w) => QUALIFIER.has(w))) continue;
    const label = stueck.replace(/\s+/g, " ").trim().replace(/^(?:(?:über|an|durch|zu|zur|zum|der|die|das|des|den|dem)\s+)+/i, "");
    const b = begriffObjekt(label, aliasMitVarianten(aliaseZu(ws, kontext), kontext), {
      segmente: seg.menge,
      pflicht: !enthaeltMarker(stueck),
    });
    ergebnis.push(b);
  }
  return ergebnis;
}

// ---- Bewegungen (Funktion)

const BEWEGUNGEN = [
  { id: "Flexion", formen: ["flexion", "beugung", "beugen", "beuger", "flexor", "flektieren", "beugt"] },
  { id: "Extension", formen: ["extension", "streckung", "strecken", "strecker", "extensor", "streckt"] },
  { id: "Abduktion", formen: ["abduktion", "abspreizen", "abspreizung", "abduktor", "abspreizer", "spreizen"] },
  { id: "Adduktion", formen: ["adduktion", "anspreizen", "anspreizung", "adduktor", "heranfuehren", "anfuehren"] },
  { id: "Innenrotation", formen: ["innenrotation", "einwaertsdrehung", "einwaertsrotation", "innenrotator", "innendrehung", "einwaertsdreher"] },
  { id: "Außenrotation", formen: ["aussenrotation", "auswaertsdrehung", "auswaertsrotation", "aussenrotator", "aussendrehung", "auswaertsdreher"] },
  { id: "Pronation", formen: ["pronation", "pronator"] },
  { id: "Supination", formen: ["supination", "supinator"] },
  { id: "Anteversion", formen: ["anteversion", "vorfuehren", "vorhebung"] },
  { id: "Retroversion", formen: ["retroversion", "rueckfuehren", "rueckhebung"] },
  { id: "Elevation", formen: ["elevation", "heben", "heber"] },
  { id: "Depression", formen: ["depression", "senken", "senker"] },
  { id: "Seitneigung", formen: ["seitneigung", "lateralflexion", "seitneiger", "seitwaertsneigung", "seitbeugung", "seitwaertsbeugung"] },
  { id: "Inklination", formen: ["inklination", "vorneigung"] },
  { id: "Reklination", formen: ["reklination", "rueckneigung"] },
  { id: "Dorsalextension", formen: ["dorsalextension", "dorsalflexion", "dorsalextensor", "fussheber"] },
  { id: "Plantarflexion", formen: ["plantarflexion", "fussenker"] },
  { id: "Inversion", formen: ["inversion", "supinationsstellung"] },
  { id: "Eversion", formen: ["eversion", "pronationsstellung"] },
  { id: "Opposition", formen: ["opposition", "opponens"] },
  { id: "Protraktion", formen: ["protraktion", "protrahieren"] },
  { id: "Retraktion", formen: ["retraktion", "retrahieren"] },
  { id: "Rotation", formen: ["rotation", "rotator", "drehung", "dreher"] },
  { id: "Inspiration", formen: ["inspiration", "einatmung", "einatemmuskel"] },
  { id: "Exspiration", formen: ["exspiration", "expiration", "ausatmung", "ausatemmuskel"] },
  { id: "Kapselspannung", formen: ["kapselspanner", "kapselspannung"] },
  { id: "Stabilisierung", formen: ["stabilisierung", "stabilisiert", "stabilisieren", "stabilisator", "zentriert", "zentrierung"] },
];
export const BEWEGUNG_WOERTER = BEWEGUNGEN.flatMap((b) => b.formen);
const BEWEGUNG_ID = new Map(BEWEGUNGEN.flatMap((b) => b.formen.map((f) => [f, b.id])));
const GELENKE = { huefte: "Hüfte", knie: "Knie", schulter: "Schulter", ellenbogen: "Ellenbogen", lws: "LWS", hws: "HWS", bws: "BWS", handgelenk: "Handgelenk", fuss: "Fuß", oag: "OSG", usg: "USG", daumen: "Daumen", finger: "Finger", zehen: "Zehen", scapula: "Scapula" };

/** „Innen- oder Außenrotation“ → „Innenrotation oder Außenrotation“ (hängender Bindestrich). */
function bindestrichAuffuellen(text) {
  return String(text).replace(/\bNeigung(?= zur (?:selben|gleichen) Seite)/gu, "Seitneigung").replace(/(\p{L}+)-\s*(und|oder|bzw\.?|sowie)\s+(\p{L}+?)(rotation|version|duktion|flexion|extension|beuger|strecker|heber|senker|dreher|neigung)/giu, (_, a, w, b, suffix) => `${a}${suffix} ${w} ${b}${suffix}`);
}

/** Welche Bewegung benennt ein (normalisiertes) Wort? Kern: bekannte Formen (auch als Wortteil: „Hüftbeuger“), sonst Tippfehler. */
function bewegungVon(wort) {
  if (BEWEGUNG_ID.has(wort)) return BEWEGUNG_ID.get(wort);
  for (const [form, id] of BEWEGUNG_ID) {
    if (form.length >= 5 && (wort.length >= form.length + 2 ? wort.endsWith(form) || wort.startsWith(form) : false)) return id;
  }
  // Tippfehler: nächste Form, bei Gleichstand zweier Bewegungen („abdukton“ liegt näher an Abduktion als an Adduktion) keine
  let bester = Infinity;
  let treffer = new Set();
  for (const [form, id] of BEWEGUNG_ID) {
    if (form.length < 6 || Math.abs(form.length - wort.length) > 2) continue;
    const grenze = wortGrenze(Math.max(form.length, wort.length));
    const abstand = damerau(wort, form, grenze);
    if (abstand > grenze) continue;
    if (abstand < bester) { bester = abstand; treffer = new Set([id]); } else if (abstand === bester) treffer.add(id);
  }
  return treffer.size === 1 ? [...treffer][0] : null;
}

/** Was nach diesen Wörtern kommt, ist Mithilfe, gilt nur für einen Teil des Muskels, nur in einer bestimmten Stellung („ab 80° Beugung“)
 *  oder steht nur in einer Quelle: nie verlangt. */
const MITHILFE = new RegExp(String.raw`\b(?:unterstütz(?:t|en|end)|beteiligt|wirkt bei|führt|mit Pars|dazu|zusätzlich|auch|geringe?|leichte?|nachrangig|schwach|bei Bedarf|ggf|je nach|nach einigen Quellen|` +
  String.raw`vordere|hintere|obere|untere|(?:an)?teile?|fasern)\b|\bab (?:etwa )?\d+°|\bbei (?:gebeugt|gestreckt|gehoben|fixiert)e[mnr]\b`, "i");
/** Sätze, die eine Bewegung gerade verneinen („Trotz des Namens heben sie die Rippen nicht“) oder für zweifelhaft halten. */
const VERNEINT = /\bnicht\b|\bumstritten:|\bwird auch genannt\b|\bnennt nur\b/i;
/** Zählt nur, wenn die Karte keine Bewegung nennt: „Abduktion …; Kapselspanner“ verlangt die Abduktion. */
const NEBENROLLE = new Set(["Kapselspannung", "Stabilisierung", "Inspiration", "Exspiration"]);
/** Beginnt die Karte so („hebt den Blick“, „hebt die Schulter“), ist das die Hauptbewegung, wenn sonst höchstens eine dasteht. */
const HEBT = [["Elevation", ["hebt", "hebung"]], ["Depression", ["senkt", "senkung"]]];

/** Ohne Klammern: der Teil vor der Mithilfe und der Teil ab dem Komma davor („Adduktion, Innenrotation, | unterstützt Retroversion“). */
function hauptteil(stueck) {
  const teile = stueck.split(/,(?![^(]*\))/);
  const ab = teile.findIndex((teil) => MITHILFE.test(teil));
  const ohneKlammer = (liste) => liste.join(",").replace(/\([^)]*\)/g, " ");
  return ab < 0 ? [ohneKlammer(teile), ""] : [ohneKlammer(teile.slice(0, ab)), ohneKlammer(teile.slice(ab))];
}

function begriffeFunktion(text) {
  const zeile = bindestrichAuffuellen(text).replace(/\s*\((?:DC|WP|Abschnitt)\b[^)]*\)/g, "") // Quellenangaben
    .replace(/\b(?:Adductor|Abductor|Flexor|Extensor|Pronator|Opponens|Levator) \p{Ll}+/gu, " "); // andere Muskeln: „mit dem Adductor hallucis“
  const stuecke = zeile.split(/(?<=[.;])\s+|\s(?=\p{Lu}+:)/u);
  // „Adduktion … (DC). Beugt und adduziert (WP)“: Was nur die zweite Quelle nennt, ist nicht verlangt
  const [erste, ...weitere] = text.matchAll(/\((DC|WP)\)/g);
  const zweite = weitere.some((m) => m[1] !== erste[1]) ? text.slice(erste.index, weitere.findLast((m) => m[1] !== erste[1]).index) : "";
  const nach = new Map();
  for (const stueck of stuecke) {
    const nurZweite = zweite.includes(stueck.replace(/[.;]$/, "").trim()) && [...nach.values()].some((e) => e.pflicht && !NEBENROLLE.has(e.label));
    if (VERNEINT.test(stueck)) continue;
    const kontextWort = normalisiere(stueck.split(":")[0]).split(" ").find((w) => GELENKE[w]);
    // „… in Pronation und Supination“ nennt Stellungen, nicht die Funktion selbst
    const stellung = new Set();
    for (const m of stueck.matchAll(/\b(?:in|bei)\s+(\p{L}+(?:\s+(?:und|oder)\s+\p{L}+)?)/giu)) normalisiere(m[1]).split(" ").forEach((w) => stellung.add(w));
    for (const [i, teil] of hauptteil(stueck).entries()) for (const wort of normalisiere(teil).split(" ")) {
      const id = bewegungVon(wort);
      if (!id || id === "Stabilisierung" && stuecke.length > 1 && nach.size) continue;
      if (!nach.has(id)) nach.set(id, { label: id, formen: new Set(BEWEGUNGEN.find((b) => b.id === id).formen), pflicht: false, gelenke: new Set() });
      const eintrag = nach.get(id);
      if (!i && !nurZweite && !stellung.has(wort)) eintrag.pflicht = true;
      if (kontextWort) eintrag.gelenke.add(GELENKE[kontextWort]);
    }
  }
  const eintraege = [...nach.values()];
  const haupt = eintraege.filter((e) => e.pflicht && !NEBENROLLE.has(e.label));
  if (haupt.length) for (const e of eintraege) e.pflicht = haupt.includes(e);
  const hebt = HEBT.find(([, formen]) => formen.includes(normalisiere(text).split(" ")[0]));
  if (hebt && eintraege.length && haupt.length < 2) eintraege.unshift({ label: hebt[0], formen: new Set([...BEWEGUNGEN.find((b) => b.id === hebt[0]).formen, ...hebt[1]]), pflicht: true, gelenke: new Set() });
  // „senkt die Schulter“, „zieht die Scapula zur Wirbelsäule“: die Karte beschreibt die Bewegung nur in einem Satz
  if (!eintraege.length && /\b(?:Schulter|Scapula zur)\b/.test(zeile)) for (const id of bewegungenAusSaetzen(zeile)) eintraege.push({ label: id, formen: new Set(BEWEGUNGEN.find((b) => b.id === id).formen), pflicht: true, gelenke: new Set() });
  if (!eintraege.some((e) => e.pflicht)) for (const e of eintraege) e.pflicht = true; // nur Schwaches auf der Karte: dann ist das die Funktion
  return eintraege.map((e) => ({
    label: e.gelenke.size ? `${e.label} (${[...e.gelenke].join(", ")})` : e.label,
    alle: [],
    formen: e.formen,
    id: e.label,
    pflicht: e.pflicht,
    segmente: new Set(),
    gruppe: null,
    bewegung: true,
  }));
}

// ---- Klinik

const KLINIK_STOP = new Set(("Klinik Ausfall Lähmung Lähmungsbild häufige häufig Sportverletzung Sportverletzungen Patient Patienten Parese Schmerz Schmerzen Verletzung Verletzungen " +
  "Bereich Funktion Muskel Nerv Gelenk Quelle Zeichen Syndrom Hand Fuß Knie Hüfte Schulter Oberschenkel Unterschenkel Unterarm Oberarm Ursache Folge Folgen " +
  "Beidseits einseitig Beine Arme Kraft Abschwächung Schwäche Dysbalance Faserrisse Überlastung Instabilität Insuffizienz Atrophie").split(" ").map((w) => normalisiere(w)));
const KLINIK_FACH = /(syndrom|zeichen|hinken|gang|block|luxation|ruptur|itis|pathie|ose|tunnel|hand|reflex|abszess|fraktur|parese|laehmung|atrophie|schwaeche)$/;

function begriffeKlinik(text) {
  const ohneKlammer = String(text).replace(/\([^)]*\)/g, " ");
  const kandidaten = [];
  for (const treffer of ohneKlammer.matchAll(/\p{Lu}[\p{L}]*(?:[-–]\p{L}+)*/gu)) {
    const roh = treffer[0];
    const norm = normalisiere(roh);
    if (norm.length < 5 || KLINIK_STOP.has(norm) || FUELL.has(norm)) continue;
    const ws = norm.split(" ");
    kandidaten.push({ roh, ws, fach: KLINIK_FACH.test(ws[ws.length - 1]) || ws.length > 1 });
  }
  const fach = kandidaten.filter((k) => k.fach);
  const gewaehlt = (fach.length ? fach : kandidaten).slice(0, 8);
  const gesehen = new Set();
  const ergebnis = [];
  for (const k of gewaehlt) {
    const id = k.ws.join(" ");
    if (gesehen.has(id)) continue;
    gesehen.add(id);
    const alle = [k.ws, [k.ws.join("")]]; // „Trendelenburg-Zeichen“ ↔ „Trendelenburgzeichen“
    ergebnis.push(begriffObjekt(k.roh, alle, { pflicht: true }));
  }
  return ergebnis;
}

// ---- Innervation

const NERV_OPTIONAL = new Set(["aeste", "aest", "direkte", "ventrale", "dorsale", "propriozeptiv", "kleiner", "akzessorisch"]);

function nervenAusSegment(ws, kontext) {
  // längste zusammenhängende Wortfolge, die ein Nervenname ist
  const gefunden = [];
  for (let i = 0; i < ws.length;) {
    let ende = 0;
    for (let j = ws.length; j > i; j--) {
      if (kontext.nerven.has(ws.slice(i, j).join(" "))) { ende = j; break; }
    }
    if (ende) { gefunden.push({ woerter: ws.slice(i, ende), key: kontext.nerven.get(ws.slice(i, ende).join(" ")) }); i = ende; } else i++;
  }
  return gefunden;
}

function begriffeInnervation(text, kontext) {
  const zeile = String(text);
  const ohneKlammer = zeile.replace(/\([^)]*\)/g, " ").replace(/\b(?:DC|WP)\b/g, " ");
  const alleSeg = segmente(zeile);
  const stuecke = ohneKlammer.split(/[;+]|\sund\s|,\s(?=\p{Lu}|selten\b)/u).map((s) => s.trim()).filter(Boolean);
  const oder = /\boder\b/i.test(ohneKlammer) ? "oder" : null;
  const ergebnis = [];
  const gesehen = new Set();
  let ohneEintrag = null; // „N. musculi quadrati femoris“: Hauptnerv der Karte, aber keine eigene Struktur
  for (const stueck of stuecke) {
    const ws = woerter(segmente(stueck).text, { fuellwoerter: false }).filter((w) => !FUELL.has(w) || w === "oder");
    const nervenWs = nervenAusSegment(ws.filter((w) => w !== "oder"), kontext);
    const optionalStueck = ws.some((w) => NERV_OPTIONAL.has(w) || OPTIONAL_MARKER.has(w));
    if (!nervenWs.length && !optionalStueck && /\bmusculi\b/.test(stueck)) ohneEintrag ??= stueck;
    for (const n of nervenWs) {
      const text2 = n.woerter.join(" ");
      if (gesehen.has(text2)) continue;
      gesehen.add(text2);
      const key = n.key;
      const struktur = kontext.nachKey.get(key);
      const istPlexus = text2.startsWith("plexus");
      const label = struktur ? struktur.latein : `N. ${text2}`;
      const aliase = (kontext.namenWoerter.get(key) ?? [n.woerter]).filter((w) => w.length);
      ergebnis.push(begriffObjekt(label, aliase, { pflicht: !(optionalStueck || istPlexus), art: "nerv", key }));
    }
  }
  if (ohneEintrag && ergebnis.length && !ergebnis.some((b) => b.pflicht)) ergebnis.unshift(begriffObjekt(ohneEintrag, [woerter(segmente(ohneEintrag).text)], { pflicht: true, art: "nerv" }));
  // Nur Plexus genannt (z. B. „Pl. sacralis oder Tibialis-Äste“): dann zählt der Plexus.
  if (!ergebnis.some((b) => b.pflicht) && ergebnis.length) {
    // Nur Plexus oder nur „laterale Äste der Rr. posteriores“: dann zählen genau diese (der erste Nerv, sonst der Plexus)
    const erster = ergebnis.find((b) => !b.key?.includes("Plexus")) ?? ergebnis[0];
    erster.pflicht = true;
    ergebnis.filter((b) => b.key?.includes("Plexus")).forEach((b) => { b.pflicht = true; });
  }
  if (!ergebnis.length) {
    // Rr. anteriores der Spinalnerven, laterale Äste … – allgemeine Wörter, die erste Gruppe zählt
    for (const stueck of teilstuecke(text)) {
      const ws = woerter(segmente(stueck).text);
      if (ws.length) { ergebnis.push(begriffObjekt(stueck.trim(), [ws], { pflicht: ergebnis.length === 0, art: "nerv" })); }
    }
  }
  if (oder) {
    const pflicht = ergebnis.filter((b) => b.pflicht);
    if (pflicht.length > 1) pflicht.forEach((b) => { b.gruppe = "oder"; });
  }
  if (alleSeg.menge.size) {
    ergebnis.push({ label: `Segmente ${[...alleSeg.menge].map(segName).join(", ")}`, alle: [], pflicht: false, segmente: alleSeg.menge, gruppe: null, art: "segment" });
  }
  return ergebnis;
}

function segName(seg) {
  return seg.replace(/^c/, "C").replace(/^th/, "Th").replace(/^l/, "L").replace(/^s/, "S");
}

// ---- Name

function begriffeName(struktur, kontext) {
  const key = schluessel(struktur);
  const eigene = kontext.namenWoerter.get(key) ?? [woerter(struktur.latein)];
  const latein = woerter(struktur.latein);
  const alle = aliasMitVarianten([latein, ...eigene.filter((w) => w.join(" ") !== latein.join(" "))], kontext);
  const b = begriffObjekt(struktur.latein + (struktur.deutsch ? ` (${struktur.deutsch})` : ""), alle, { pflicht: true, art: "name", key, gruppe_alias: gruppenAliase(key, kontext) });
  return [b];
}

/** Alle Wörter der Kartenzeile (auch in Klammern): was dort steht, ist nie „überzählig“ oder „verwechselt“. */
function kartenWoerter(struktur, feld, kontext) {
  const cacheKey = `${schluessel(struktur)}|${feld}|wörter`;
  if (kontext.begriffe.has(cacheKey)) return kontext.begriffe.get(cacheKey);
  const roh = feld === "name" ? "" : (kernWerte(struktur.kern)[feld] ?? "");
  const text = segmente(roh).text;
  const menge = new Set([...woerter(text), ...woerter(text.replace(/\([^)]*\)/g, " "))]); // „2. (3.) bis 5. Rippe“
  kontext.begriffe.set(cacheKey, menge);
  return menge;
}

/** Kernbegriffe einer Struktur für ein Feld (zwischengespeichert). */
export function kernbegriffe(struktur, feld, kontext) {
  const cacheKey = `${schluessel(struktur)}|${feld}`;
  if (kontext.begriffe.has(cacheKey)) return kontext.begriffe.get(cacheKey);
  let liste = [];
  const zeilen = [...(struktur.kern ?? []), ...(struktur.mehr ?? [])];
  const wert = (titel) => zeilen.map((z) => String(z).match(new RegExp(`^\\*\\*${titel}:\\*\\*\\s*(.*)$`))?.[1]).filter(Boolean);
  if (feld === "name") liste = begriffeName(struktur, kontext);
  else if (feld === "I") {
    const roh = kernWerte(struktur.kern).I;
    if (roh) liste = begriffeInnervation(roh, kontext);
  } else if (feld === "U" || feld === "A") {
    const abfrage = struktur.abfrage?.[feld];
    const roh = kernWerte(struktur.kern)[feld];
    if (abfrage?.length) {
      for (const id of abfrage) {
        const m = kontext.nachId.get(id);
        if (!m) continue;
        const key = schluessel(m);
        const aliase = (kontext.namenWoerter.get(key) ?? []).filter((w) => w.length);
        if (!liste.some((b) => b.key === key)) liste.push(begriffObjekt(m.latein, aliasMitVarianten(aliase, kontext), { art: "muskel", key, gruppe_alias: gruppenAliase(key, kontext) }));
      }
    } else if (roh) liste = begriffeAusText(roh, feld, kontext, struktur);
  } else if (feld === "funktion") {
    const roh = wert("Funktion").join(" ");
    if (roh) liste = begriffeFunktion(roh);
  } else if (feld === "klinik") {
    const roh = [...wert("Klinik"), ...wert("Ausfall"), ...wert("Lähmungsbild")].join(" ");
    if (roh) liste = begriffeKlinik(roh);
  }
  kontext.begriffe.set(cacheKey, liste);
  return liste;
}

// ---------------------------------------------------------------- Antwort

/** Antwort in Wörter des Wortschatzes übersetzen: Tippfehler, Abkürzungen, zerrissene Wörter („tuber ositas“). */
function antwortWoerter(antwort, kontext, segmenteAlsWoerter = false) {
  const seg = segmente(antwort);
  const roh = woerter(bindestrichAuffuellen(seg.text));
  const treffer = new Set();
  const exakt = new Set(); // Wörter, die genau so im Wortschatz stehen (kein Tippfehler-Raten): nur diese gelten als „überzählig“
  const unerkannt = [];
  const benutzt = new Array(roh.length).fill(false);
  const nurVon = new Map(); // erkanntes Wort → Wörter der Antwort, aus denen es geraten ist
  const nimm = (wort) => {
    const kandidaten = ABK[wort] ? [...ABK[wort], wort] : [wort];
    let gefunden = false;
    for (const k of kandidaten) {
      for (const w of istZahl(k) ? [k] : kontext.wortschatz.passende(k)) {
        treffer.add(w);
        gefunden = true;
        if (w === k) exakt.add(w);
        nurVon.set(w, [...(nurVon.get(w) ?? []), wort]);
      }
    }
    return gefunden;
  };
  // zerrissene Wörter zuerst (Paare und Tripel), nur wenn das Ergebnis ein ausreichend langes Wortschatz-Wort ist
  for (const laenge of [3, 2]) {
    for (let i = 0; i + laenge <= roh.length; i++) {
      if (benutzt.slice(i, i + laenge).every(Boolean)) continue;
      const teile = roh.slice(i, i + laenge);
      const verbunden = teile.join("");
      if (verbunden.length < 7 || teile.some((t) => t.length < 3 || istZahl(t))) continue; // „II“, „IV“, „L1“ gehören nie zu einem zerrissenen Wort
      const passend = kontext.wortschatz.passende(verbunden);
      // Hängt nur zusammen, wenn die Teile selbst keine Wörter sind (sonst „femoris medialis“ → falsch verbunden)
      if (passend.length && !roh.slice(i, i + laenge).every((w) => kontext.wortschatz.menge.has(w))) {
        passend.forEach((w) => treffer.add(w));
        for (let j = i; j < i + laenge; j++) benutzt[j] = true;
      }
    }
  }
  roh.forEach((wort, i) => {
    if (benutzt[i]) return;
    if (!nimm(wort)) unerkannt.push(wort);
  });
  if (segmenteAlsWoerter) seg.menge.forEach((x) => treffer.add(x)); // Namen wie „Procc. costales L1–L5“ enthalten Segmente
  return { treffer, exakt, segmente: seg.menge, unerkannt, roh, nurVon, falscheZahlen: new Set() };
}

/** Abdeckung eines Begriffs durch die Antwortwörter: bester Alias, Anteil 0…1, und ob er zählt. */
function abdeckung(begriff, a) {
  if (begriff.bewegung) {
    const hit = (begriff.id === "Rotation" && a.roh.some((w) => bewegungVon(w) === "Innenrotation")) || [...begriff.formen].some((f) => a.treffer.has(f) || a.roh.includes(f) || a.roh.some((w) => bewegungVon(w) === begriff.id));
    return { anteil: hit ? 1 : 0, treffer: hit };
  }
  if (begriff.art === "segment") {
    // optional: nur geprüft, wenn die Antwort Segmente nennt; zählt, wenn sie alle zur Karte passen
    if (!a.segmente.size) return { anteil: 0, treffer: false };
    const passt = [...a.segmente].every((s) => begriff.segmente.has(s));
    return { anteil: passt ? 1 : 0, treffer: passt };
  }
  let beste = 0;
  let trifft = false;
  let zahlFalsch = false;
  for (const alias of begriff.alle) {
    const dabei = alias.filter((w) => a.treffer.has(w)).length;
    const anteil = alias.length ? dabei / alias.length : 0;
    if (anteil > beste) beste = anteil;
    if (alias.some((w) => a.falscheZahlen.has(w))) zahlFalsch = true;
    else if (genug(alias, (w) => a.treffer.has(w))) trifft = true;
  }
  if (!trifft && zahlFalsch) return { anteil: Math.min(beste, 0.6), treffer: false, zahlFalsch };
  if (!trifft && begriff.gruppe_alias?.some((alias) => alias.every((w) => a.treffer.has(w)))) beste = Math.max(beste, 0.5);
  if (trifft && begriff.segmente.size) {
    // Segmentangabe gehört zum Begriff („Dornfortsätze C2–C6“): fehlt sie ganz, zählt der Begriff nur als Teil
    const alleDa = [...begriff.segmente].every((s) => a.segmente.has(s));
    if (!alleDa) return { anteil: Math.min(beste, 0.6), treffer: false, segmenteFalsch: a.segmente.size > 0 };
  }
  return { anteil: beste, treffer: trifft };
}

// ---------------------------------------------------------------- Verwechslung / Überzählig

function felderTitel(feld) {
  return { name: "zum Namen", U: "zum Ursprung", A: "zum Ansatz", I: "zur Innervation", funktion: "zur Funktion", klinik: "zur Klinik" }[feld] ?? feld;
}

/** Kandidaten außerhalb des geprüften Feldes: andere Felder derselben Struktur, dann Nachbarn (gleiche Region/Art). */
function fremdeBegriffe(struktur, feld, kontext) {
  const key = schluessel(struktur);
  const ergebnis = [];
  if (["U", "A", "I"].includes(feld) || feld === "name") {
    for (const anderes of ["U", "A", "I"]) {
      if (anderes === feld) continue;
      for (const b of kernbegriffe(struktur, anderes, kontext)) if (b.art !== "segment") ergebnis.push({ b, feld: anderes, key, nachbar: false });
    }
  }
  const nachbarn = kontext.nachRegion.get(`${struktur.typ}|${struktur.region ?? ""}`) ?? [];
  for (const nk of nachbarn) {
    if (nk === key) continue;
    const s = kontext.nachKey.get(nk);
    if (feld === "name") { for (const b of kernbegriffe(s, "name", kontext)) ergebnis.push({ b, feld: "name", key: nk, nachbar: true }); continue; }
    if (!["U", "A", "I"].includes(feld)) continue;
    for (const f of [feld, ...["U", "A", "I"].filter((x) => x !== feld)]) {
      for (const b of kernbegriffe(s, f, kontext)) if (b.art !== "segment") ergebnis.push({ b, feld: f, key: nk, nachbar: true });
    }
  }
  return ergebnis;
}

function strukturName(kontext, key) {
  const s = kontext.nachKey.get(key);
  return s ? s.latein : key;
}

/** Wörter der Antwort, die kein eigener Begriff (auch kein unerfüllter) erklärt, in Begriffe eines anderen Feldes oder
 *  einer Nachbarstruktur eingeordnet. */
function einordnen(struktur, feld, eigene, a, kontext) {
  const eigeneWoerter = new Set(kartenWoerter(struktur, feld, kontext));
  for (const b of eigene) for (const alias of b.alle) alias.forEach((w) => eigeneWoerter.add(w));
  // Was nur aus einem eigenen Wort geraten ist („ulnar“ → „ulnare“), gehört niemand anderem
  const uebrig = new Set([...a.treffer].filter((w) => !eigeneWoerter.has(w) && !a.nurVon.get(w)?.every((roh) => eigeneWoerter.has(roh))));
  const verwechselt = [];
  const ueberzaehlig = [];
  if (!uebrig.size) return { verwechselt, ueberzaehlig, erklaert: new Set(), fremd: new Set() };
  const erklaert = new Set();
  const gesehen = new Set();
  const fremd = new Set();
  for (const { b, feld: f, key, nachbar } of fremdeBegriffe(struktur, feld, kontext)) {
    if (!b.alle.length || !b.alle.some((alias) => alias.some((w) => uebrig.has(w)))) continue;
    if (!b.alle.some((alias) => genug(alias, (w) => a.treffer.has(w)) && alias.some((w) => uebrig.has(w)))) continue;
    // Eigene Begriffe haben Vorrang: fremder Begriff ist nur dann Verwechslung, wenn er auch nicht zum eigenen Feld passt
    if (b.alle.some((alias) => eigene.some((e) => e.alle.some((ea) => ea.join(" ") === alias.join(" "))))) continue;
    const basis = strukturName(kontext, key).replace(/,.*$/, "");
    const merk = `${basis}|${f}|${b.label}`;
    if (gesehen.has(merk)) continue;
    gesehen.add(merk);
    b.alle.forEach((alias) => alias.forEach((w) => { if (uebrig.has(w)) erklaert.add(w); }));
    const eigene_ = key === schluessel(struktur);
    const wo = f === "name" && nachbar ? `ist eine Nachbarstruktur (${struktur.region})` : eigene_ ? `gehört ${felderTitel(f)} dieser Struktur` : `gehört ${felderTitel(f)} von ${basis}`;
    b.alle.forEach((alias) => alias.forEach((w) => fremd.add(w)));
    verwechselt.push({ begriff: b.label, gehoertZu: { feld: f, struktur: eigene_ ? null : basis, nachbar }, hinweis: `${b.label} ${wo}.` });
  }
  // Gleicher Begriff bei mehreren Nachbarn: einmal melden (eigene Struktur zuerst), Rest als „u. a.“
  const eindeutig = new Map();
  for (const v of verwechselt.sort((x, y) => Number(x.gehoertZu.nachbar) - Number(y.gehoertZu.nachbar))) {
    const merk = `${v.begriff}|${v.gehoertZu.feld}`;
    if (!eindeutig.has(merk)) eindeutig.set(merk, { ...v, weitere: 0 });
    else eindeutig.get(merk).weitere++;
  }
  const gekuerzt = [...eindeutig.values()].map(({ weitere, ...v }) => (weitere ? { ...v, hinweis: v.hinweis.replace(/\.$/, ` (und ${weitere} weitere).`) } : v));
  return { verwechselt: gekuerzt, ueberzaehlig, erklaert, uebrig, fremd };
}

/** Fachwörter, die zu irgendeiner Struktur passen, aber zu nichts Eigenem oder Nachbarlichem: überzählig. */
function ueberzaehligeNamen(uebrig, erklaert, kontext, struktur) {
  const rest = [...uebrig].filter((w) => !erklaert.has(w));
  if (!rest.length) return [];
  const kandidaten = new Set();
  for (const w of rest) for (const key of kontext.wortIndex.get(w) ?? []) kandidaten.add(key);
  const ergebnis = [];
  const abgedeckt = new Set();
  const eigeneKey = schluessel(struktur);
  const fertig = [...kandidaten].map((key) => ({ key, aliase: kontext.namenWoerter.get(key) ?? [] }));
  fertig.sort((x, y) => Math.max(...y.aliase.map((a) => a.length), 0) - Math.max(...x.aliase.map((a) => a.length), 0));
  for (const { key, aliase } of fertig) {
    if (key === eigeneKey) continue;
    const alias = aliase.find((al) => al.length && genug(al, (w) => rest.includes(w) && !abgedeckt.has(w)));
    if (!alias) continue;
    alias.forEach((w) => abgedeckt.add(w));
    const s = kontext.nachKey.get(key);
    ergebnis.push({ begriff: s.latein, struktur: s.latein, hinweis: `${s.latein} gehört hier nicht dazu.` });
  }
  return ergebnis;
}

// ---------------------------------------------------------------- Ergebnis

/** Regel je Feld, wann `sicher` gilt (auch für die Dokumentation). */
export const SICHER_REGEL = {
  name: "der Name (Latein oder Deutsch, mit Tippfehlern) ist genannt; Gruppenname allein („Trapezius“) genügt nicht",
  U: "alle Pflichtbegriffe des Ursprungs, jeweils mit allen Wörtern (ab 5 Wörtern ¾); Segmentangaben müssen stimmen",
  A: "alle Pflichtbegriffe des Ansatzes, wie beim Ursprung",
  I: "der Nerv (bei „oder“ einer der Nerven); Plexus, Äste und Segmente sind optional, falsche Segmente werden gemeldet",
  funktion: "mindestens zwei Drittel (aufgerundet) der Hauptbewegungen der Zeile",
  klinik: "mindestens ein Kernbegriff (Leitsymptom/Diagnose); weitere zählen für den Anteil",
};

function sicherAus(feld, begriffe, treffer) {
  const pflicht = begriffe.filter((b) => b.pflicht);
  if (!pflicht.length) return false;
  const getroffenPflicht = pflicht.filter((b) => treffer.get(b));
  if (feld === "funktion") return getroffenPflicht.length >= Math.ceil((pflicht.length * 2) / 3);
  if (feld === "klinik") return getroffenPflicht.length >= 1;
  const gruppen = new Set(pflicht.filter((b) => b.gruppe).map((b) => b.gruppe));
  const einzel = pflicht.filter((b) => !b.gruppe);
  const gruppeOk = [...gruppen].every((g) => pflicht.some((b) => b.gruppe === g && treffer.get(b)));
  return einzel.every((b) => treffer.get(b)) && gruppeOk;
}

/** Bewertet eine freie Antwort zu einem Feld einer Struktur.
 *  `feld`: "name" | "U" | "A" | "I" | "funktion" | "klinik". `kontext`: `baueBewertungskontext(strukturen)`.
 *  Ergebnis: `getroffen`/`fehlt` (Pflichtbegriffe), `teilweise` (≥ ½ der Wörter, zählt nicht), `verwechselt`
 *  (mit Hinweis, wohin der Begriff gehört), `ueberzaehlig`, `sicher`, `anteil` (Kernbegriffe getroffen, 0…1). */
export function bewerteAntwort({ antwort, feld, struktur, kontext }) {
  const leer = { feld, getroffen: [], fehlt: [], teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher: false, anteil: 0 };
  if (!struktur || !kontext || !FELDER.includes(feld)) return leer;
  const begriffe = kernbegriffe(struktur, feld, kontext);
  const pflicht = begriffe.filter((b) => b.pflicht);
  const text = String(antwort ?? "").trim();
  if (!begriffe.length) return leer;
  if (!text) return { ...leer, fehlt: pflicht.map((b) => ({ begriff: b.label })) };
  for (const b of begriffe) for (const alias of b.alle) for (const w of alias) kontext.wortschatz.add(w);
  const gesagt = text.split(/\s+/).slice(0, 600).join(" ");
  const a = antwortWoerter(feld === "funktion" ? [bindestrichAuffuellen(gesagt), ...bewegungenAusSaetzen(gesagt)].join(" ") : gesagt, kontext, feld === "name");
  a.falscheZahlen = falscheReihen(a.roh, new Set([...kartenWoerter(struktur, feld, kontext), ...begriffe.flatMap((b) => b.alle.flat())].filter(istZahl)));
  const treffer = new Map();
  const getroffen = [];
  const fehlt = [];
  const teilweise = [];
  const ueberzaehlig = [];
  const gruppenTreffer = new Set();
  for (const b of begriffe) {
    const d = abdeckung(b, a);
    treffer.set(b, d.treffer);
    if (d.treffer) {
      getroffen.push({ begriff: b.label, pflicht: b.pflicht });
      if (b.gruppe) gruppenTreffer.add(b.gruppe);
    }
  }
  for (const b of begriffe) {
    if (treffer.get(b)) continue;
    const d = abdeckung(b, a);
    if (b.art === "segment") {
      if (a.segmente.size) ueberzaehlig.push({ begriff: [...a.segmente].map(segName).join(", "), hinweis: `Segmente stimmen nicht (Karte: ${[...b.segmente].map(segName).join(", ")}).` });
      continue;
    }
    if (!b.pflicht) continue;
    if (b.gruppe && gruppenTreffer.has(b.gruppe)) continue;
    if (d.anteil >= 0.5) teilweise.push({ begriff: b.label, anteil: Math.round(d.anteil * 100) / 100 });
    fehlt.push({ begriff: b.label, ...(d.segmenteFalsch ? { hinweis: "Segmente stimmen nicht" } : d.zahlFalsch ? { hinweis: "Zahlen stimmen nicht" } : {}) });
  }
  let verwechselt = [];
  if (feld !== "funktion" && feld !== "klinik") {
    const ein = einordnen(struktur, feld, begriffe, a, kontext);
    verwechselt = ein.verwechselt;
    // Überzählig nur für Fachwörter, die nicht zum eigenen Begriff gehören
    const eigeneWoerter = new Set(kartenWoerter(struktur, feld, kontext));
    for (const b of begriffe) for (const alias of b.alle) alias.forEach((w) => eigeneWoerter.add(w));
    const uebrig = new Set([...a.exakt].filter((w) => !eigeneWoerter.has(w)));
    ueberzaehlig.push(...ueberzaehligeNamen(uebrig, ein.erklaert ?? new Set(), kontext, struktur));
    // „Gluteus minimus“ trifft das Wort „gluteus“ des Gesuchten – das ist eine Verwechslung, kein Teiltreffer
    for (let i = teilweise.length - 1; i >= 0; i--) {
      const b = begriffe.find((x) => x.label === teilweise[i].begriff);
      const gesagt = (b?.alle ?? []).flat().filter((w) => a.treffer.has(w));
      if (ein.fremd?.size && gesagt.length && gesagt.every((w) => ein.fremd.has(w))) teilweise.splice(i, 1);
    }
  }
  // „Zweiköpfiger Oberarmmuskel“ enthält den Namen „Oberarmmuskel“, meint aber genau den Biceps
  if (feld === "name") {
    const key = schluessel(struktur), form = namensform(text), andere = kontext.namen.meint.get(form);
    // „Langer Kopf vom Bizeps“, „Thyroidea“: ganz genau ein Name der Struktur, auch wenn der Kartenname mehr Wörter hat
    if (kontext.namen.nachSchluessel.get(key)?.includes(form)) return { ...leer, getroffen: pflicht.map((b) => ({ begriff: b.label, pflicht: true })), sicher: true, anteil: 1 };
    const teil = struktur.teilnamen?.some((n) => namensform(n) === form); // „Epiglottis“ beim Larynx: gehört dazu, ist aber nicht der Name
    if (kontext.namen.ungenau.has(form)) return { ...leer, fehlt: pflicht.map((b) => ({ begriff: b.label })), ...(teil && { teilweise: pflicht.map((b) => ({ begriff: b.label, anteil: 0.5 })) }) };
    if (andere?.has(key) && !kontext.namen.nachSchluessel.get(key).includes(form)) { // Gruppe: „dreiköpfiger Wadenmuskel“ beim Gastrocnemius
      return { ...leer, fehlt: pflicht.map((b) => ({ begriff: b.label })), teilweise: pflicht.map((b) => ({ begriff: b.label, anteil: 0.5 })) };
    }
    if (!fehlt.length && andere && !andere.has(key)) {
      const latein = kontext.nachKey.get([...andere][0])?.latein ?? text;
      const name = andere.size > 1 ? latein.split(",")[0] : latein;
      return { ...leer, fehlt: pflicht.map((b) => ({ begriff: b.label })), verwechselt: [{ begriff: name, hinweis: `„${text}“ meint ${name}.` }] };
    }
  }
  // Was das Quiz als richtigen Nerv wertet, gilt auch hier: „Plexus sacralis“, „Nn. intercostales“ für die vorderen Äste
  if (feld === "I" && (fehlt.length || verwechselt.length) && verwechselt.every((v) => genannteNerven(v.begriff).length) && pruefeInnervation(text, kernWerte(struktur.kern).I ?? "")) {
    return { feld, getroffen: [...getroffen, { begriff: text, pflicht: true }], fehlt: [], teilweise: [], verwechselt: [], ueberzaehlig, unerkannt: [], rest: fehlt, sicher: true, anteil: 1 };
  }
  const gruppenAnzahl = new Set(pflicht.filter((b) => b.gruppe).map((b) => b.gruppe)).size;
  const zaehler = pflicht.filter((b) => !b.gruppe).length + gruppenAnzahl;
  const getroffenGewertet = pflicht.filter((b) => !b.gruppe && treffer.get(b)).length + [...gruppenTreffer].length;
  const anteil = zaehler ? Math.min(1, getroffenGewertet / zaehler) : 0;
  return {
    feld, getroffen, fehlt, teilweise, verwechselt, ueberzaehlig,
    unerkannt: a.unerkannt.filter((w) => !bewegungVon(w) && !GELENKE[w]),
    sicher: sicherAus(feld, begriffe, treffer) && verwechselt.length === 0,
    anteil,
  };
}
