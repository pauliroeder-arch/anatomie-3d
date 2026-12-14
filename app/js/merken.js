// Gemerkte Strukturen: Liste von IDs in localStorage (try/catch); ohne Speicher gilt sie für die Sitzung.
const SCHLUESSEL = "atlas.gemerkt";

export function erstelleMerken({ speicher } = {}) {
  const holeSpeicher = () => {
    try {
      return speicher ?? localStorage;
    } catch {
      return null;
    }
  };
  let ids = [];
  try {
    const roh = JSON.parse(holeSpeicher()?.getItem(SCHLUESSEL) ?? "[]");
    if (Array.isArray(roh)) ids = roh.filter((id) => typeof id === "string");
  } catch {
    /* kaputter oder fehlender Speicher: leer anfangen */
  }
  const sichere = () => {
    try {
      holeSpeicher()?.setItem(SCHLUESSEL, JSON.stringify(ids));
    } catch {
      /* ohne Speicher gilt das Merken nur in dieser Sitzung */
    }
  };
  return {
    gemerkt: (id) => ids.includes(id),
    /** Schaltet um und gibt den neuen Stand zurück. Neu Gemerktes steht vorn. */
    umschalten(id) {
      const an = !ids.includes(id);
      ids = an ? [id, ...ids] : ids.filter((x) => x !== id);
      sichere();
      return an;
    },
    liste: () => [...ids],
  };
}
