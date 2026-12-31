// Mündliche Prüfung über die Wirbelsäule: „Aus welchem Abschnitt stammt dieser Wirbel? Woran erkennen Sie das?“, danach Bänder
// oder Bewegungssegment. Rein, ohne DOM. Merkmale nach DocCheck (Hals-, Brust-, Lendenwirbelsäule, Wirbelsäule) und Wikipedia
// (Brustwirbel). Gefragt wird nur nach dem Abschnitt: Benachbarte Wirbel ähneln sich zu stark für die genaue Nummer.
import { damerau } from "./suche.js";
import { normalisiere } from "./text.js";
import { schluessel } from "./pruefen.js";

// ---------- Freie Antworten lesen ----------

/** Beginnt das Wort mit dem Stamm (bei langen auch mit einem Tippfehler)? */
export const beginnt = (wort, stamm) => wort.startsWith(stamm) || (stamm.length >= 7 && damerau(wort.slice(0, stamm.length), stamm) <= 1);
export const KEIN = /^(kein(e|en|em|er|es)?|nicht|ohne)$/;

const STAEMME = { hals: ["hals", "hws", "hwk", "cervic", "zervik"], brust: ["brust", "bws", "bwk", "thora"], lende: ["lende", "lws", "lwk", "lumba"], kreuz: ["kreuzb", "sakral", "sacral", "sacrum", "steiss"] };

/** Genannte Abschnitte, ohne verneinte („nicht Hals“) und zurückgenommene („Brust, nein, Lende“). */
export function genannteAbschnitte(antwort) {
  const da = new Set();
  const w = normalisiere(antwort).split(" ");
  w.forEach((wort, i) => {
    if (wort === "nein") da.clear();
    const id = Object.keys(STAEMME).find((k) => STAEMME[k].some((s) => beginnt(wort, s)));
    if (id && !KEIN.test(w[i - 1]) && !KEIN.test(w[i - 2])) da.add(id);
  });
  return [...da];
}

/** Ergebnis wie bei `bewerteListe`: `noetig` = so viele genügen. */
export const ergebnis = (getroffen, fehlt, noetig) => {
  const sicher = getroffen.length >= noetig;
  return {
    getroffen: getroffen.map((e) => ({ begriff: e.name, pflicht: true })), fehlt: sicher ? [] : fehlt.map((e) => ({ begriff: e.name })),
    teilweise: [], verwechselt: [], ueberzaehlig: [], unerkannt: [], sicher,
    rest: sicher ? fehlt.map((e) => ({ begriff: e.name })) : [], anteil: Math.min(1, getroffen.length / noetig),
  };
};

/** Ergebnis wie bei `bewerteListe`. Richtig nur, wenn genau dieser eine Abschnitt genannt ist: Aufzählen zählt nicht. */
export function bewerteAbschnitt({ antwort, erwartet }) {
  const genannt = genannteAbschnitte(antwort);
  const sicher = genannt.length === 1 && genannt[0] === erwartet[0].abschnitt;
  return ergebnis(sicher ? erwartet : [], sicher ? [] : erwartet, 1);
}

/** Merkmale in freier Rede: `woerter` = Möglichkeiten; jede ist eine Liste von Gruppen, aus jeder Gruppe muss ein Stamm vorkommen,
 *  alle im selben Satzteil. Die Reihenfolge ist gleich („dreieckiges Wirbelloch“, „das Wirbelloch ist dreieckig“). */
export function bewerteMerkmale({ antwort, erwartet, mindestens }) {
  const teile = String(antwort ?? "").split(/[,.;!?\n]+/).map((x) => normalisiere(x).split(" "));
  const hat = (w, gruppe) => w.some((x, i) => gruppe.some((s) => beginnt(x, s)) && !KEIN.test(w[i - 1]));
  const da = (e) => e.woerter.some((gruppen) => teile.some((w) => gruppen.every((gruppe) => hat(w, gruppe))));
  return ergebnis(erwartet.filter(da), erwartet.filter((e) => !da(e)), mindestens);
}

// ---------- Die drei Abschnitte ----------

const DORN = ["dornforts", "spinos"];
const LOCH = ["wirbelloch", "foramen", "loch", "vertebral"];
const nummern = (vorn, von, bis) => Array.from({ length: bis - von + 1 }, (_, i) => `vertebra-${vorn}${von + i}`);
const seite = (titel, url) => ({ titel, url });
const WIRBELSAEULE = seite("DocCheck Flexikon: Wirbelsäule", "https://flexikon.doccheck.com/de/Wirbels%C3%A4ule");

/** `wirbel`: typische des Abschnitts, an denen man die Merkmale im Modell sieht; einer davon wird gezeigt. Nicht dabei: Atlas, Axis,
 *  C7 und Übergänge, Th8 (Bogen im Modell löchrig) und L2 (Körper eingedellt). */
