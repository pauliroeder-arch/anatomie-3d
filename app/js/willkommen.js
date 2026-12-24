// Willkommen für Neue: einmaliges Glasblatt nach dem Laden. Merker in localStorage (ohne Speicher: jede Sitzung neu).
// Kommt nie im Quiz und nie, solange die Gesten-Hilfe zu sehen ist; die Gesten-Hilfe wartet, bis es zu ist.
const GESEHEN = "atlas.willkommen.gesehen";
export const VERZOEGERUNG_MS = 1500; // nach dem Modell: erst ankommen lassen

const lies = () => {
  try {
    return localStorage.getItem(GESEHEN) === "1";
  } catch {
    return false;
  }
};
const merke = () => {
  try {
    localStorage.setItem(GESEHEN, "1");
  } catch {
    /* ohne Speicher erscheint es in jeder Sitzung */
  }
};

export function erstelleWillkommen({ atlas, dokument = document, fenster = window }) {
  const dialog = dokument.getElementById("willkommen");
  let planer = null;
  const offen = () => dialog.open;

  function zeige() {
    clearTimeout(planer);
    if (dialog.open) return;
    dokument.getElementById("quellen")?.close();
    dialog.showModal();
    merke();
  }

  dialog.addEventListener("close", () => atlas.orientierung?.plane());
  dokument.getElementById("willkommen-zu").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (ereignis) => ereignis.target === dialog && dialog.close());
  // Startpunkte: Los geht’s schließt das Blatt, Suche und Quiz führen direkt hin.
  dokument.getElementById("willkommen-los").addEventListener("click", () => dialog.close());
  dokument.getElementById("willkommen-suche").addEventListener("click", () => {
    dialog.close();
    const lupe = dokument.getElementById("suche-knopf");
    if (lupe && lupe.offsetParent !== null) lupe.click();
    else dokument.getElementById("suche").focus();
  });
  dokument.getElementById("willkommen-quiz").addEventListener("click", () => {
    dialog.close();
    const schalter = dokument.getElementById("quiz-an");
    if (!schalter.disabled && !schalter.checked) schalter.click();
  });

  return {
    offen,
    zeige,
    /** Nach dem Laden der 3D-Ansicht: einmalig für Neue. */
    planeErsten() {
      if (fenster.__startHaken?.ohneWillkommen || lies()) return;
      clearTimeout(planer);
      planer = setTimeout(() => {
        const gestenZeigen = !dokument.getElementById("gesten").hidden;
        if (atlas.quiz?.an() || gestenZeigen || atlas.kamPerLink) return; // per Direktlink: die Karte zuerst, das Willkommen beim nächsten Mal
        zeige();
      }, fenster.__startHaken?.willkommenNach ?? VERZOEGERUNG_MS);
    },
  };
}
