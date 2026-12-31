import { entpackeZwillinge } from "./zwillinge.js";

// Eingebettete Teile der Einzeldatei (npm run einzeldatei): Inhalte und Modell stehen dann in der Seite selbst.
// Grund: Im Abfrage-Modus von claude.ai (Safari auf dem iPhone) scheitert jede weitere eigene Datei mit 403.

// Die häufigsten Anfänge der Quellenadressen stehen in der Seite nur als Kürzel (zusammen rund 30 KB).
const KUERZEL = [["\u00a7d\u00a7", "https://flexikon.doccheck.com/de/"], ["\u00a7w\u00a7", "https://de.wikipedia.org/wiki/"]];
/** JSON-Text für die Seite, ohne „<“, das ein <script> beenden könnte. */
export const jsonFuerSeite = (daten) => KUERZEL.reduce((text, [kurz, lang]) => {
  if (text.includes(kurz)) throw new Error(`Inhalte enthalten das Kürzel ${kurz}`);
  return text.replaceAll(lang, kurz);
}, JSON.stringify(daten).replaceAll("<", "\\u003c"));
/** Gegenstück: liest den Inhalt eines solchen <script>. */
export const liesJson = (text) => JSON.parse(KUERZEL.reduce((t, [kurz, lang]) => t.replaceAll(kurz, lang), text));

/** Inhalte aus <script type="application/json" id="daten">; null, wenn die Seite keine eingebettet hat. */
export function eingebetteteDaten(dokument) {
  const element = dokument.getElementById("daten");
  return element ? entpackeZwillinge(liesJson(element.textContent)) : null;
}

/** Adressen der Modelle (Artifact-Assets) aus <script type="application/json" id="modell-urls">: Name → URL;
 *  null, wenn die Seite keine nennt. */
export function modellUrls(dokument) {
  const element = dokument.getElementById("modell-urls");
  return element ? JSON.parse(element.textContent) : null;
}

/** Modell mit diesem Namen aus <script type="application/octet-stream" id="modell-<name>">: Base64 einer
 *  gzip-Datei, im Browser entpackt. null, wenn keins eingebettet ist (Entwicklungsfassung). */
export async function eingebettetesModell(dokument, name) {
  const element = dokument.getElementById(`modell-${name}`);
  if (!element) return null;
  if (typeof DecompressionStream !== "function") {
    throw new Error("Dieser Browser kann das Modell nicht entpacken. Bitte den Browser aktualisieren.");
  }
  const binaer = atob(element.textContent);
  const bytes = new Uint8Array(binaer.length);
  for (let i = 0; i < binaer.length; i += 1) bytes[i] = binaer.charCodeAt(i);
  const entpackt = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(entpackt).arrayBuffer();
}
