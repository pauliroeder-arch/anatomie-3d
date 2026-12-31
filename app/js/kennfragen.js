// Mündliche Prüfung: „Nennen Sie den Kennmuskel für C6.“, danach der Reflex dazu. Daten und Quellen in kennmuskeln.js, gewertet wird
// nach Wortstämmen wie bei den Wirbelmerkmalen: Bei zwei erlaubten Tippfehlern wäre der Trizepssehnenreflex sonst auch der Bizepssehnenreflex.
import { REFLEXE, WURZELN } from "./kennmuskeln.js";
import { schluessel } from "./pruefen.js";

const REGIONEN = {
  Arm: ["Schultergelenkmuskeln", "Oberarmmuskeln", "Unterarmmuskeln (Flexoren)", "Unterarmmuskeln (Extensoren)", "Handmuskeln", "Schultergürtel", "Oberarm", "Unterarm", "Hand"],
  Bein: ["Hüft- und Gesäßmuskeln", "Adduktoren", "Kniegelenkmuskeln", "Sprunggelenkmuskeln (Unterschenkel)", "Kurze Fußmuskeln", "Becken", "Femur", "Knie", "Unterschenkel", "Fuß"],
};
const VON_VORN = [-0.45, 0.1, 1];
const VON_HINTEN = [-0.6, 0.1, -1];
const HINTEN = new Set(["C7", "S1"]);

/** `woerter` wie in wirbelfragen.js: Möglichkeiten; jede ist eine Liste von Gruppen, aus jeder Gruppe muss ein Stamm vorkommen. */
const MUSKELN = {
  "M. deltoideus": [[["deltoid", "deltamuskel", "delta"]]],
  "M. biceps brachii": [[["biceps", "bizeps"]], [["zweikoepfig"], ["arm", "oberarm"]]],
  "M. brachioradialis": [[["brachioradial"]]],
  "M. triceps brachii": [[["triceps", "trizeps"]], [["dreikoepfig"], ["arm", "oberarm"]]],
  "M. pronator teres": [[["pronator"], ["teres"]]],
  "Kleinfingerballen": [[["kleinfingerballen", "hypothenar"]], [["abductor", "abduktor", "opponens", "flexor"], ["digiti"], ["minimi"]], [["kleinfinger"], ["muskel", "ballen"]]],
  "Mm. interossei": [[["interosse"]]],
  "M. iliopsoas": [[["iliopsoas", "psoas", "iliacus"]]],
  "M. quadriceps femoris": [[["quadriceps", "quadrizeps"]]],
  "M. tibialis anterior": [[["tibialis"], ["anterior"]]],
  "M. tibialis posterior": [[["tibialis"], ["posterior"]]],
  "M. vastus medialis": [[["vastus", "vasti"], ["medialis"]]],
  "M. vastus lateralis": [[["vastus", "vasti"], ["lateralis"]]],
  "M. extensor hallucis longus": [[["extensor", "strecker"], ["hallucis"], ["longus"]], [["langer", "lange"], ["grosszehenstrecker"]]],
  "M. gastrocnemius": [[["gastrocnem", "gastroknem"]], [["triceps", "trizeps"], ["sura"]]],
  "M. soleus": [[["soleus"]]],
};
// „Weitere Kennmuskeln“ der Tabelle, die in der Umgangssprache anders heißen; die übrigen erkennt ihr lateinischer Name.
const GRUPPEN = [[/^adductor-(longus|brevis|magnus)/, "Adduktoren"], [/^(rectus-femoris|vastus)/, "M. quadriceps femoris"], [/^(psoas-major|iliacus)/, "M. iliopsoas"]];
const AUCH = {
  "M. quadriceps femoris": [[["quadriceps", "quadrizeps"]], [["rectus"], ["femoris"]], [["vastus", "vasti"]]],
  Diaphragma: [[["diaphragma", "zwerchfell"]]],
  "M. trapezius": [[["trapez"]]],
  "M. biceps femoris": [[["biceps", "bizeps"], ["femoris"]], [["ischiokrural", "ischiocrural"]]],
  Adduktoren: [[["adduktoren", "adductoren", "adduktorengruppe"]], [["adductor", "adduktor"], ["longus", "brevis", "magnus"]]],
  "M. gluteus medius": [[["glute", "glutae"], ["medius"]]],
  "M. gluteus maximus": [[["glute", "glutae"], ["maximus"]]],
};
const REFLEXWORTE = {
  BSR: [[["bsr", "bizepssehn", "bicepssehn", "bizepsreflex", "bicepsreflex"]], [["bizeps", "biceps"], ["reflex"]]],
  RPR: [[["rpr", "radiusperiost", "brachioradialisreflex", "radiusreflex"]], [["brachioradialis"], ["reflex"]]],
  TSR: [[["tsr", "trizepssehn", "tricepssehn", "trizepsreflex", "tricepsreflex"]], [["trizeps", "triceps"], ["reflex"]]],
  PSR: [[["psr", "patellarsehn", "patellasehn", "patellarreflex", "patellareflex", "kniesehn", "quadrizepsreflex", "quadricepsreflex"]]],
  ADR: [[["adr", "adduktorenreflex", "adductorenreflex"]], [["adduktor", "adductor"], ["reflex"]]],
  TPR: [[["tpr"]], [["tibialis"], ["posterior"]]],
  ASR: [[["asr", "achillessehn", "achillesreflex"]], [["triceps", "trizeps"], ["reflex"]]],
};

