// Mündliche Prüfung über ein ganzes Gelenk: „Welche Knochen bilden das Kniegelenk? Welche Bänder hat es?“ Rein, ohne DOM.
// Knochen und Bänder kommen aus dem Pool des Gelenks (fokus.js). Nur Gelenke, deren Bänder dort eindeutig zugeordnet sind:
// Bei den Sprunggelenken teilen sich drei Gelenke eine Region, dort würde Falsches als richtig gelten.
import { schluessel } from "./pruefen.js";

export const GELENKE = ["hueftgelenk", "kniegelenk", "art-humeri", "art-cubiti", "art-acromioclavicularis", "art-sternoclavicularis"];

/** Übliche kürzere Namen, die auf keiner Karte als Suchwort stehen. */
const AUCH = {
  "Manubrium sterni": ["Sternum", "Brustbein"],
  "Lig. collaterale tibiale": ["Innenband"],
  "Lig. collaterale fibulare": ["Außenband"],
};
/** Mehrzahl, die mehrere Bänder zugleich nennt; zählt nur genau so geschrieben, sonst gälte „vorderes Kreuzband“ für beide. */
const MEHRZAHL = {
  "Lig. cruciatum anterius": ["Kreuzbänder", "Ligg. cruciata"], "Lig. cruciatum posterius": ["Kreuzbänder", "Ligg. cruciata"],
  "Lig. collaterale tibiale": ["Seitenbänder", "Kollateralbänder", "Ligg. collateralia"], "Lig. collaterale fibulare": ["Seitenbänder", "Kollateralbänder", "Ligg. collateralia"],
  "Lig. glenohumerale superius": ["Ligg. glenohumeralia"], "Lig. glenohumerale medium": ["Ligg. glenohumeralia"], "Lig. glenohumerale inferius": ["Ligg. glenohumeralia"],
};
const ohneZusatz = (latein) => latein.replace(/\s*\([^)]*\)$/, "");

/** Strukturen → Erwartetes für `bewerteListe`: { name, auch, mehrzahl, ids }. Suchwörter, die mehrere meinen, zählen nicht. */
function erwartetAus(strukturen) {
  const nachKey = new Map();
  for (const s of strukturen) {
    const key = schluessel(s);
    if (nachKey.has(key)) nachKey.get(key).ids.push(s.id);
    else nachKey.set(key, { s, ids: [s.id] });
  }
  const alle = [...nachKey.values()];
  const zahl = (wort) => alle.filter(({ s }) => s.suchbegriffe?.includes(wort)).length;
  return alle.map(({ s, ids }) => {
    const name = ohneZusatz(s.latein);
    return { name, auch: [s.deutsch, ...(s.suchbegriffe ?? []).filter((w) => zahl(w) === 1), ...(AUCH[name] ?? [])].filter(Boolean), mehrzahl: MEHRZAHL[name] ?? [], ids };
  });
}

/** Gespräch zu einem Gelenk; null, wenn Knochen oder Bänder fehlen. `gelenk` aus den Daten, `pool` aus fokus.js. */
export function gelenkGespraech(gelenk, pool, nachId) {
  if (!GELENKE.includes(gelenk?.id) || !pool) return null;
  const hole = (ids) => ids.map((id) => nachId.get(id)).filter((s) => s && s.im_skript !== false);
  const knochen = erwartetAus(hole(pool.gruppen.knochen));
  const baenderStrukturen = hole(pool.gruppen.baender).filter((s) => /^Ligg?\. /.test(s.latein));
  const baender = erwartetAus(baenderStrukturen);
  if (knochen.length < 2 || baender.length < 2) return null;
  const sicht = [...pool.gruppen.knochen, ...pool.gruppen.baender];
  const schritt = { art: "liste", nachfrage: true, benannt: true, sicht };
  return {
    key: `gelenk:${gelenk.id}`,
    struktur: { id: gelenk.id, typ: "gelenk", latein: gelenk.latein, deutsch: gelenk.deutsch, region: baenderStrukturen[0].region, kern: [], mehr: [], quellen: gelenk.quellen ?? [] },
    schluessel: baenderStrukturen.map(schluessel),
    schritte: [
      { ...schritt, id: "bildet", feld: "partner", erwartet: knochen, mindestens: knochen.length, frage: `Welche Knochen bilden das ${gelenk.deutsch}?` },
      { ...schritt, id: "baender", feld: "baender", erwartet: baender, mindestens: Math.min(3, baender.length), einer: "ein weiteres", frage: `Welche Bänder hat das ${gelenk.deutsch}?${baender.length > 3 ? " Nennen Sie drei." : ""}` },
    ],
  };
}

/** Gehört eine Bewegungsgruppe (aufzaehlen.js) zu diesem Gelenk? Ihr `gelenk` heißt z. B. „Kniegelenk (Art. genus)“. */
export const gehoertZumGelenk = (gruppe, gelenk) => Boolean(gruppe.gelenk?.includes(`(${gelenk.latein})`));
