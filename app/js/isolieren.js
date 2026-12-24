// Isolieren: welche Objekte allein zu sehen sind. Rein, ohne DOM.

/** Typen mit einem eigenen Netz im Modell (Knochen, Muskel, Band, Gelenkknorpel, Nerv, Organ); Teile und Punkte liegen auf Knochen. */
export const EIGENES_NETZ = new Set(["knochen", "muskel", "band", "knorpel", "nerv", "organ"]);

/** Objekte einer Struktur: eine mit eigenem Netz selbst, sonst eine Kopie ihres Felds `knochen`; ohne Struktur keine.
 *  Ein Nerv bringt seinen konstruierten Knoten (`<id>__konstruiert`, falls das Modell ihn hat) und sein
 *  Versorgungsgebiet (volle und schwache Muskeln) mit. */
export function sichtbarVon(struktur) {
  if (!struktur) return [];
  if (struktur.typ === "nerv") {
    return [struktur.id, `${struktur.id}__konstruiert`, ...(struktur.gebiet ?? []), ...(struktur.gebiet_schwach ?? [])];
  }
  return EIGENES_NETZ.has(struktur.typ) ? [struktur.id] : [...(struktur.knochen ?? [])];
}

/** Keine Isolierung: alles ist zu sehen. */
export const AUS = Object.freeze({ an: false, ids: Object.freeze([]) });

/** Isolierung nach einer neuen Auswahl. Ist sie an, wechselt sie zu den Objekten der Auswahl. Eine aufgehobene
 *  Auswahl (null) oder eine Struktur ohne Objekte lässt sie, wie sie ist; ist sie aus, bleibt sie aus. */
export function nachAuswahl(isolierung, struktur) {
  const ids = sichtbarVon(struktur);
  if (!isolierung.an || isolierung.ebene || !ids.length) return isolierung; // eine isolierte Ebene bleibt, wie sie ist
  return { an: true, ids };
}
