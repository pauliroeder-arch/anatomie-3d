// Das Knochenmodell liegt als Asset beim Artefakt: claude.ai liefert .glb-Dateien nur so aus.
// Quelle ist app/models/knochen.glb. Nach einem neuen Modell: mit upload_asset hochladen und url und sha256 hier
// eintragen; test-js/modell.test.mjs vergleicht sha256 mit der Datei im Repo.
export const MODELL = {
  url: "/_blob/0def5c8e14252395059e5cc5501e4c06",
  sha256: "83164298ee5ba49013abd86a4b2c7bc96b40b82eb47762256b779205723c9809",
  datei: "models/knochen.glb",
};
