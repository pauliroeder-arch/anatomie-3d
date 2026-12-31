// Übung „Kennmuskeln“: Nervenwurzel → Kennmuskel → Reflex. Daten mit Quellen und reine Logik, ohne DOM; Ablauf in kennmuskelblatt.js.
// Die Tabelle steht so in DocCheck Flexikon „Kennmuskel“ (haupt, auch) und Wikipedia „Kennmuskel“, nach Trepel (haupt, dazu). Nennt nur
// Wikipedia einen Muskel als Kennmuskel, gilt er ebenso, und der Hinweis sagt es. Die Reflexe stehen auf ihren DocCheck-Seiten.
import { schluessel } from "./pruefen.js";

export const RUNDE = 5;
const doccheck = (titel, pfad = encodeURIComponent(titel)) => ({ titel: `DocCheck Flexikon: ${titel}`, url: `https://flexikon.doccheck.com/de/${pfad}` });
const TABELLE = doccheck("Kennmuskel");
const WIKIPEDIA = { titel: "Wikipedia: Kennmuskel", url: "https://de.wikipedia.org/wiki/Kennmuskel" };

const DELTA = ["deltoideus-clavicularis-r", "deltoideus-acromialis-r", "deltoideus-spinalis-r"];
const BIZEPS = ["biceps-brachii-caput-longum-r", "biceps-brachii-caput-breve-r"];
const TRIZEPS = ["triceps-brachii-caput-longum-r", "triceps-brachii-caput-laterale-r", "triceps-brachii-caput-mediale-r"];
const KLEINFINGER = ["abductor-digiti-minimi-manus-r", "flexor-digiti-minimi-brevis-manus-r", "opponens-digiti-minimi-manus-r"];
const INTEROSSEI = ["interossei-palmares-r", "interossei-dorsales-manus-r"];
const ILIOPSOAS = ["psoas-major-r", "iliacus-r"];
const QUADRIZEPS = ["rectus-femoris-r", "vastus-medialis-r", "vastus-lateralis-r", "vastus-intermedius-r"];
const ADDUKTOREN = ["adductor-longus-r", "adductor-brevis-r", "adductor-magnus-r"];
const SPEICHENSTRECKER = ["extensor-carpi-radialis-longus-r", "extensor-carpi-radialis-brevis-r"];
const DAUMENSTRECKER = ["extensor-pollicis-brevis-r", "extensor-pollicis-longus-r"];
const BEINBIZEPS = ["biceps-femoris-caput-longum-r", "biceps-femoris-caput-breve-r"];
const TRAPEZIUS = ["trapezius-descendens-r", "trapezius-transversa-r", "trapezius-ascendens-r"];

/** `name`: der Kennmuskel nach DocCheck, `haupt` seine IDs. `dazu`: Kennmuskeln, die nur Wikipedia nennt (zählen als richtig).
 *  `auch`: „weitere Kennmuskeln“ nach DocCheck (kein Fehler, aber nicht gesucht). `reflexe`: Kennreflexe, die auch geübt werden. */
