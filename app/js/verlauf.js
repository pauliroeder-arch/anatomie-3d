// Verlauf der Auswahlen für den Zurück-Chip (rein, ohne DOM): höchstens MAX Einträge, keine Dopplungen hintereinander.
export const MAX = 20;

export function erstelleVerlauf() {
  let ids = [];
  return {
    /** Merkt die Struktur, von der aus gesprungen wird. */
    schiebe(id) {
      if (!id || ids.at(-1) === id) return;
      ids.push(id);
      if (ids.length > MAX) ids = ids.slice(-MAX);
    },
    /** Nimmt die letzte Struktur aus dem Verlauf (null, wenn leer). */
    nimm() {
      return ids.pop() ?? null;
    },
    letzte: () => ids.at(-1) ?? null,
    leere() {
      ids = [];
    },
    get laenge() {
      return ids.length;
    },
  };
}
