// Übung „Rechts oder links?“: welche Knochen, welche Lage im Raum, welche Kapitel. Rein, ohne DOM; Ablauf in seitenblatt.js.

/** Knochen, deren Seite sich an der Form bestimmen lässt; Patella und Fibula sind dafür zu schwer. */
export const KNOCHEN = { Arm: ["Clavicula", "Scapula", "Humerus", "Radius", "Ulna"], Bein: ["Os coxae", "Femur", "Tibia", "Talus", "Calcaneus"] };
export const RUNDE = 5;
/** Eigener Schlüssel im Lernstand: Den Femur erkennen und seine Seite bestimmen sind zweierlei. */
export const schluesselVon = (latein) => `seite:${latein}`;

/** Alle Fragen: [{ schluessel, struktur, teil, rechts: ID, links: ID }]; nur Knochen, die es auf beiden Seiten gibt. */
export function vorratAus(strukturen) {
  const finde = (latein, seite) => strukturen.find((s) => s.typ === "knochen" && s.latein === latein && s.seite === seite);
  return Object.entries(KNOCHEN).flatMap(([teil, namen]) => namen.flatMap((latein) => {
    const [rechts, links] = [finde(latein, "rechts"), finde(latein, "links")];
    return rechts && links ? [{ schluessel: schluesselVon(latein), struktur: rechts, teil, rechts: rechts.id, links: links.id }] : [];
  }));
}

/** Kapitel für „Heute“: erst alle zusammen, dann Arm und Bein: [{ id, region, titel, schluessel }]. */
export function kapitelSeiten(vorrat) {
  const kapitel = (id, region, liste) => ({ id: `seiten|${id}`, region, titel: `Rechts oder links? · ${region}`, schluessel: liste.map((e) => e.schluessel) });
  if (!vorrat.length) return [];
  return [kapitel("alle", "Alle Knochen", vorrat), ...Object.keys(KNOCHEN).map((teil) => kapitel(teil, teil, vorrat.filter((e) => e.teil === teil)))].filter((k) => k.schluessel.length);
}

/** Zufällige Drehung im Raum als Quaternion [x, y, z, w], jede Lage gleich wahrscheinlich (Shoemake). */
export function zufallsLage(zufall = Math.random) {
  const [u, a, b] = [zufall(), zufall() * 2 * Math.PI, zufall() * 2 * Math.PI];
  const [k, g] = [Math.sqrt(1 - u), Math.sqrt(u)];
  return [k * Math.sin(a), k * Math.cos(a), g * Math.sin(b), g * Math.cos(b)];
}
export const zufallsSeite = (zufall = Math.random) => (zufall() < 0.5 ? "links" : "rechts");
