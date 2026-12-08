// Eingebettete Teile der Einzeldatei (npm run einzeldatei): Inhalte und Modell stehen dann in der Seite selbst.
// Grund: Im Abfrage-Modus von claude.ai (Safari auf dem iPhone) scheitert jede weitere eigene Datei mit 403.

/** Inhalte aus <script type="application/json" id="daten">; null, wenn die Seite keine eingebettet hat. */
export function eingebetteteDaten(dokument) {
  const element = dokument.getElementById("daten");
  return element ? JSON.parse(element.textContent) : null;
}

/** Modell aus <script type="application/octet-stream" id="modell-daten"> (Base64); null, wenn keins eingebettet ist. */
export function eingebettetesModell(dokument) {
  const element = dokument.getElementById("modell-daten");
  if (!element) return null;
  const binaer = atob(element.textContent);
  const bytes = new Uint8Array(binaer.length);
  for (let i = 0; i < binaer.length; i += 1) bytes[i] = binaer.charCodeAt(i);
  return bytes.buffer;
}
