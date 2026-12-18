// Karteikarte: Inhalt von Vorder- und Rückseite, Tasten und Wischen. Rein, ohne DOM.
import { NOTEN } from "./leitner.js";
import { ART_NAME } from "./quiz.js";

/** Was auf die Karte kommt: `frage` (Vorderseite, nennt den Namen nie), `name` und `zeilen` (Rückseite: Kern und mehr),
 *  `quellen` (Titel der Quellen). `quellen` der Inhalte: Kennung → { titel, url }. */
export function karteninhalt(struktur, quellen = {}) {
  const titel = (struktur.quellen ?? []).map((k) => quellen[k]?.titel).filter(Boolean);
  return {
    frage: struktur.typ === "nerv" ? "Was weißt du über diesen Nerv?" : "Was weißt du über diese Struktur?",
    art: ART_NAME[struktur.typ] ?? "",
    name: struktur.deutsch ? `${struktur.latein} (${struktur.deutsch})` : struktur.latein,
    zeilen: [...(struktur.kern ?? []), ...(struktur.mehr ?? [])],
    quellen: [...new Set(titel)],
  };
}

/** Taste „1“ bis „4“ → Note (Nochmal, Schwer, Gut, Leicht); alles andere → null. */
export function noteVonTaste(taste) {
  const i = Number(taste) - 1;
  return Number.isInteger(i) && String(i + 1) === String(taste) && NOTEN[i] ? NOTEN[i].id : null;
}

/** Wischen: nach links → „Nochmal“, nach rechts → „Gut“; nur bei überwiegend waagerechter, ausreichend weiter Bewegung. */
export function noteVonWischen(dx, dy, schwelle = 64) {
  if (Math.abs(dx) < schwelle || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? "nochmal" : "gut";
}