export const ABSCHNITTE = [
  {
    id: "hals", latein: "Halswirbel", deutsch: "Halswirbelsäule, HWS", wirbel: nummern("c", 3, 6), alle: nummern("c", 1, 7), notiz: "Die Spaltung am Proc. spinosus ist im Modell kaum zu sehen.",
    merkmale: [
      { name: "Foramina transversaria (Löcher in den Querfortsätzen)", woerter: [[["transversari"]], [["querfortsa", "querfortsae"], ["loch", "loecher"]]] },
      { name: "Proc. spinosus an der Spitze gespalten", woerter: [[DORN, ["gespalten", "gabel", "gegabel", "zweigeteil", "geteil", "zweigespalten"]]] },
      { name: "Foramen vertebrale groß und dreieckig", woerter: [[LOCH, ["dreieck"]], [["wirbelloch", "vertebral"], ["gross"]]] },
      { name: "Querfortsätze mit Tuberculum anterius und posterius", woerter: [[["tubercul", "hoecker"], ["anteri", "posteri", "vorder", "hinter", "querforts"]]] },
    ],
    quellen: [seite("DocCheck Flexikon: Halswirbelsäule", "https://flexikon.doccheck.com/de/Halswirbels%C3%A4ule"), WIRBELSAEULE],
  },
  {
    id: "brust", latein: "Brustwirbel", deutsch: "Brustwirbelsäule, BWS", wirbel: nummern("th", 5, 7), alle: nummern("th", 4, 9),
    merkmale: [
      { name: "Gelenkflächen für die Rippen (Foveae costales)", woerter: [[["rippe"], ["gelenk", "flaech", "kontakt", "fovea", "facies"]], [["rippengelenk"]], [["fovea", "facies", "gelenkfl"], ["costal", "kostal"]]] },
      { name: "Foramen vertebrale fast rund", woerter: [[LOCH, ["rund", "kreisrund", "kreisfoerm"]]] },
      { name: "Proc. spinosus dachziegelartig nach unten", woerter: [[DORN, ["dachziegel", "unten", "abwaerts", "schraeg", "kaudal", "caudal", "ueberlapp"]]] },
    ],
    quellen: [seite("DocCheck Flexikon: Brustwirbelsäule", "https://flexikon.doccheck.com/de/Brustwirbels%C3%A4ule"), seite("Wikipedia: Brustwirbel", "https://de.wikipedia.org/wiki/Brustwirbel"), WIRBELSAEULE],
  },
  {
    id: "lende", latein: "Lendenwirbel", deutsch: "Lendenwirbelsäule, LWS", wirbel: nummern("l", 3, 4), alle: nummern("l", 1, 5), segment: ["vertebra-l3", "vertebra-l4"],
    merkmale: [
      { name: "Wirbelkörper besonders groß, Grundriss bohnenförmig", woerter: [[["bohne", "nierenfoerm"]], [["koerper", "wirbelkoerper", "corpus"], ["gross", "massi", "maechtig", "breit", "kraeftig", "dick"]]] },
      { name: "lange Procc. costales (Rippenfortsätze)", woerter: [[["costal", "costari", "kostal", "rippenforts", "rippenrudim"]], [["querfortsa", "querfortsae"], ["lang"]]] },
      { name: "Proc. spinosus gerade nach hinten", woerter: [[DORN, ["gerade", "hinten", "waagerecht", "waagrecht", "horizontal", "dorsal"]]] },
      { name: "Foramen vertebrale dreieckig", woerter: [[LOCH, ["dreieck"]]] },
      { name: "Gelenkflächen hauptsächlich sagittal", woerter: [[["gelenk", "articular", "artikular", "facette"], ["sagittal"]]] },
      { name: "Procc. accessorii und Procc. mamillares", woerter: [[["mamillar", "mammillar"]], [["accessori", "akzessori"]]] },
    ],
    quellen: [seite("DocCheck Flexikon: Lendenwirbelsäule", "https://flexikon.doccheck.com/de/Lendenwirbels%C3%A4ule"), WIRBELSAEULE, seite("Wikipedia: Wirbelsäule", "https://de.wikipedia.org/wiki/Wirbels%C3%A4ule")],
  },
];

