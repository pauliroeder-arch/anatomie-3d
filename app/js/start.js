// Erster Eindruck beim Öffnen: Ein Rahmen zeichnet sich so weit, wie das Modell geladen ist (geglättet, mindestens 0,5 s). Auf dem
// Startblatt (html[data-blatt]) gehört er zum Papier, und danach übernimmt startseite.js. Ohne Blatt (Direktlink) folgt EINE Bewegung
// (Rahmen aus, Modell fährt heran), dann Suche und Dock gestaffelt. Das Sichtbare steht in index.html; hier der Ablauf über
// `html[data-start]`: "zeichnet" → "laedt" (nur wenn das Laden länger dauert) → "ein" (nur ohne Blatt) → "fertig".
// Ohne Bewegung (prefers-reduced-motion) steht der Rahmen gleich da, dann direkt "fertig".
// Solange "zeichnet" oder "laedt" gilt, sind alle Bedienelemente des Modells unsichtbar UND `inert` (Tastatur, Screenreader).

export const EINFAHRT_MS = 700; // Heranfahren des Modells (Feder ruhig)
export const AUSBLENDEN_MS = 400; // Rahmen: nur Deckkraft
const MIN_MS = 500; // so lange dauert die Zeichnung mindestens (auch bei sofort geladenem Modell)
const REST_MS = 300; // ist alles geladen, ist der Rest in höchstens so langer Zeit gezeichnet
const TAU_MS = 160; // Glättung auf den Ladestand zu

/** Anteil 0…1 aus Bytes; null, wenn die Gesamtgröße unbekannt ist. */
export function ladeAnteil(geladen, gesamt) {
  if (!(gesamt > 0)) return null;
  return Math.min(1, Math.max(0, geladen / gesamt));
}

/** Gezeichneter Anteil im nächsten Bild: läuft geglättet (exponentiell) auf den Ladestand `ziel` zu, nie rückwärts,
 *  nie schneller als die Mindestdauer erlaubt; nach dem Laden (`fertigSeit` in ms, sonst null) ist der Rest in REST_MS fertig. */
export function naechsterStand({ p, ziel, dt, abgelaufen, fertigSeit = null, pFertig = 0, min = MIN_MS }) {
  let grenze = Math.min(1, abgelaufen / min);
  if (fertigSeit !== null) {
    // Rest in REST_MS, aber nie vor Ablauf der Mindestdauer.
    return Math.max(p, Math.min(grenze, pFertig + (fertigSeit / REST_MS) * (1 - pFertig)));
  }
  const weich = p + (ziel - p) * (1 - Math.exp(-dt / TAU_MS));
  return Math.max(p, Math.min(weich, grenze, ziel));
}

export function erstelleStart(dokument, { ohneBewegung } = {}) {
  const wurzel = dokument.documentElement;
  const poster = dokument.getElementById("poster");
  const fenster = dokument.defaultView;
  const haken = fenster.__startHaken ?? {};
  const still = () =>
    (ohneBewegung ?? haken.ohneBewegung) || Boolean(fenster.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const min = haken.min ?? MIN_MS;
  let aufgeloest;
  const beendet = new Promise((weiter) => (aufgeloest = weiter));
  let zustand = "zeichnet";
  let modellDa = false;
  let gezeichnet = false;
  let ziel = null; // echter Ladestand, null = unbekannt
  let fertigAb = null;
  let pFertig = 0;
  let p = 0;
  let beginn = 0;
  let letzte = 0;
  let vorbei = false;
  const aufBlatt = () => wurzel.hasAttribute("data-blatt");

  // Alles Bedienbare: die Spalte (Suche, Quiz, Info, Karte) und in der Bühne alles außer Ansicht, Zeichnung und Fehlertext.
  const bedienung = [...dokument.querySelectorAll(".spalte, .buehne > :not(.ansicht):not(.poster):not(.fehler)")];
  const setze = (wert) => {
    zustand = wert;
    wurzel.dataset.start = wert;
    const gesperrt = wert === "zeichnet" || wert === "laedt";
    for (const el of bedienung) el.inert = gesperrt;
  };
  const verberge = () => {
    if (poster) poster.hidden = true;
  };
  const beende = () => {
    setze("fertig");
    aufgeloest();
  };
  const einfahren = () => {
    if (aufBlatt() || still()) {
      verberge();
      return beende();
    }
    setze("ein");
    fenster.requestAnimationFrame(() => {
      fenster.setTimeout(verberge, AUSBLENDEN_MS);
      fenster.setTimeout(beende, EINFAHRT_MS);
    });
  };
  const weiter = () => {
    if (!gezeichnet) return;
    if (modellDa) einfahren();
    else setze("laedt");
  };

  /** Rahmen bis zum Anteil `anteil` zeichnen (CSS: .blattrahmen). */
  const male = (anteil) => {
    wurzel.style.setProperty("--zeichnung", anteil.toFixed(3));
    wurzel.dataset.zeichnung = anteil.toFixed(3);
  };

  const abschluss = () => {
    vorbei = true;
    p = 1;
    male(1);
    fenster.removeEventListener("pointerdown", ueberspringe, true);
    fenster.removeEventListener("keydown", ueberspringe, true);
    gezeichnet = true;
    weiter();
  };

  const schritt = (jetzt) => {
    if (vorbei) return;
    if (!beginn) beginn = letzte = jetzt;
    const bekannt = ziel;
    const geschaetzt = bekannt ?? 0.85 * (1 - Math.exp(-(jetzt - beginn) / 1500));
    p = naechsterStand({
      p,
      ziel: modellDa ? 1 : geschaetzt,
      dt: jetzt - letzte,
      abgelaufen: jetzt - beginn,
      fertigSeit: fertigAb === null ? null : jetzt - fertigAb,
      pFertig,
      min,
    });
    letzte = jetzt;
    male(p);
    if (p >= 1) abschluss();
    else fenster.requestAnimationFrame(schritt);
  };

  // Ein Tipp oder eine Taste überspringt die Zeichnung sofort.
  function ueberspringe() {
    if (!vorbei && zustand === "zeichnet") abschluss();
  }

  setze("zeichnet");

  if (still()) {
    male(1);
    gezeichnet = true;
    setze("laedt");
  } else {
    male(0);
    fenster.addEventListener("pointerdown", ueberspringe, true);
    fenster.addEventListener("keydown", ueberspringe, true);
    fenster.requestAnimationFrame(schritt);
  }

  return {
    /** Wird mit `start.beendet` fertig, wenn Poster, Heranfahren und Staffel durch sind (auch im Fehlerfall). */
    beendet,
    zustand: () => zustand,
    /** Echter Ladestand des Modells: die Zeichnung läuft darauf zu. */
    fortschritt(geladen, gesamt) {
      const anteil = ladeAnteil(geladen, gesamt);
      if (anteil !== null) ziel = Math.max(ziel ?? 0, anteil);
    },
    /** Das Modell ist da: Rest der Zeichnung in höchstens 300 ms, dann geht es los (auf dem Blatt: `beendet` abwarten). */
    fertig() {
      if (modellDa) return;
      modellDa = true;
      fertigAb = fenster.performance.now();
      pFertig = p;
      weiter();
    },
    /** Kein WebGL oder Laden gescheitert: Poster weg, der bestehende Fehlerzustand übernimmt. */
    fehler() {
      vorbei = true;
      fenster.removeEventListener("pointerdown", ueberspringe, true);
      fenster.removeEventListener("keydown", ueberspringe, true);
      verberge();
      beende();
    },
  };
}
