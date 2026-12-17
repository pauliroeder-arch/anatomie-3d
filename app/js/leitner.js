// Wiederholungsplan (Leitner): Bewertungen, Fächer und Fälligkeit. Rein, ohne DOM und ohne Uhr: der Tag kommt von außen.

/** Selbstbewertung nach dem Auflösen, in der Reihenfolge der Knöpfe. */
export const NOTEN = [
  { id: "nochmal", text: "Nochmal" },
  { id: "schwer", text: "Schwer" },
  { id: "gut", text: "Gut" },
  { id: "leicht", text: "Leicht" },
];

/** Vorgabe beim Auflösen: falsch → „Nochmal“, richtig → „Gut“, noch offen → keine. */
export function vorgabe(richtig) {
  return richtig === true ? "gut" : richtig === false ? "nochmal" : null;
}
