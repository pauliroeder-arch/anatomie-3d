// Einstieg: Oberfläche sofort, Inhalte und 3D-Ansicht parallel. Fällt die 3D-Ansicht aus, bleibt der Rest bedienbar.
import { MODELL } from "./modell.js";
import { baueOberflaeche } from "./oberflaeche.js";
import { baueIndex, suche } from "./suche.js";
import { karteModell } from "./karte.js";

const ui = baueOberflaeche(document);
const atlas = { viewer: null, daten: null };
let gewaehlt = null;
let suchindex = null;
let nachId = new Map();

/** Struktur zu einer ID; ein Knochen im Modell, zu dem die Inhalte fehlen, ist trotzdem wählbar. */
atlas.struktur = (id) =>
  atlas.daten?.strukturen.find((struktur) => struktur.id === id) ??
  (atlas.viewer?.objekte.has(id) ? { id, typ: "knochen", latein: id, deutsch: "" } : null);

atlas.auswahl = () => gewaehlt;

/** Wählt eine Struktur (null hebt die Auswahl auf). Die Kamera fliegt hin, außer bei `fliegen: false` (Antippen). */
atlas.waehle = (id, { fliegen = true } = {}) => {
  const struktur = id ? atlas.struktur(id) : null;
  if (id && !struktur) return false;
  gewaehlt = struktur?.id ?? null;
  // Erst die Karte: auf dem Handy verkleinert sie das Modellfeld, und der Kameraflug soll das schon wissen.
  zeigeKarte(struktur);
  atlas.viewer?.waehle(struktur, { fliegen });
  atlas.viewer?.zeigeMarker(struktur ? markerFuer(struktur) : []);
  return true;
};

/** Bildschirmposition: erster Anker eines Teils oder Punkts, sonst der Schwerpunkt des Knochens. */
atlas.bildschirmPosition = (id) => atlas.viewer?.bildschirmPosition(atlas.struktur(id)?.anker?.[0] ?? id) ?? null;

ui.verbindeSuche({ finde: (text) => (suchindex ? suche(suchindex, text) : []), waehle: (id) => atlas.waehle(id) });
ui.verbindeEbenen({
  knochen: (an) => atlas.viewer?.zeigeKnochen(an),
  durchsicht: (anteil) => atlas.viewer?.setzeDurchsicht(anteil),
});

// Neue Version im offenen Fenster: Auswahl und Kamera gehen als Zustand mit und kommen beim Neustart zurück.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ auswahl: gewaehlt, kamera: atlas.viewer?.kameraZustand() ?? null }));
const zustand = new Promise((weiter) => {
  if (typeof hot?.ready === "function") hot.ready((daten) => weiter(daten ?? {}));
  else weiter(hot?.data ?? {});
});

atlas.bereit = Promise.all([ladeInhalte(), ladeAnsicht(), zustand]).then(([, , daten]) => {
  stelleWiederHer(daten);
  return atlas;
});
window.__atlas = atlas;

/** Karte zur Struktur; ohne geladene Inhalte keine Karte (der Hinweis in der Spalte sagt warum). */
function zeigeKarte(struktur) {
  const modell = struktur && atlas.daten ? karteModell(struktur, nachId) : null;
  ui.zeigeKarte(modell, { beiAuswahl: (id) => atlas.waehle(id), beiSchliessen: () => atlas.waehle(null) });
}

function stelleWiederHer(daten) {
  const kamera = atlas.viewer?.setzeKameraZustand(daten?.kamera) ?? false;
  if (typeof daten?.auswahl === "string") atlas.waehle(daten.auswahl, { fliegen: !kamera });
}

/** Marker für die Knochenpunkte der gewählten Knochen, ohne die gewählte Struktur selbst. */
function markerFuer(struktur) {
  const knochen = struktur.typ === "knochen" ? [struktur.id] : (struktur.knochen ?? []);
  return (atlas.daten?.strukturen ?? [])
    .filter(
      (punkt) =>
        punkt.typ === "punkt" &&
        punkt.id !== struktur.id &&
        punkt.anker?.length &&
        punkt.knochen?.some((id) => knochen.includes(id)),
    )
    .map((punkt) => ({ id: punkt.id, anker: punkt.anker }));
}

async function ladeInhalte() {
  try {
    const antwort = await fetch("data/strukturen.json");
    if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
    atlas.daten = await antwort.json();
    suchindex = baueIndex(atlas.daten.strukturen);
    nachId = new Map(atlas.daten.strukturen.map((struktur) => [struktur.id, struktur]));
    ui.zeigeQuellen(Object.values(atlas.daten.quellen ?? {}));
    if (gewaehlt) zeigeKarte(atlas.struktur(gewaehlt));
  } catch (fehler) {
    console.error("Inhalte nicht geladen:", fehler);
    ui.zeigeHinweis("Die Inhalte konnten nicht geladen werden.");
  }
}

async function ladeAnsicht() {
  try {
    const { erstelleViewer } = await import("./viewer.js");
    atlas.viewer = await erstelleViewer(ui.ansicht, {
      modell: MODELL.url,
      beiFortschritt: ui.zeigeFortschritt,
      beiFehler: ui.zeigeFehler,
    });
    atlas.viewer.beiTipp((id) => atlas.waehle(id, { fliegen: false }));
    ui.modellFertig();
  } catch (fehler) {
    ui.zeigeFehler(fehler);
  }
}
