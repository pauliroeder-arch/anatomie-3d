// Ebene „Organe“: Strukturen mit `typ: "organ"` an die Form der anderen Ebenen angleichen. Rein, ohne DOM.

/** Systeme der Organe in den Inhalten (`system`); die Farben dazu stehen im Viewer. */
export const ORGAN_SYSTEME = ["Brustraum", "Oberbauch", "Darm", "Harnorgane", "Becken"];

/** Kartenzeilen eines Organs stehen in `karte` (Schnittstelle von Stufe 7), die anderen Typen nennen sie `kern`.
 *  Organe bekommen `ebene: "organe"` und `kern`, falls die Daten sie nicht schon mitbringen; alles andere bleibt. */
export function normalisiereOrgane(strukturen) {
  return strukturen.map((struktur) =>
    struktur.typ === "organ" ? { ...struktur, ebene: struktur.ebene ?? "organe", kern: struktur.kern ?? struktur.karte ?? [] } : struktur,
  );
}

/** Gewebe-Schlüssel im Viewer für ein Organ: je System ein eigener Farbton, unbekannte Systeme bekommen den Grundton. */
export function organGewebe(system, durchsichtig = false) {
  const gewebe = ORGAN_SYSTEME.includes(system) ? `organ-${system.toLowerCase()}` : "organ";
  return durchsichtig ? `${gewebe}${DURCHSICHTIG}` : gewebe;
}

/** Endung des Gewebe-Schlüssels für Organe mit `durchsichtig: true` (Pleura): dauerhaft halbtransparent. */
export const DURCHSICHTIG = "-durchsichtig";
/** Deckkraft solcher Organe, damit die Lunge darunter sichtbar bleibt. */
export const DURCHSICHTIG_DECKKRAFT = 0.25;
