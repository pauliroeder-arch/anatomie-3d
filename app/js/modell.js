// Das Knochenmodell liegt als Asset beim Artefakt: claude.ai liefert .glb-Dateien nur so aus.
// Quelle ist app/models/knochen.glb. Nach einem neuen Modell: mit upload_asset hochladen und url und sha256 hier
// eintragen; test-js/modell.test.mjs vergleicht sha256 mit der Datei im Repo.
export const MODELL = {
  url: "/_blob/0def5c8e14252395059e5cc5501e4c06",
  sha256: "fb231d10e90e24f9edb2e85475be2a004e1991d49e8509796fda98650c242b4e",
  datei: "models/knochen.glb",
};