export const WURZELN = [
  { id: "C3/C4", teil: "Arm", name: "Diaphragma", segmente: "C3–C5", haupt: ["diaphragma"], auch: [...TRAPEZIUS, "levator-scapulae-r", ...DELTA, "supinator-r", "opponens-pollicis-r"], reflexe: [], quellen: [TABELLE] },
  { id: "C5", teil: "Arm", name: "M. deltoideus", segmente: "C4–C5", haupt: DELTA, auch: [...BIZEPS, "diaphragma", "levator-scapulae-r", "brachioradialis-r", "supinator-r", "opponens-pollicis-r"], reflexe: ["BSR", "RPR"], quellen: [TABELLE, WIKIPEDIA] },
  { id: "C6", teil: "Arm", name: "M. biceps brachii", segmente: "C5–C6", haupt: BIZEPS, dazu: ["brachioradialis-r"], auch: ["pronator-teres-r", ...SPEICHENSTRECKER, ...DAUMENSTRECKER, "opponens-pollicis-r"], reflexe: ["BSR", "RPR"], hinweis: "Wikipedia nennt auch den M. brachioradialis.", quellen: [TABELLE, WIKIPEDIA] },
  { id: "C7", teil: "Arm", name: "M. triceps brachii", segmente: "C7–C8", haupt: TRIZEPS, dazu: ["pronator-teres-r"], auch: [...SPEICHENSTRECKER, ...DAUMENSTRECKER, "abductor-pollicis-longus-r", "abductor-pollicis-brevis-r", "adductor-pollicis-r"], reflexe: ["TSR"], hinweis: "Wikipedia nennt auch den M. pronator teres.", quellen: [TABELLE, WIKIPEDIA] },
  { id: "C8", teil: "Arm", name: "Kleinfingerballen", segmente: "C8–Th1", haupt: KLEINFINGER, dazu: INTEROSSEI, auch: [...TRIZEPS, "abductor-pollicis-longus-r", "abductor-pollicis-brevis-r", "adductor-pollicis-r", "flexor-pollicis-longus-r"], reflexe: ["TSR"], hinweis: "Wikipedia nennt auch die Mm. interossei.", quellen: [TABELLE, WIKIPEDIA] },
  { id: "L2", teil: "Bein", name: "M. iliopsoas", segmente: "L1–L4", haupt: ILIOPSOAS, auch: [...QUADRIZEPS, ...ADDUKTOREN], reflexe: ["PSR", "ADR"], hinweis: "Der M. iliopsoas ist auch der Kennmuskel für L1.", quellen: [TABELLE] },
  { id: "L3", teil: "Bein", name: "M. quadriceps femoris", segmente: "L2–L4", haupt: QUADRIZEPS, auch: [...ILIOPSOAS, ...ADDUKTOREN, "gluteus-medius-r"], reflexe: ["PSR", "ADR"], quellen: [TABELLE] },
  { id: "L4", teil: "Bein", name: "M. tibialis anterior", segmente: "L4–L5", haupt: ["tibialis-anterior-r"], dazu: ["vastus-medialis-r", "vastus-lateralis-r"], auch: [...ILIOPSOAS, "rectus-femoris-r", "vastus-intermedius-r", ...ADDUKTOREN, "gluteus-medius-r", "tibialis-posterior-r"], reflexe: ["PSR", "ADR", "TPR"], hinweis: "Wikipedia nennt für L4 die Mm. vastus medialis und lateralis und führt den M. tibialis anterior bei L5. Der Tibialis-posterior-Reflex steht in der DocCheck-Tabelle auch bei L4, seine eigene Seite nennt L5 und S1.", quellen: [TABELLE, WIKIPEDIA] },
  { id: "L5", teil: "Bein", name: "M. extensor hallucis longus", segmente: "", haupt: ["extensor-hallucis-longus-r"], dazu: ["tibialis-anterior-r", "tibialis-posterior-r"], auch: ["gluteus-maximus-r", ...BEINBIZEPS, "soleus-r", "gluteus-medius-r"], reflexe: ["TPR", "ASR"], hinweis: "Wikipedia nennt auch die Mm. tibialis anterior und posterior.", quellen: [TABELLE, WIKIPEDIA] },
  { id: "S1", teil: "Bein", name: "M. gastrocnemius", segmente: "S1–S2", haupt: ["gastrocnemius-r"], dazu: ["soleus-r"], auch: ["gluteus-maximus-r", ...BEINBIZEPS], reflexe: ["ASR"], hinweis: "Wikipedia nennt den ganzen M. triceps surae, also auch den M. soleus.", quellen: [TABELLE, WIKIPEDIA] },
];

