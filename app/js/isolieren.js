// Isolieren: welche Objekte allein zu sehen sind. Rein, ohne DOM.

/** Typen mit einem eigenen Netz im Modell (Knochen, Muskel, Band, Gelenkknorpel); Teile und Punkte liegen auf Knochen. */
export const EIGENES_NETZ = new Set(["knochen", "muskel", "band", "knorpel"]);

/** Objekte einer Struktur: eine mit eigenem Netz selbst, sonst eine Kopie ihres Felds `knochen`; ohne Struktur keine. */
export function sichtbarVon(struktur) {
  if (!struktur) return [];
  return EIGENES_NETZ.has(struktur.typ) ? [struktur.id] : [...(struktur.knochen ?? [])];
}

/** Keine Isolierung: alles ist zu sehen. */
export const AUS = Object.freeze({ an: false, ids: Object.freeze([]) });

/** Isolierung nach einer neuen Auswahl. Ist sie an, wechselt sie zu den Objekten der Auswahl. Eine aufgehobene
 *  Auswahl (null) oder eine Struktur ohne Objekte lässt sie, wie sie ist; ist sie aus, bleibt sie aus. */
export function nachAuswahl(isolierung, struktur) {
  const ids = sichtbarVon(struktur);
  if (!isolierung.an || !ids.length) return isolierung;
  return { an: true, ids };
}
