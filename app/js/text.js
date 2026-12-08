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

/** „**A:** Gluteus medius“ → [{text: "A:", fett: true}, {text: " Gluteus medius", fett: false}].
 *  Ein Stern-Paar ohne Gegenstück bleibt als Text stehen; leere Teile fallen weg. */
export function fettTeile(text) {
  const teile = [];
  const quelle = String(text ?? "");
  const muster = /\*\*(.+?)\*\*/g;
  let rest = 0;
  for (const treffer of quelle.matchAll(muster)) {
    if (treffer.index > rest) teile.push({ text: quelle.slice(rest, treffer.index), fett: false });
    teile.push({ text: treffer[1], fett: true });
    rest = treffer.index + treffer[0].length;
  }
  if (rest < quelle.length) teile.push({ text: quelle.slice(rest), fett: false });
  return teile;
}