/** `muskel`: wer antwortet, `ziele` seine IDs; `segmente` wie auf der Seite des Reflexes. */
export const REFLEXE = [
  { id: "BSR", teil: "Arm", name: "Bizepssehnenreflex", muskel: "M. biceps brachii", ziele: BIZEPS, nerv: "N. musculocutaneus", segmente: "C5–C6", ausloesen: "Schlag auf die Bizepssehne in der Ellenbeuge, der Unterarm ist leicht angewinkelt.", antwort: "Beugung im Ellenbogengelenk", quellen: [doccheck("Bizepssehnenreflex")] },
  { id: "RPR", teil: "Arm", name: "Radiusperiostreflex", muskel: "M. brachioradialis", ziele: ["brachioradialis-r"], nerv: "N. radialis", segmente: "C5–C6", ausloesen: "Schlag auf die distale Radiuskante oberhalb des Daumens.", antwort: "leichte Beugung im Ellenbogengelenk", quellen: [doccheck("Radiusperiostreflex", "Brachioradialisreflex")] },
  { id: "TSR", teil: "Arm", name: "Trizepssehnenreflex", muskel: "M. triceps brachii", ziele: TRIZEPS, nerv: "N. radialis", segmente: "C7–C8", ausloesen: "Schlag auf die Trizepssehne kurz oberhalb des Olekranons.", antwort: "Streckung im Ellenbogengelenk", quellen: [doccheck("Trizepssehnenreflex")] },
  { id: "PSR", teil: "Bein", name: "Patellarsehnenreflex", muskel: "M. quadriceps femoris", ziele: QUADRIZEPS, nerv: "N. femoralis", segmente: "L2–L4", ausloesen: "Schlag auf die Patellarsehne unterhalb der Kniescheibe, am besten im Sitzen.", antwort: "Streckung im Kniegelenk", quellen: [doccheck("Patellarsehnenreflex")] },
  { id: "ADR", teil: "Bein", name: "Adduktorenreflex", muskel: "Adduktoren", ziele: ADDUKTOREN, nerv: "N. obturatorius", segmente: "L2–L4", ausloesen: "Finger auf das distale Drittel der Oberschenkelinnenseite legen, Schlag auf die Finger.", antwort: "Kontraktion der Adduktoren", quellen: [doccheck("Adduktorenreflex")] },
  { id: "TPR", teil: "Bein", name: "Tibialis-posterior-Reflex", muskel: "M. tibialis posterior", ziele: ["tibialis-posterior-r"], nerv: "N. tibialis", segmente: "L5–S1", ausloesen: "Schlag auf die Sehne unterhalb des Innenknöchels.", antwort: "Hebung des medialen Fußrands (Supination)", quellen: [doccheck("Tibialis-posterior-Reflex")] },
  { id: "ASR", teil: "Bein", name: "Achillessehnenreflex", muskel: "M. triceps surae", ziele: ["gastrocnemius-r", "soleus-r"], nerv: "N. tibialis", segmente: "L5–S2", ausloesen: "Schlag auf die Achillessehne oberhalb des Fersenbeins, der Fuß ist nach dorsal extendiert.", antwort: "Plantarflexion im Sprunggelenk", quellen: [doccheck("Achillessehnenreflex")] },
];
const SEGMENTE = ["C5–C6", "C7–C8", "L2–L4", "L5–S1", "L5–S2"];
const VERWANDT = [["L5–S1", "L5–S2"]]; // zu ähnlich, um beide anzubieten

const reflexVon = (id) => REFLEXE.find((r) => r.id === id);
/** Reflexe einer Wurzel, ausgeschrieben: „Bizepssehnenreflex, Radiusperiostreflex“; leer, wo es keinen gibt. */
export const reflexText = (wurzel) => wurzel.reflexe.map((id) => reflexVon(id).name).join(", ");

/** Alles, was die Übung fragen kann: [{ schluessel, art: "wurzel" | "reflex", eintrag, teil, ids }]; nur, was es im Modell gibt. */
export function vorratAus(strukturen) {
  const da = new Set(strukturen.map((s) => s.id));
  return [
    ...WURZELN.map((w) => ({ schluessel: `kennmuskel:${w.id}`, art: "wurzel", eintrag: w, teil: w.teil, ids: w.haupt })),
    ...REFLEXE.map((r) => ({ schluessel: `reflex:${r.id}`, art: "reflex", eintrag: r, teil: r.teil, ids: r.ziele })),
  ].filter((e) => e.ids.every((id) => da.has(id)));
}

