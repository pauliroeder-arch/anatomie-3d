// Einstieg: Oberfläche sofort, Inhalte und 3D-Ansicht parallel. Fällt die 3D-Ansicht aus, bleibt der Rest bedienbar.
import { MODELL } from "./modell.js";
import { baueOberflaeche } from "./oberflaeche.js";
import { baueIndex, suche } from "./suche.js";

const ui = baueOberflaeche(document);
const atlas = { viewer: null, daten: null };
let gewaehlt = null;
let suchindex = null;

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
  atlas.viewer?.waehle(struktur, { fliegen });
  atlas.viewer?.zeigeMarker(struktur ? markerFuer(struktur) : []);
  return true;
};

/** Bildschirmposition: erster Anker eines Teils oder Punkts, sonst der Schwerpunkt des Knochens. */
atlas.bildschirmPosition = (id) => atlas.viewer?.bildschirmPosition(atlas.struktur(id)?.anker?.[0] ?? id) ?? null;

ui.verbindeSuche({ finde: (text) => (suchindex ? suche(suchindex, text) : []), waehle: (id) => atlas.waehle(id) });

atlas.bereit = Promise.all([ladeInhalte(), ladeAnsicht()]).then(() => atlas);
window.__atlas = atlas;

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
