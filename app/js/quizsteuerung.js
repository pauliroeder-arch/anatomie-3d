// Quiz-Steuerung: verbindet Atlas, Oberfläche und Quiz-Logik. Hier: Schalter und freies Üben.
import { abfragbar, bauePruefkontext, frage, frageRichtig, werte } from "./quiz.js";

/** `atlas` wie in main.js, `ui` = baueOberflaeche, `strukturen` = alle Strukturen der Inhalte.
 *  `zufall` ist für die Runde (Task 8) vorgesehen. */
export function erstelleQuiz({ atlas, ui, strukturen, zufall = Math.random }) {
  const kontext = bauePruefkontext(strukturen);
  let an = false;
  let aktuell = null;

  /** Ohne Quiz-Frage: Auswahl weg, Karte zu. */
  function zu() {
    aktuell = null;
    ui.quizKarte.verberge();
    atlas.waehle(null, { karte: false });
  }

  function loeseAuf(struktur, fragenDaten, antworten) {
    let wertungen = werte(fragenDaten, antworten, struktur, kontext);
    const beiSchliessen = () => tipp(null);
    // Jetzt darf das Namensschild erscheinen.
    atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: true });
    const zeichne = () =>
      ui.quizKarte.zeigeWertung(fragenDaten, wertungen, {
        beiWertung(feld, richtig) {
          wertungen = wertungen.map((w) => (w.feld === feld ? { ...w, richtig } : w));
          zeichne();
        },
        karteZeilen: [...(struktur.kern ?? []), ...(struktur.mehr ?? [])],
        knoepfe: [{ text: "Karte zeigen", aktion: () => atlas.waehle(struktur.id, { fliegen: false }) }],
        beiSchliessen,
      });
    zeichne();
  }

  function tipp(id) {
    if (!an) return;
    if (!id) return zu();
    const struktur = kontext.nachId.get(id);
    if (!struktur) {
      aktuell = null;
      return atlas.waehle(id, { fliegen: false });
    }
    if (!abfragbar(struktur)) {
      aktuell = null;
      return atlas.waehle(id, { fliegen: false, zusatz: "Knorpel wird nicht abgefragt." });
    }
    const fragenDaten = frage(struktur);
    aktuell = struktur.id;
    atlas.waehle(struktur.id, { fliegen: false, karte: false, schild: false });
    ui.quizKarte.zeigeFrage(fragenDaten, {
      beiAufloesen: (antworten) => loeseAuf(struktur, fragenDaten, antworten),
      beiSchliessen: () => tipp(null),
    });
  }

  function setzeAn(neu) {
    neu = Boolean(neu);
    if (neu === an) return;
    an = neu;
    if (an) {
      ui.setzeQuiz(true);
      aktuell = null;
      ui.quizKarte.verberge();
      atlas.waehle(null);
      atlas.setzeTippZiel((id) => tipp(id));
      ui.zeigeQuizStand({ text: "Tippe eine Struktur an." });
    } else {
      aktuell = null;
      atlas.setzeTippZiel(null);
      ui.setzeQuiz(false);
      ui.quizKarte.verberge();
      atlas.waehle(null, { karte: false });
    }
  }

  return { an: () => an, setzeAn, tipp, aktuelleId: () => aktuell };
}
