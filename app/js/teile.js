// Teilfragen einzeln merken: welche Teile einer Karte (Name, Ursprung, Ansatz, Innervation, Funktion, versorgte Muskeln)
// zuletzt nicht saßen. Die Wiederholung fragt nur sie. Rein, ohne DOM; gespeichert als `offen` an der Karte (fortschritt.js).
export const TEILE = ["name", "U", "A", "I", "Funktion", "M"];
export const TEIL_NAME = { name: "Name", U: "Ursprung", A: "Ansatz", I: "Innervation", Funktion: "Funktion", M: "Muskeln" };
export const MIN_OFFEN = 3; // ab so vielen Muskeln lohnt sich eine eigene Runde zu einem Teil
const HOCH = new Set(["gut", "leicht"]);

/** Offene Teile aus gespeicherten Daten: nur Bekanntes, jedes einmal, in fester Reihenfolge. */
export const leseOffen = (roh) => (Array.isArray(roh) ? TEILE.filter((t) => roh.includes(t)) : []);

const nurDiese = (offen, teile) => leseOffen(offen).filter((t) => teile.includes(t));

/** Karte fürs Speichern: { fach, faellig, z } und nur, wenn etwas offen ist, `offen`. */
export function karteRein({ fach, faellig, z, offen }) {
  const teile = leseOffen(offen);
  return { fach, faellig, z, ...(teile.length ? { offen: teile } : {}) };
}

/** Offene Teile nach einer Antwort: richtig Beantwortetes ist erledigt, Falsches offen, nicht Gefragtes bleibt.
 *  `wertungen` = [{ feld, richtig }]. `teile`: die Teile dieser Karte; was sie nicht (mehr) hat, kann niemand nachholen. */
export function offenNach(alt, wertungen, teile = TEILE) {
  const offen = new Set(nurDiese(alt, teile));
  for (const { feld, richtig } of wertungen) {
    if (richtig === true) offen.delete(feld);
    else if (richtig === false) offen.add(feld);
  }
  return leseOffen([...offen]);
}

/** Offene Teile, die diesmal gar nicht gefragt wurden. */
export const ungefragt = (alt, wertungen, teile = TEILE) => nurDiese(alt, teile).filter((t) => !wertungen.some((w) => w.feld === t));

/** Bleibt Ungefragtes offen, steigt die Karte nicht: aus „Gut“ und „Leicht“ wird „Schwer“ (gleiches Fach). */
export const noteMitRest = (note, rest) => (rest.length && HOCH.has(note) ? "schwer" : note);

/** Die Frage nur mit ihren offenen Teilen; `teile` nennt sie (die Funktion hat in quiz.js kein eigenes Feld). Ist nichts
 *  offen oder alles, bleibt die Frage ganz. Ohne den Namen steht er als Überschrift da: Er war ja schon richtig. */
export function nurOffene(fragenDaten, offen, alleTeile, name) {
  const teile = nurDiese(offen, alleTeile);
  if (!teile.length || teile.length === alleTeile.length) return fragenDaten;
  return { ...fragenDaten, teile, felder: fragenDaten.felder.filter((f) => teile.includes(f.name)), ...(teile.includes("name") ? {} : { ueberschrift: name }) };
}

/** Der Teil, der bei den meisten Muskeln offen ist: { teil, name, schluessel }; null unter MIN_OFFEN. Bei Gleichstand der
 *  frühere in der Reihenfolge der Karte. */
export function groessteLuecke(schluessel, karte) {
  const offenBei = ["U", "A", "I", "Funktion"].map((teil) => ({ teil, name: TEIL_NAME[teil], schluessel: schluessel.filter((k) => karte(k)?.offen?.includes(teil)) }));
  const beste = offenBei.reduce((a, b) => (b.schluessel.length > a.schluessel.length ? b : a));
  return beste.schluessel.length >= MIN_OFFEN ? beste : null;
}
