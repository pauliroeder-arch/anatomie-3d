// Orientierung in der 3D-Ansicht: Gesten-Hilfe (erste Nutzung, spätere Untätigkeit) und Knopf „Ansicht zurücksetzen“.

const GESEHEN = "atlas.gesten.gesehen"; // Hilfe wurde schon einmal gezeigt
const GEDREHT = "atlas.gesten.gedreht"; // Es wurde schon einmal gedreht oder gezoomt
const WEG = 8; // px: mehr Bewegung ist Drehen, kein Tipp
const AUSBLENDEN = 340; // ms: bis das Element nach dem Feder-Ausblenden wirklich weg ist

const lies = (schluessel) => {
  try {
    return localStorage.getItem(schluessel) === "1";
  } catch {
    return false;
  }
};
const merke = (schluessel) => {
  try {
    localStorage.setItem(schluessel, "1");
  } catch {
    /* ohne Speicher gilt die Hilfe in jeder Sitzung neu */
  }
};

/** Blendet ein Element mit Feder ein oder aus (Klasse `da`); danach `hidden`. */
function blende(element, an) {
  clearTimeout(element.__aus);
  if (an) {
    if (!element.hidden && element.classList.contains("da")) return;
    element.hidden = false;
    void element.offsetWidth; // Ausgangszustand festhalten, damit der Übergang läuft
    element.classList.add("da");
  } else if (!element.hidden) {
    element.classList.remove("da");
    element.__aus = setTimeout(() => (element.hidden = true), AUSBLENDEN);
  }
}

/** `atlas`: { viewer, quiz }. Zeiten (ms) lassen sich für Tests über `zeiten` ändern. */
export function erstelleOrientierung({ atlas, dokument = document, fenster = window }) {
  const hilfe = dokument.getElementById("gesten");
  const knopf = dokument.getElementById("ansicht-zurueck");
  const zeiten = { erst: 3000, wieder: 20000, sichtbar: 6000 };
  let gedreht = lies(GEDREHT);
  let gesehen = lies(GESEHEN);
  let planer = null;
  let verstecker = null;
  const zeiger = new Map();

  const imQuiz = () => Boolean(atlas.quiz?.an());
  const mitZeiger = fenster.matchMedia("(pointer: fine)");
  const beschriftung = () => {
    const text = mitZeiger.matches ? { drehen: "Ziehen", zoomen: "Mausrad, Rechtsklick", tippen: "Klicken", wegnehmen: "Doppelklick: wegnehmen" } : { drehen: "Drehen", zoomen: "Zoomen, Schieben", tippen: "Antippen", wegnehmen: "Doppeltippen: wegnehmen" };
    for (const [name, wert] of Object.entries(text)) hilfe.querySelector(`[data-geste="${name}"]`).textContent = wert;
  };

  function verberge() {
    clearTimeout(verstecker);
    blende(hilfe, false);
  }

  function zeige() {
    if (imQuiz() || gedreht || !atlas.viewer || atlas.engstellen?.offen() || atlas.faelle?.offen()) return;
    if (atlas.willkommen?.offen() || atlas.startseite?.offen()) return; // eins nach dem anderen: danach kommt die Hilfe an die Reihe
    beschriftung();
    blende(hilfe, true);
    if (fenster.getComputedStyle(hilfe).visibility !== "hidden") { // hinter einem Film oder Blatt hat sie niemand gesehen
      gesehen = true;
      merke(GESEHEN);
    }
    clearTimeout(verstecker);
    verstecker = setTimeout(() => {
      blende(hilfe, false);
      plane(); // blieb alles ruhig, kommt die Hilfe nach der Untätigkeit wieder, bis einmal gedreht wurde
    }, zeiten.sichtbar);
  }

  /** Wartet auf Untätigkeit: beim ersten Start kurz, danach lang, solange noch nie gedreht wurde. */
  function plane() {
    clearTimeout(planer);
    if (gedreht) return;
    planer = setTimeout(zeige, gesehen ? zeiten.wieder : zeiten.erst);
  }

  function eingabe() {
    verberge();
    plane();
  }

  function hatGedreht() {
    if (gedreht) return;
    gedreht = true;
    merke(GEDREHT);
    clearTimeout(planer);
  }

  // Jede Eingabe (auch außerhalb der Bühne) setzt die Untätigkeit zurück und blendet die Hilfe aus.
  fenster.addEventListener("pointerdown", (ereignis) => {
    zeiger.set(ereignis.pointerId, { x: ereignis.clientX, y: ereignis.clientY });
    if (zeiger.size > 1 && dokument.getElementById("ansicht").contains(ereignis.target)) hatGedreht(); // zwei Finger: zoomen
    eingabe();
  }, true);
  fenster.addEventListener("pointermove", (ereignis) => {
    const start = zeiger.get(ereignis.pointerId);
    if (!start) return;
    if (!dokument.getElementById("ansicht").contains(ereignis.target)) return;
    if (Math.hypot(ereignis.clientX - start.x, ereignis.clientY - start.y) >= WEG) {
      hatGedreht();
      eingabe();
    }
  }, true);
  const ende = (ereignis) => zeiger.delete(ereignis.pointerId);
  fenster.addEventListener("pointerup", ende, true);
  fenster.addEventListener("pointercancel", ende, true);
  fenster.addEventListener("wheel", (ereignis) => {
    if (dokument.getElementById("ansicht").contains(ereignis.target)) hatGedreht();
    eingabe();
  }, { capture: true, passive: true });
  fenster.addEventListener("keydown", eingabe, true);

  // Knopf: erscheint, sobald die Kamera deutlich von der Startansicht abweicht.
  function pruefeKamera() {
    if (!atlas.viewer) return;
    blende(knopf, !atlas.startseite?.offen() && atlas.viewer.weichtVonStartAb()); // der Startbildschirm hat seinen eigenen Ausschnitt
  }
  knopf.addEventListener("click", () => atlas.viewer?.setzeAnsichtZurueck());

  // Liegt die Infokarte als Blatt über der Bühne (Handy), rückt der Knopf darüber.
  const karte = dokument.getElementById("karte");
  function rueckeUeberKarte() {
    const stil = fenster.getComputedStyle(karte);
    if (karte.hidden || stil.position !== "fixed" || !karte.offsetHeight) {
      knopf.style.removeProperty("bottom");
      return;
    }
    knopf.style.bottom = `${(parseFloat(stil.bottom) || 0) + karte.offsetHeight + 12}px`;
  }
  new ResizeObserver(rueckeUeberKarte).observe(karte);
  new MutationObserver(rueckeUeberKarte).observe(karte, { attributes: true, attributeFilter: ["hidden"] });

  return {
    zeiten,
    /** Nach dem Laden der 3D-Ansicht: Zeitplan der Hilfe starten, auf Kamerabewegung achten. */
    starte() {
      atlas.viewer.beiKamera(pruefeKamera);
      pruefeKamera();
      plane();
    },
    plane,
  };
}
