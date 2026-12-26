// „Knochen einsetzen“ (Körper-Puzzle): Wo sitzt welcher Hand- oder Fußwurzelknochen? Knochen mit ihrer Lage, Hinweise und
// Ablauf einer Runde; die Karte steht in wurzelblatt.js.

/** `ort`: [Längsrichtung (0: rumpfnah), quer (0: Daumen- bzw. Großzehenseite)]. `tausch`: Zwei Nachbarn, die hintereinander oder
 *  übereinander liegen → Hinweis, wenn der erste gesucht und der andere angetippt ist, und umgekehrt. */
export const WURZELN = {
  hand: {
    titel: "Handwurzel", andere: "fuss", region: "Hand", dazu: ["radius-r", "ulna-r"], blick: [0, 0, 1],
    laengs: ["Weiter zum Unterarm.", "Weiter zu den Fingern."], quer: ["Weiter zum Daumen.", "Weiter zum kleinen Finger."],
    richtigeReihe: "Die Reihe stimmt. ",
    knochen: [
      { id: "os-scaphoideum-r", ort: [0, 0] }, { id: "os-lunatum-r", ort: [0, 1] }, { id: "os-triquetrum-r", ort: [0, 2] }, { id: "os-pisiforme-r", ort: [0, 3] },
      { id: "os-trapezium-r", ort: [1, 0] }, { id: "os-trapezoideum-r", ort: [1, 1] }, { id: "os-capitatum-r", ort: [1, 2] }, { id: "os-hamatum-r", ort: [1, 3] },
    ],
    tausch: ["os-pisiforme-r", "os-triquetrum-r", "Fast. Davor, zur Handfläche hin.", "Fast. Dahinter, zum Handrücken hin."],
  },
  fuss: {
    titel: "Fußwurzel", andere: "hand", region: "Fuß", dazu: [], blick: [-0.5, 0.75, 0.45],
    laengs: ["Weiter zur Ferse.", "Weiter zu den Zehen."], quer: ["Weiter nach innen.", "Weiter nach außen."],
    richtigeReihe: "",
    // ohne Tibia und Fibula: Sie verdeckten den Talus
    knochen: [
      { id: "talus-r", ort: [0, 0] }, { id: "calcaneus-r", ort: [0, 0] }, { id: "os-naviculare-r", ort: [1, 0] },
      { id: "os-cuneiforme-mediale-r", ort: [2, 0] }, { id: "os-cuneiforme-intermedium-r", ort: [2, 1] }, { id: "os-cuneiforme-laterale-r", ort: [2, 2] },
      { id: "os-cuboideum-r", ort: [1.5, 3] }, // liegt neben Naviculare und Keilbeinen
    ],
    tausch: ["talus-r", "calcaneus-r", "Fast. Eins höher.", "Fast. Eins tiefer."],
  },
};
export const VERSUCHE = 2; // so oft darf man danebentippen, dann setzt sich der Knochen selbst ein

const der = (latein) => (latein.startsWith("Os ") ? "das" : "der");
/** „Wo sitzt das Os lunatum?“ in Teilen: vor dem Namen, Name, danach. */
export const frageNach = (s) => [`Wo sitzt ${der(s.latein)} `, s.latein, "?"];

/** In welche Richtung es weitergeht, ohne den angetippten Knochen zu nennen. `getippt` gehört nicht zur Wurzel: null. */
export function hinweis(teil, gesucht, getippt) {
  const w = WURZELN[teil];
  const von = w.knochen.find((k) => k.id === getippt)?.ort;
  const nach = w.knochen.find((k) => k.id === gesucht).ort;
  if (!von) return `Das ist nicht die ${w.titel}. Tippe auf einen blassen Knochen.`;
  const [vorn, hinten, davor, dahinter] = w.tausch;
  if (gesucht === vorn && getippt === hinten) return davor;
  if (gesucht === hinten && getippt === vorn) return dahinter;
  const weit = nach[0] - von[0];
  if (Math.abs(weit) >= 1) return w.laengs[weit > 0 ? 1 : 0];
  return w.richtigeReihe + w.quer[nach[1] > von[1] ? 1 : 0];
}

/** Die Merksprüche der Karten („Proximale Reihe: „Ein Kahn …““), jeder einmal; `[]`, wo keine stehen. */
export function merksprueche(teil, nachId) {
  const zeilen = WURZELN[teil].knochen.flatMap((k) => nachId.get(k.id)?.kern ?? []).filter((z) => /^(Proximale|Distale) Reihe: „/.test(z));
  return [...new Set(zeilen)];
}

/** Die Knochen, die in einer Runde zu sehen sind (Wurzel, Nachbarn, Rest von Hand oder Fuß). */
export const zuSehen = (teil, strukturen) => [
  ...strukturen.filter((s) => s.typ === "knochen" && s.region === WURZELN[teil].region && s.id.endsWith("-r")).map((s) => s.id),
  ...WURZELN[teil].dazu,
];

function mische(liste, zufall) {
  const aus = [...liste];
  for (let i = aus.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [aus[i], aus[j]] = [aus[j], aus[i]];
  }
  return aus;
}

/** Eine Runde. `tippe(id)` und `loese()` geben `{ art: "da" | "hinweis" | "geloest" | "leer", id, text?, erstes? }` zurück. */
export function erstelleRunde(teil, { zufall = Math.random } = {}) {
  const alle = WURZELN[teil].knochen.map((k) => k.id);
  const offen = mische(alle, zufall); // vorn steht der gefragte
  const sitzt = new Set();
  const verpatzt = new Set();
  let fehl = 0;
  function setzeEin(art) {
    const id = offen.shift();
    const erstes = !verpatzt.has(id); // zählt nur beim ersten Fragen
    sitzt.add(id);
    const gewusst = art === "da" && fehl === 0;
    fehl = 0;
    if (erstes && !gewusst) {
      verpatzt.add(id);
      offen.push(id); // kommt am Ende einmal wieder
    }
    return { art, id, erstes, gewusst };
  }
  return {
    teil,
    /** Der gefragte Knochen; null, wenn die Runde zu Ende ist. */
    frage: () => offen[0] ?? null,
    /** Fragt der gefragte zum zweiten Mal? Dann muss er vorher wieder blass werden. */
    nochmal: () => verpatzt.has(offen[0]),
    /** Was noch blass ist: alles, was offen ist. */
    blass: () => alle.filter((id) => !sitzt.has(id) || id === offen[0]),
    stand: () => ({ nr: alle.length - offen.length + verpatzt.size + 1, von: alle.length + verpatzt.size, gesamt: alle.length, gewusst: alle.length - verpatzt.size }),
    verpatzt: () => [...verpatzt],
    tippe(id) {
      if (!offen.length) return { art: "leer" };
      if (id === offen[0]) return setzeEin("da");
      if (sitzt.has(id)) return { art: "hinweis", id, text: "Der sitzt schon richtig." };
      const text = hinweis(teil, offen[0], id);
      if (!alle.includes(id)) return { art: "hinweis", id, text };
      fehl += 1;
      return fehl >= VERSUCHE ? setzeEin("geloest") : { art: "hinweis", id, text };
    },
    loese: () => (offen.length ? setzeEin("geloest") : { art: "leer" }),
  };
}
