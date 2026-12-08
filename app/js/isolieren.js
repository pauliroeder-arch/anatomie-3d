// Isolieren: welche Knochen allein zu sehen sind. Rein, ohne DOM.

/** Knochen einer Struktur: ein Knochen selbst, sonst eine Kopie ihres Felds `knochen`; ohne Struktur keine. */
export function knochenVon(struktur) {
  if (!struktur) return [];
  return struktur.typ === "knochen" ? [struktur.id] : [...(struktur.knochen ?? [])];
}

/** Keine Isolierung: alles ist zu sehen. */
export const AUS = Object.freeze({ an: false, knochen: Object.freeze([]) });

/** Isolierung nach einer neuen Auswahl. Ist sie an, wechselt sie zu den Knochen der Auswahl. Eine aufgehobene
 *  Auswahl (null) oder eine Struktur ohne Knochen lässt sie, wie sie ist; ist sie aus, bleibt sie aus. */
export function nachAuswahl(isolierung, struktur) {
  const knochen = knochenVon(struktur);
  if (!isolierung.an || !knochen.length) return isolierung;
  return { an: true, knochen };
}
