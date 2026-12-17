// Erster Eindruck beim Öffnen: Ein Lichtpunkt zeichnet die Skelett-Silhouette; die Zeichnung IST die Ladeanzeige
// (gezeichnete Länge = Ladestand, geglättet, mindestens 1,2 s). Danach Aufglimmen, dann EINE Bewegung (Poster aus,
// Modell fährt heran), dann Suche und Dock gestaffelt. Das Sichtbare steht in index.html; hier der Ablauf über
// `html[data-start]`: "zeichnet" → "laedt" (nur wenn das Laden länger dauert) → "ein" → "fertig".
// Ohne Bewegung (prefers-reduced-motion) keine Zeichnung: statische Silhouette, dann direkt "fertig".
// Solange "zeichnet" oder "laedt" gilt, sind alle Bedienelemente unsichtbar UND `inert` (Tastatur, Screenreader).

export const EINFAHRT_MS = 700; // Heranfahren des Modells (Feder ruhig)
export const AUSBLENDEN_MS = 400; // Poster: nur Deckkraft
const MIN_MS = 1200; // so lange dauert die Zeichnung mindestens (auch bei sofort geladenem Modell)
const REST_MS = 300; // ist alles geladen, ist der Rest in höchstens so langer Zeit gezeichnet
const GLIMMEN_MS = 300;
const TAU_MS = 160; // Glättung des Lichtpunkts auf den Ladestand zu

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

/** Zeitplan der Striche: nacheinander, je nach Länge; [{von, bis}] im Bereich 0…1. */
export function zeitplan(laengen) {
  const summe = laengen.reduce((a, b) => a + b, 0) || 1;
  let stand = 0;
  return laengen.map((laenge) => {
    const von = stand;
    stand += laenge / summe;
    return { von, bis: stand };
  });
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
  let glimmen = false;

  const striche = poster ? [...poster.querySelectorAll("[data-z]")] : [];
  const gruppen = new Map();
  for (const el of striche) {
    const schluessel = `${el.dataset.z}-${el.dataset.i}`;
    if (!gruppen.has(schluessel)) gruppen.set(schluessel, []);
    gruppen.get(schluessel).push(el);
  }
  const zeichnung = [...gruppen.values()].map((els) => ({ els, laenge: els[0].getTotalLength?.() ?? 0 }));
  const plan = zeitplan(zeichnung.map((s) => s.laenge));
  const punkt = dokument.getElementById("poster-punkt");
  const strichGruppe = poster?.querySelector(".striche");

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
  const raeumeStriche = () => {
    for (const { els } of zeichnung)
      for (const el of els) {
        el.style.strokeDasharray = "";
        el.style.strokeDashoffset = "";
        el.style.visibility = "";
      }
    punkt?.classList.remove("an");
  };
  const einfahren = () => {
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

  /** Striche und Lichtpunkt für den gezeichneten Anteil `anteil` setzen. */
  const male = (anteil) => {
    let spitze = null;
    zeichnung.forEach((strich, i) => {
      const { von, bis } = plan[i];
      const lokal = Math.min(1, Math.max(0, (anteil - von) / (bis - von || 1)));
      for (const el of strich.els) {
        el.style.strokeDasharray = `${strich.laenge} ${strich.laenge}`;
        el.style.strokeDashoffset = String(strich.laenge * (1 - lokal));
        el.style.visibility = lokal > 0 ? "visible" : "hidden";
      }
      if (lokal > 0 && (spitze === null || lokal < 1 || i > spitze.i)) spitze = { i, strich, lokal };
    });
    wurzel.dataset.zeichnung = anteil.toFixed(3);
    if (punkt && spitze) {
      const pt = spitze.strich.els[0].getPointAtLength(spitze.strich.laenge * spitze.lokal);
      punkt.setAttribute("cx", pt.x.toFixed(2));
      punkt.setAttribute("cy", pt.y.toFixed(2));
    }
  };

  const abschluss = (mitGlimmen) => {
    fenster.removeEventListener("pointerdown", ueberspringe, true);
    fenster.removeEventListener("keydown", ueberspringe, true);
    raeumeStriche();
    wurzel.dataset.zeichnung = "1.000";
    const fertig = () => {
      strichGruppe?.classList.remove("glimmt");
      gezeichnet = true;
      weiter();
    };
    if (mitGlimmen) {
      strichGruppe?.classList.add("glimmt");
      fenster.setTimeout(fertig, GLIMMEN_MS);
    } else fertig();
  };

  const schritt = (jetzt) => {
    if (glimmen) return;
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
    if (p >= 1) {
      glimmen = true;
      abschluss(true);
    } else fenster.requestAnimationFrame(schritt);
  };

  // Ein Tipp oder eine Taste überspringt die Zeichnung sofort.
  function ueberspringe() {
    if (glimmen || zustand !== "zeichnet") return;
    glimmen = true;
    p = 1;
    male(1);
    abschluss(false);
  }

  setze("zeichnet");

  if (still() || !zeichnung.length) {
    gezeichnet = true;
    setze("laedt");
  } else {
    male(0);
    punkt?.classList.add("an");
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
    /** Das Modell ist da: Rest der Zeichnung in höchstens 300 ms, dann überblenden. */
    fertig() {
      if (modellDa) return;
      modellDa = true;
      fertigAb = fenster.performance.now();
      pFertig = p;
      if (still()) {
        verberge();
        beende();
      } else weiter();
    },
    /** Kein WebGL oder Laden gescheitert: Poster weg, der bestehende Fehlerzustand übernimmt. */
    fehler() {
      glimmen = true;
      fenster.removeEventListener("pointerdown", ueberspringe, true);
      fenster.removeEventListener("keydown", ueberspringe, true);
      verberge();
      beende();
    },
  };
}
