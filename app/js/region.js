// Regions-Filter: Das Feld `region` der Strukturen (fein: „Oberarm“, „Fuß“, „Plexus sacralis“ …) wird auf drei Gruppen
// abgebildet: Obere Extremität, Untere Extremität, Rumpf. Rein, ohne DOM.

export const GRUPPEN = { alle: "Alle", obere: "Obere Extremität", untere: "Untere Extremität", rumpf: "Rumpf", kopf: "Kopf & Hals" };

// Schultergürtel und Beckengürtel zählen zur jeweiligen Extremität (so stehen sie in den Lehrbüchern und so entspringen
// dort die Muskeln); Wirbelsäule, Brustkorb, Bauch und Organe sind Rumpf.
const OBERE = /^(Hand|Handmuskeln|Oberarm|Oberarmmuskeln|Unterarm.*|Ellenbogen.*|Schulter.*|Akromioklavikulargelenk|Sternoklavikulargelenk|Daumensattelgelenk|Finger.*|Mittelgelenk .+|distales Handgelenk|proximales Handgelenk|proximales Radioulnargelenk|Plexus brachialis)$/;
const UNTERE = /^(Fuß|Kurze Fußmuskeln|Femur|Hüfte|Hüftgelenk|Hüft- und Gesäßmuskeln|Becken|ISG|Adduktoren|Knie.*|Unterschenkel|Sprunggelenk.*|Oberes Sprunggelenk|Unteres Sprunggelenk.*|Chopart-Gelenklinie|Lisfranc-Gelenklinie|Tibiofibulargelenk|Zehen.*|Großzehen.*|Plexus lumbalis|Plexus sacralis)$/;
const KOPF = /^(Kopf|Hals|Mimische Muskeln|Augenmuskeln|Zunge und Rachen|Kehlkopfmuskeln|Hirnnerven)$/;
const RUMPF = /^(Rumpf|Brustkorb|Brustraum|Wirbelsäule|Bauchmuskeln|Atemmuskeln|Beckenboden|Rückenmuskeln.*|Oberbauch|Darm|Harnorgane|Plexus cervicalis)$/;

/** Gruppe zum Wert des Felds `region`: „obere“, „untere“, „rumpf“, „kopf“; null, wenn unklar (die Struktur bleibt dann sichtbar). */
export function gruppeVonRegion(region) {
  const text = String(region ?? "").trim();
  if (OBERE.test(text)) return "obere";
  if (UNTERE.test(text)) return "untere";
  if (RUMPF.test(text)) return "rumpf";
  if (KOPF.test(text)) return "kopf";
  return null;
}

/** Gruppe einer Struktur. Organe liegen im Rumpf (ihre Region „Becken“ meint den Beckenraum), außer den Organen
 *  von Kopf und Hals (Region „Kopf“ oder „Hals“: Gehirn, Auge, Zunge, Speicheldrüsen, Kehlkopf, Rachen, Schilddrüse). */
export function gruppeVon(struktur) {
  if (struktur?.typ === "organ") return gruppeVonRegion(struktur.region) === "kopf" ? "kopf" : "rumpf";
  return gruppeVonRegion(struktur?.region);
}

/** Gehört die Struktur zur gewählten Gruppe? „alle“ und unklare Strukturen: ja. Luft- und Speiseröhre haben einen Halsteil
 *  (`auch_region: "Hals"`): Sie gehören zum Rumpf und zusätzlich zu „Kopf & Hals“, jeweils als Ganzes. */
export function inRegion(struktur, gewaehlt) {
  if (!gewaehlt || gewaehlt === "alle") return true;
  const gruppe = gruppeVon(struktur);
  return gruppe === null || gruppe === gewaehlt || (Boolean(struktur?.auch_region) && gruppeVonRegion(struktur.auch_region) === gewaehlt);
}

/** IDs der Strukturen, die bei dieser Region ausgeblendet werden (nur Typen mit eigenem Netz zählen für die Ansicht). */
export function ausgeblendeteIds(strukturen, gewaehlt) {
  return strukturen.filter((s) => !inRegion(s, gewaehlt)).map((s) => s.id);
}

/** Region-Werte ohne Gruppe (für den Bericht und den Test). */
export function unklareRegionen(strukturen) {
  return [...new Set(strukturen.filter((s) => gruppeVon(s) === null).map((s) => s.region ?? "(leer)"))].sort();
}
