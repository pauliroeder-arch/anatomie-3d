// Willkommen: Glasblatt mit drei Startpunkten, auf Wunsch aus „So geht’s“. Beim Öffnen der App empfängt der Startbildschirm
// (startseite.js). Die Gesten-Hilfe wartet, bis es zu ist.
export function erstelleWillkommen({ atlas, dokument = document }) {
  const dialog = dokument.getElementById("willkommen");
  const offen = () => dialog.open;

  function zeige() {
    if (dialog.open) return;
    dokument.getElementById("quellen")?.close();
    dialog.showModal();
  }

  dialog.addEventListener("close", () => atlas.orientierung?.plane());
  dokument.getElementById("willkommen-zu").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (ereignis) => ereignis.target === dialog && dialog.close());
  // Startpunkte: Los geht’s schließt das Blatt, Suche und Quiz führen direkt hin.
  dokument.getElementById("willkommen-los").addEventListener("click", () => (dialog.close(), atlas.startseite?.schliesse()));
  dokument.getElementById("willkommen-suche").addEventListener("click", () => {
    dialog.close();
    atlas.startseite?.schliesse({ karte: false }); // beides gehört zum Modell
    const lupe = dokument.getElementById("suche-knopf");
    if (lupe && lupe.offsetParent !== null) lupe.click();
    else dokument.getElementById("suche").focus();
  });
  dokument.getElementById("willkommen-quiz").addEventListener("click", () => {
    dialog.close();
    atlas.startseite?.schliesse({ karte: false });
    const schalter = dokument.getElementById("quiz-an");
    if (!schalter.disabled && !schalter.checked) schalter.click();
  });

  return { offen, zeige };
}