const BAENDER = [
  { name: "Lig. longitudinale anterius", ids: ["lig-longitudinale-anterius"], auch: ["vorderes Längsband", "longitudinale anterior"] },
  { name: "Lig. longitudinale posterius", ids: ["lig-longitudinale-posterius"], auch: ["hinteres Längsband", "longitudinale posterior"] },
  { name: "Ligg. flava", ids: ["ligg-flava"], auch: ["Lig. flavum", "gelbe Bänder", "gelbes Band"] },
  { name: "Ligg. interspinalia", ids: ["ligg-interspinalia"], auch: ["Lig. interspinale"] },
  { name: "Lig. supraspinale", ids: ["lig-supraspinale"], auch: ["Ligg. supraspinalia"] },
  { name: "Ligg. intertransversaria", ids: ["ligg-intertransversaria-r", "ligg-intertransversaria-l"], auch: ["Lig. intertransversarium"] },
];
const NACKENBAND = { name: "Lig. nuchae", ids: ["lig-nuchae"], auch: ["Nackenband"] };
const BANDSCHEIBEN = "disci-intervertebrales";
const VON_OBEN = [0.25, 1, -0.2]; // schräg von oben: Wirbelloch, Querfortsätze und Dornfortsatz zugleich
const VON_DER_SEITE = [-1, 0.25, -0.55];

/** Gespräch zu einem Abschnitt mit dem Wirbel `id`; null, wenn etwas im Modell fehlt. */
export function wirbelGespraech(abschnitt, id, nachId) {
  const { latein, deutsch, merkmale, alle, segment, notiz, quellen } = abschnitt;
  const baender = abschnitt.id === "hals" ? [...BAENDER.filter((b) => b.name !== "Lig. supraspinale"), NACKENBAND] : BAENDER;
  const bandIds = baender.flatMap((b) => b.ids);
  if ([id, ...alle, ...bandIds, BANDSCHEIBEN].some((x) => !nachId.has(x))) return null;
  const einer = { art: "liste", ebenen: ["knochen"], sicht: [id], rahmen: [id], blick: VON_OBEN };
  const viele = { art: "liste", ebenen: ["knochen", "baender"], sicht: [...alle, ...bandIds, BANDSCHEIBEN], rahmen: segment ?? alle, blick: VON_DER_SEITE, nachfrage: true };
  return {
    key: `raum:wirbel-${abschnitt.id}`,
    struktur: { id: `wirbel-${abschnitt.id}`, typ: "raum", alsTyp: "band", latein, deutsch, region: "Wirbelsäule", kern: [], mehr: [], quellen },
    schritte: [
      { ...einer, id: "abschnitt", feld: "abschnitt", wertung: "abschnitt", erwartet: [{ name: latein, abschnitt: abschnitt.id, ids: [id] }], mindestens: 1, sekunden: 20, frage: "Aus welchem Abschnitt der Wirbelsäule stammt dieser Wirbel?" },
      { ...einer, id: "merkmale", feld: "merkmale", wertung: "merkmale", nachfrage: true, einer: "ein weiteres", erwartet: merkmale.map((m) => ({ ...m, ids: [] })), mindestens: 2, notiz, frage: "Woran erkennen Sie das? Nennen Sie zwei Merkmale." },
      segment
        ? {
          ...viele, id: "segment", feld: "segment", einer: "einen weiteren Teil", mindestens: 3, frage: "Was gehört zu einem Bewegungssegment? Nennen Sie drei Teile.",
          erwartet: [
            { name: "zwei benachbarte Wirbel", ids: segment, auch: ["Wirbel", "Wirbelkörper"] },
            { name: "Bandscheibe", ids: [BANDSCHEIBEN], auch: ["Bandscheiben", "Discus intervertebralis", "Discus", "Zwischenwirbelscheibe"] },
            { name: "Bänder", ids: bandIds, auch: ["Bandapparat", "Ligamente", "Ligamenta"] },
            { name: "Wirbelbogengelenke", ids: [], auch: ["Facettengelenke", "Zwischenwirbelgelenke", "Wirbelgelenke", "Articulationes zygapophysiales"] },
            { name: "Muskeln", ids: [], auch: ["Muskulatur", "Rückenmuskeln"] },
            { name: "Nerven", ids: [], auch: ["Nerv", "Spinalnerv", "Spinalnerven"] },
            { name: "Gefäße", ids: [], auch: ["Gefäß", "Blutgefäße"] },
          ],
        }
        : { ...viele, id: "baender", feld: "baender", benannt: true, einer: "ein weiteres", mindestens: 3, erwartet: baender, frage: "Welche Bänder verbinden die Wirbel? Nennen Sie drei." },
    ],
  };
}

/** Je Abschnitt ein Gespräch, wenn einer seiner typischen Wirbel zum Stoff gehört (`erlaubt`: Set der Schlüssel, null = alles). */
export function wirbelGespraeche(strukturen, erlaubt = null, zufall = Math.random) {
  const nachId = new Map(strukturen.map((s) => [s.id, s]));
  return ABSCHNITTE.map((a) => {
    const wirbel = a.wirbel.filter((id) => nachId.has(id) && (!erlaubt || erlaubt.has(schluessel(nachId.get(id)))));
    return wirbel.length ? wirbelGespraech(a, wirbel[Math.floor(zufall() * wirbel.length)], nachId) : null;
  }).filter(Boolean);
}