/** Kapitel für „Quiz und Üben“: alle, dann Arm und Bein. */
export function kapitelKennmuskeln(vorrat) {
  if (!vorrat.length) return [];
  const kapitel = (id, titel, liste) => ({ id: `kennmuskeln|${id}`, region: titel, titel: `Kennmuskeln ${titel}`, schluessel: liste.map((e) => e.schluessel) });
  return [kapitel("alle", "Arm und Bein", vorrat), ...["Arm", "Bein"].map((teil) => kapitel(teil, teil, vorrat.filter((e) => e.teil === teil)))].filter((k) => k.schluessel.length);
}

const mische = (liste, zufall) => {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Wurzeln, die zu keiner anderen Antwort passen: Der Muskel gehört dort weder zu den Kennmuskeln noch zu den weiteren. */
function fremdeWurzeln(w) {
  const gehoert = (x) => [...x.haupt, ...(x.dazu ?? []), ...x.auch].some((id) => w.haupt.includes(id));
  return WURZELN.filter((x) => x !== w && !gehoert(x)).map((x) => x.id);
}

/** Eine Frage: `{ art: "zeigen", frage, ziele: Set, auch: Set }` oder `{ art: "wahl", frage, wahl: [Texte], richtig }`.
 *  Das Zwerchfell liegt hinter den Rippen und wird nie zum Antippen gefragt. */
export function fragenArt(eintrag, zufall, nachId) {
  const schluesselVon = (ids) => new Set(ids.map((id) => nachId.get(id)).filter(Boolean).map(schluessel));
  const e = eintrag.eintrag;
  const wahl = zufall() < 0.5;
  if (eintrag.art === "wurzel") {
    if (wahl || e.haupt.includes("diaphragma")) {
      const andere = mische(fremdeWurzeln(e), zufall).slice(0, 3);
      const reihe = WURZELN.map((w) => w.id).filter((id) => id === e.id || andere.includes(id));
      const satz = e.name === "Kleinfingerballen" ? "Für welche Nervenwurzel stehen die Muskeln des Kleinfingerballens?" : `Für welche Nervenwurzel steht ${e.name === "Diaphragma" ? "das Zwerchfell" : `der ${e.name}`}?`;
      return { art: "wahl", frage: satz, wahl: reihe, richtig: e.id };
    }
    return { art: "zeigen", frage: `Tippe auf den Kennmuskel für ${e.id}.`, ziele: schluesselVon([...e.haupt, ...(e.dazu ?? [])]), auch: schluesselVon(e.auch) };
  }
  if (wahl) {
    const passt = (s) => s === e.segmente || !VERWANDT.some((paar) => paar.includes(s) && paar.includes(e.segmente));
    return { art: "wahl", frage: `${e.name}: Welche Segmente prüfst du?`, wahl: SEGMENTE.filter(passt).filter((s) => e.segmente === "L5–S2" || s !== "L5–S2"), richtig: e.segmente };
  }
  return { art: "zeigen", frage: `${e.name}: Tippe auf den Muskel, der antwortet.`, ziele: schluesselVon(e.ziele), auch: new Set() };
}

/** Kurze Zeilen für die Auflösung: [{ titel, text }]. */
export function aufloesung({ art, eintrag: e }) {
  if (art === "wurzel") {
    const reflexe = reflexText(e);
    return [{ titel: "Kennmuskel", text: e.segmente ? `${e.name} (${e.segmente})` : e.name }, ...(reflexe ? [{ titel: "Reflex", text: reflexe }] : [])];
  }
  return [{ titel: "Segmente", text: e.segmente }, { titel: "Muskel", text: e.muskel }, { titel: "Nerv", text: e.nerv }, { titel: "Auslösen", text: e.ausloesen }, { titel: "Antwort", text: e.antwort }];
}

/** Für die Muskelkarte: „C6 (Bizepssehnenreflex)“; null, wenn der Muskel kein Kennmuskel ist. Links wie rechts. */
export function kennzeileVon(id) {
  const rechts = String(id).replace(/-l$/, "-r");
  const teile = WURZELN.filter((w) => w.haupt.includes(rechts)).map((w) => w.id === "L2" ? "L1 und L2" : w.id);
  const reflexe = REFLEXE.filter((r) => r.ziele.includes(rechts)).map((r) => `${r.name}, ${r.segmente}`);
  return teile.length || reflexe.length ? { wurzeln: teile, reflexe } : null;
}