// Weitere Kennreflexe aus der DocCheck-Tabelle: Die Übung fragt sie nicht, in der Prüfung sind sie richtig.
const PTR = { name: "Pronator-teres-Reflex", ids: ["pronator-teres-r"], woerter: [[["ptr"]], [["pronator"], ["teres", "reflex"]]] };
const TROEMNER = { name: "Trömner-Reflex", ids: [], woerter: [[["troemner", "tromner", "troemmner"]]] };
const WEITERE = {
  C6: [PTR],
  C7: [TROEMNER, PTR],
  C8: [TROEMNER, { name: "Flexor-pollicis-longus-Reflex", ids: ["flexor-pollicis-longus-r"], woerter: [[["fplr"]], [["flexor"], ["pollicis"]]] }],
  L2: [{ name: "Kremasterreflex", ids: [], woerter: [[["kremaster", "cremaster"]]] }],
};

/** Kennmuskeln einer Wurzel, einzeln benannt: zuerst der nach DocCheck, dann die, die nur Wikipedia nennt. */
function muskelnVon(w, nachId) {
  const dazu = new Map();
  for (const id of w.dazu ?? []) {
    const name = /^interossei/.test(id) ? "Mm. interossei" : nachId.get(id).latein;
    dazu.set(name, [...(dazu.get(name) ?? []), id]);
  }
  return [[w.name, w.haupt], ...dazu].map(([name, ids]) => ({ name, ids, woerter: MUSKELN[name] }));
}

/** Muskeln, die auch zur Wurzel gehören, aber nicht der gesuchte sind: Darauf fragt die Prüfung nach. */
function auchVon(w, nachId) {
  const namen = new Map();
  for (const id of w.auch) {
    const s = nachId.get(id);
    if (!s) continue;
    const name = GRUPPEN.find(([muster]) => muster.test(id))?.[1] ?? s.latein.split(",")[0];
    namen.set(name, [...(namen.get(name) ?? []), id]);
  }
  const stamm = (wort) => [...new Set([wort, wort.replace("ductor", "duktor")])];
  return [...namen].map(([name, ids]) => ({ name, ids, woerter: AUCH[name] ?? MUSKELN[name] ?? [name.toLowerCase().replace(/^mm?\. /, "").split(" ").map(stamm)] }));
}

/** Gespräch zu einer Wurzel; null ohne Reflex (Zwerchfell) oder wenn im Modell etwas fehlt. */
export function kennGespraech(w, strukturen, nachId) {
  const alle = [...w.haupt, ...(w.dazu ?? [])];
  if (!w.reflexe.length || alle.some((id) => !nachId.has(id))) return null;
  const sicht = strukturen.filter((s) => (s.typ === "muskel" || s.typ === "knochen") && REGIONEN[w.teil].includes(s.region) && !s.id.endsWith("-l")).map((s) => s.id);
  const schritt = { art: "liste", wertung: "merkmale", benannt: true, mindestens: 1, sekunden: 20, ebenen: ["knochen", "muskeln"], sicht, rahmen: sicht, blick: HINTEN.has(w.id) ? VON_HINTEN : VON_VORN };
  return {
    key: `raum:kenn-${w.id}`,
    struktur: { id: `kenn-${w.id}`, typ: "raum", alsTyp: "muskel", latein: `Nervenwurzel ${w.id}`, deutsch: "", region: nachId.get(w.haupt[0]).region, kern: [], mehr: [], quellen: w.quellen },
    schritte: [
      { ...schritt, id: "kennmuskel", feld: "kennmuskel", erwartet: muskelnVon(w, nachId), auch: { zu: w.id, muskeln: auchVon(w, nachId) }, notiz: w.hinweis, frage: `Nennen Sie den Kennmuskel für ${w.id}.` },
      { ...schritt, id: "reflex", feld: "reflex", erwartet: [...REFLEXE.filter((r) => w.reflexe.includes(r.id)).map((r) => ({ name: r.name, ids: r.ziele, woerter: REFLEXWORTE[r.id] })), ...(WEITERE[w.id] ?? [])], frage: `Welchen Reflex prüfen Sie bei Verdacht auf eine Schädigung von ${w.id}?` },
    ],
  };
}

/** Eines der Gespräche, deren Kennmuskeln zum Stoff gehören (`erlaubt`: Set der Schlüssel, null = alles): [] oder [Gespräch]. */
export function kennGespraeche(strukturen, erlaubt = null, zufall = Math.random) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  const da = WURZELN.filter((w) => w.reflexe.length && w.haupt.every((id) => nachId.has(id) && (!erlaubt || erlaubt.has(schluessel(nachId.get(id))))));
  return da.length ? [kennGespraech(da[Math.floor(zufall() * da.length)], strukturen, nachId)].filter(Boolean) : [];
}
