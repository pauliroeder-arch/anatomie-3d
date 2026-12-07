// Einstieg: Oberfläche sofort, Inhalte und 3D-Ansicht parallel. Fällt die 3D-Ansicht aus, bleibt der Rest bedienbar.
import { MODELL } from "./modell.js";
import { baueOberflaeche } from "./oberflaeche.js";

const ui = baueOberflaeche(document);
const atlas = { viewer: null, daten: null };
atlas.bereit = Promise.all([ladeInhalte(), ladeAnsicht()]).then(() => atlas);
window.__atlas = atlas;

async function ladeInhalte() {
  try {
    const antwort = await fetch("data/strukturen.json");
    if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
    atlas.daten = await antwort.json();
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
    ui.modellFertig();
  } catch (fehler) {
    ui.zeigeFehler(fehler);
  }
}
