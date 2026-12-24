// Ebene „Organe“: Strukturen mit `typ: "organ"` an die Form der anderen Ebenen angleichen. Rein, ohne DOM.

/** Systeme der Organe in den Inhalten (`system`); die Farben dazu stehen im Viewer. */
export const ORGAN_SYSTEME = [
  "Brustraum", "Oberbauch", "Darm", "Harnorgane", "Becken",
  // Kopf und Hals (P5b): je Organgruppe ein Farbton
  "Gehirn", "Auge", "Zunge", "Speicheldrüsen", "Kehlkopf", "Rachen", "Schilddrüse",
  // Nervenebene: Gehirn und Rückenmark (ZNS), Wurzeln, Spinalganglien und Cauda equina (PNS)
  "Rückenmark", "Spinalnerven",
];

/** Kartenzeilen eines Organs stehen in `karte` (Schnittstelle von Stufe 7), die anderen Typen nennen sie `kern`.
 *  Organe bekommen `ebene: "organe"` und `kern`, falls die Daten sie nicht schon mitbringen; alles andere bleibt. */
export function normalisiereOrgane(strukturen) {
  return strukturen.map((struktur) =>
    struktur.typ === "organ" ? { ...struktur, ebene: struktur.ebene ?? "organe", kern: struktur.kern ?? struktur.karte ?? [] } : struktur,
  );
}

/** Gewebe-Schlüssel im Viewer für ein Organ: je System ein eigener Farbton, unbekannte Systeme bekommen den Grundton.
 *  `durchsichtig` (Pleura): dauerhaft durchscheinend, damit das umhüllte Organ sichtbar bleibt. */
export function organGewebe(system, durchsichtig = false) {
  if (durchsichtig) return "organ-durchsichtig";
  return ORGAN_SYSTEME.includes(system) ? `organ-${system.toLowerCase()}` : "organ";
}
