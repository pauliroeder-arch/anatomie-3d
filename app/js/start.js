// Erster Eindruck beim Öffnen: Poster-Silhouette mit Ladelinie, dann EINE Bewegung (Poster aus, Modell fährt heran),
// danach erscheinen Suchleiste und Dock gestaffelt. Alles Sichtbare steht in index.html (CSS/SVG); hier nur der Ablauf
// über `html[data-start]`: "laedt" → "ein" (Modell fährt heran) → "fertig". Ohne Bewegung (prefers-reduced-motion) sofort "fertig".

export const EINFAHRT_MS = 700; // Heranfahren des Modells (Feder ruhig)
export const AUSBLENDEN_MS = 400; // Poster und Linie: nur Deckkraft
const SUCHE_SPAETESTENS_MS = 2500; // dauert das Laden länger, erscheint die Suchleiste trotzdem (sie braucht das Modell nicht)

/** Anteil 0…1 für die Ladelinie; null, wenn die Gesamtgröße unbekannt ist (Linie läuft dann unbestimmt). */
export function ladeAnteil(geladen, gesamt) {
  if (!(gesamt > 0)) return null;
  return Math.min(1, Math.max(0, geladen / gesamt));
}

export function erstelleStart(dokument, { ohneBewegung } = {}) {
  const wurzel = dokument.documentElement;
  const poster = dokument.getElementById("poster");
  const linie = dokument.getElementById("ladelinie");
  const fenster = dokument.defaultView;
  const still = () => ohneBewegung ?? Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  let aufgeloest;
  const beendet = new Promise((weiter) => (aufgeloest = weiter));
  let zustand = "laedt";

  wurzel.dataset.start = "laedt";
  const suchTimer = fenster.setTimeout(() => {
    if (zustand === "laedt") wurzel.dataset.suche = "da";
  }, SUCHE_SPAETESTENS_MS);

  const verberge = () => {
    if (poster) poster.hidden = true;
  };
  const beende = () => {
    zustand = "fertig";
    fenster.clearTimeout(suchTimer);
    wurzel.dataset.start = "fertig";
    aufgeloest();
  };

  return {
    /** Wird mit `start.beendet` fertig, wenn Poster, Heranfahren und Staffel durch sind (auch im Fehlerfall). */
    beendet,
    zustand: () => zustand,
    fortschritt(geladen, gesamt) {
      if (!linie || zustand !== "laedt") return;
      const anteil = ladeAnteil(geladen, gesamt);
      linie.classList.toggle("unbestimmt", anteil === null);
      if (anteil !== null) linie.style.setProperty("--p", String(anteil));
    },
    /** Das Modell ist da: nach dem ersten gezeichneten Bild Poster ausblenden und Modell heranfahren. */
    fertig() {
      if (zustand !== "laedt") return;
      if (still()) {
        verberge();
        beende();
        return;
      }
      zustand = "ein";
      fenster.requestAnimationFrame(() =>
        fenster.requestAnimationFrame(() => {
          wurzel.dataset.start = "ein";
          fenster.setTimeout(verberge, AUSBLENDEN_MS);
          fenster.setTimeout(beende, EINFAHRT_MS);
        }),
      );
    },
    /** Kein WebGL oder Laden gescheitert: Poster weg, der bestehende Fehlerzustand übernimmt. */
    fehler() {
      verberge();
      beende();
    },
  };
}
