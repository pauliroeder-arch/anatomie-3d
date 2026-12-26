// „Fragen aus der Schule“ im Startblatt der mündlichen Prüfung: aufschreiben, ändern, löschen. Gerechnet wird in eigenefragen.js.
// Der Knoten bleibt beim Neuzeichnen derselbe: Eine halb geschriebene Frage geht nicht verloren. Eigene Texte kommen nur per textContent
// und value in die Seite.
import { MAX_ANTWORT, MAX_FRAGE, MAX_FRAGEN, fragenVon } from "./eigenefragen.js";
import { STOFF_TEXT } from "./terminblatt.js";

export function erstelleFragenblatt({ dokument, fortschritt }) {
  const bau = (tag, klasse, text) => {
    const k = dokument.createElement(tag);
    if (klasse) k.className = klasse;
    if (text !== undefined) k.textContent = text;
    return k;
  };
  const taste = (klasse, text, aktion, id) => {
    const b = bau("button", klasse, text);
    b.type = "button";
    if (id) b.id = id;
    b.addEventListener("click", aktion);
    return b;
  };
  const textfeld = (id, name, laenge, zeilen) => {
    const f = bau("textarea", "pruef-antwort");
    Object.assign(f, { id, rows: zeilen, maxLength: laenge, placeholder: name });
    f.setAttribute("aria-label", name);
    f.addEventListener("input", () => {
      melde("");
      zeigeTasten();
    });
    return f;
  };

  const knoten = bau("details", "heute-termin eigene-fragen");
  knoten.id = "eigene-fragen";
  const kopf = bau("summary");
  const kopfText = bau("span");
  kopf.append(kopfText);
  const frage = textfeld("eigene-frage", "Was wurde gefragt?", MAX_FRAGE, 2);
  const antwort = textfeld("eigene-antwort", "Stichworte zur Antwort", MAX_ANTWORT, 3);
  const bereiche = bau("div", "termin-stoff");
  bereiche.setAttribute("role", "group");
  bereiche.setAttribute("aria-label", "Bereich");
  const bereichTasten = Object.entries(STOFF_TEXT).map(([id, text]) => {
    const b = taste("", text, () => {
      bereich = bereich === id ? null : id;
      zeigeTasten();
    });
    b.dataset.bereich = id;
    bereiche.append(b);
    return [id, b];
  });
  const status = bau("p", "termin-vorschau");
  status.id = "eigene-status";
  status.setAttribute("role", "status");
  const sichern = taste("termin-sichern", "Frage speichern", speichere, "eigene-sichern");
  const loeschen = taste("heute-leise", "Frage löschen", loesche, "eigene-loeschen");
  const neu = taste("heute-leise", "Neue Frage", () => {
    leere();
    melde("");
    frage.focus();
  }, "eigene-neu");
  const neben = bau("div", "eigene-neben");
  neben.append(neu, loeschen);
  const liste = bau("ul", "eigene-liste");
  liste.setAttribute("aria-label", "Gesammelte Fragen");
  const feld = bau("div", "termin-feld");
  feld.append(frage, antwort, bereiche, status, sichern, neben);
  knoten.append(kopf, feld, liste);

  let offen = null; // Kennung der Frage, die gerade geändert wird
  let bereich = null;
  const melde = (text) => (status.textContent = text);
  function leere() {
    offen = null;
    bereich = null;
    frage.value = "";
    antwort.value = "";
    zeichne();
  }
  function speichere() {
    const vorher = fragenVon(fortschritt.heute()).length;
    if (offen === null && vorher >= MAX_FRAGEN) return melde(`Mehr als ${MAX_FRAGEN} Fragen passen nicht. Lösche erst eine alte.`);
    fortschritt.setzeFrage({ id: offen ?? undefined, frage: frage.value, antwort: antwort.value, bereich });
    leere();
    melde("Gespeichert. Sie kommt in deinen nächsten Gesprächen dran.");
  }
  /** Der Text bleibt im Feld stehen: Noch einmal speichern holt eine versehentlich gelöschte Frage zurück. */
  function loesche() {
    fortschritt.loescheFrage(offen);
    offen = null;
    zeichne();
    melde("Gelöscht. Mit „Frage speichern“ holst du sie zurück.");
    sichern.focus({ preventScroll: true });
  }
  function oeffne(f) {
    offen = f.id;
    bereich = f.bereich;
    frage.value = f.frage;
    antwort.value = f.antwort;
    melde("");
    zeichne();
    frage.focus({ preventScroll: true });
    feld.scrollIntoView?.({ block: "nearest" });
  }
  function zeigeTasten() {
    for (const [id, b] of bereichTasten) b.setAttribute("aria-pressed", String(bereich === id));
    sichern.disabled = !frage.value.trim();
    neben.hidden = offen === null;
  }

  function zeichne() {
    const alle = fragenVon(fortschritt.heute());
    if (offen !== null && !alle.some((f) => f.id === offen)) offen = null; // inzwischen auf einem anderen Gerät gelöscht
    kopfText.textContent = alle.length ? `Fragen aus der Schule (${alle.length})` : "Fragen aus der Schule";
    liste.replaceChildren(...alle.map((f) => {
      const li = bau("li");
      const b = taste("", f.frage, () => oeffne(f));
      if (f.id === offen) b.setAttribute("aria-current", "true");
      li.append(b);
      return li;
    }));
    liste.hidden = !alle.length;
    zeigeTasten();
  }
  return { knoten, zeichne };
}
