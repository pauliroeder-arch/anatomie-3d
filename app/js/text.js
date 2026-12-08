// Reine Textfunktionen ohne DOM.

/** Für Vergleiche: klein, ä→ae, ö→oe, ü→ue, ß→ss, übrige Akzente weg, Satzzeichen und Bindestriche → Leerzeichen,
 *  Leerraum zusammengefasst. */
export function normalisiere(text) {
  return String(text ?? "")
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
