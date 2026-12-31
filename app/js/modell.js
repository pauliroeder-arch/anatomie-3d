// Die Modelle der Entwicklungsfassung (app/ mit mehreren Dateien). Die veröffentlichte Einzeldatei lädt sie als
// Artifact-Assets, deren Adressen scripts/modell-assets.json nennt (siehe app/js/eingebettet.js).
export const MODELLE = {
  knochen: "models/knochen.glb",
  baender: "models/baender.glb",
  knorpel: "models/knorpel.glb",
  muskeln: "models/muskeln.glb",
  nerven: "models/nerven.glb",
  organe: "models/organe.glb",
  haut: "models/haut.glb", // Körperoberfläche (P11), keine Ebene im Dock: Schalter im Ebenen-Blatt
  ansaetze: "models/ansaetze.glb", // Ursprungs- und Ansatzflächen am Knochen (app/js/ansaetze.js)
  gefaesse: "models/gefaesse.glb", // Arterien und Venen, ebenso (app/js/gefaesse.js)
  weiblich: "models/weiblich.glb", // Beckenorgane und Brustdrüse der Frau (app/js/weiblich.js)
  koerperform: "models/koerperform.glb", // Verschiebungsfeld für den weiblichen Körper (app/js/koerperform.js)
  faszien: "models/faszien.glb", // Faszien und Septen, nur rechts (app/js/faszien.js)
  lymphknoten: "models/lymphknoten.glb", // Lymphknotengruppen, paarige nur rechts (app/js/lymphknoten.js)
};
// Dateien einer Ebene; ohne Eintrag die Datei mit dem Namen der Ebene. Der Gelenkknorpel liegt in eigener Datei
// (ungleich vereinfacht, siehe package.json), gehört aber zur Ebene Bänder.
export const DATEIEN_DER_EBENE = { baender: ["baender", "knorpel"] };
