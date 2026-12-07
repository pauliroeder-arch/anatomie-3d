// Oberfläche ohne 3D: Ladeanzeige, Fehlermeldung und Hinweise. Texte nur per textContent.
const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** „Modell wird geladen … 1,2 von 2,7 MB“; ohne bekannte Gesamtgröße nur „… 1,2 MB“. */
export function ladeText(geladen, gesamt) {
  const mb = (bytes) => ZAHL.format(bytes / 1e6);
  return gesamt > 0
    ? `Modell wird geladen … ${mb(geladen)} von ${mb(gesamt)} MB`
    : `Modell wird geladen … ${mb(geladen)} MB`;
}

export function baueOberflaeche(dokument) {
  const element = (id) => dokument.getElementById(id);
  const lage = element("lage");
  const fehler = element("fehler");
  const hinweis = element("hinweis");
  let gescheitert = false;

  lage.textContent = ladeText(0, 0);
  element("neu-laden").addEventListener("click", () => dokument.defaultView.location.reload());
  element("suchform").addEventListener("submit", (ereignis) => ereignis.preventDefault());

  return {
    ansicht: element("ansicht"),
    zeigeFortschritt(geladen, gesamt) {
      if (!gescheitert) lage.textContent = ladeText(geladen, gesamt);
    },
    zeigeFehler(grund) {
      if (gescheitert) return;
      gescheitert = true;
      console.error("3D-Ansicht nicht verfügbar:", grund);
      lage.hidden = true;
      fehler.hidden = false;
    },
    modellFertig() {
      lage.hidden = true;
    },
    zeigeHinweis(text) {
      hinweis.textContent = text;
      hinweis.hidden = false;
    },
  };
}
