// Die Modelle der Entwicklungsfassung (app/ mit mehreren Dateien). Die veröffentlichte Einzeldatei
// (npm run einzeldatei) bettet genau diese Dateien gepackt ein, siehe app/js/eingebettet.js.
export const MODELLE = {
  knochen: "models/knochen.glb",
  baender: "models/baender.glb",
  knorpel: "models/knorpel.glb",
  muskeln: "models/muskeln.glb",
  nerven: "models/nerven.glb",
  organe: "models/organe.glb",
};
// Dateien einer Ebene; ohne Eintrag die Datei mit dem Namen der Ebene. Der Gelenkknorpel liegt in eigener Datei
// (ungleich vereinfacht, siehe package.json), gehört aber zur Ebene Bänder.
export const DATEIEN_DER_EBENE = { baender: ["baender", "knorpel"] };
