// Baut die Einzeldatei für das Artefakt: dist/index.html mit Code, Inhalten und Modell in der Seite.
// Grund: Im Abfrage-Modus von claude.ai (Safari auf dem iPhone) trägt nur die Seite selbst den Zugangsschlüssel;
// jede weitere eigene Datei antwortet mit 403. three.js und die Schrift kommen weiter von ihren CDNs.
// Aufruf: npm run einzeldatei
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { MODELLE } from "../app/js/modell.js";

const APP = new URL("../app/", import.meta.url);
export const MODUL_SKRIPT = '<script type="module" src="js/main.js"></script>';
export const GRENZE = 16 * 1024 * 1024; // Bytes: so groß darf eine Artefakt-Seite höchstens sein
// Bytes: so groß darf die Seite höchstens sein, damit sie in der Claude-App öffnet (Stand 14.12.2026;
// die frühere Grenze für iOS vor 26.2 entfällt, das Gerät ist aktualisiert).
export const GROESSEN_GRENZE = 12_000_000;
// Modelle, die fehlen dürfen (Stufe 7: organe.glb entsteht in einem eigenen Schritt): Die Einzeldatei lässt sie dann
// weg, die Ebene zeigt in der App ihren Fehlerhinweis. Jedes andere fehlende Modell bricht den Bau ab.
export const OPTIONALE_MODELLE = new Set(["organe"]);

/** Setzt die Seite zusammen: Das Modul-Skript wird zum Bündel, Inhalte und Modelle kommen vor </body>,
 *  also nach dem sichtbaren Inhalt. Jedes Modell wird gzip-gepackt (der Browser entpackt es erst, wenn er es
 *  braucht). Bricht ab, wenn etwas davon nicht sicher in die Seite passt. */
export function baueSeite({ html, code, daten, touren, modelle }) {
  if (html.split(MODUL_SKRIPT).length !== 2) throw new Error(`app/index.html: ${MODUL_SKRIPT} genau einmal erwartet`);
  if (html.split("</body>").length !== 2) throw new Error("app/index.html: </body> genau einmal erwartet");
  for (const folge of ["</script", "<!--"]) {
    if (code.toLowerCase().includes(folge)) throw new Error(`Bündel enthält ${folge}: so kann es nicht in die Seite`);
  }
  const eingebettet = Object.entries(modelle).map(([name, bytes]) => {
    if (!/^[a-z]+$/.test(name)) throw new Error(`Modellname ${JSON.stringify(name)}: nur Kleinbuchstaben erlaubt`);
    const gepackt = gzipSync(bytes, { level: 9 }).toString("base64");
    return `<script type="application/octet-stream" id="modell-${name}">${gepackt}</script>\n`;
  });
  // Erst </body>, dann der Code: Ein „</body>“ im Code bliebe so unberührt. Ersetzen per Funktion, sonst
  // blieben Folgen wie $& im Code nicht, was sie sind.
  const seite = html
    .replace(
      "</body>",
      () =>
        `<script type="application/json" id="daten">${JSON.stringify(daten).replaceAll("<", "\\u003c")}</script>\n` +
        (touren ? `<script type="application/json" id="daten-touren">${JSON.stringify(touren).replaceAll("<", "\\u003c")}</script>\n` : "") +
        eingebettet.join("") +
        "</body>",
    )
    .replace(MODUL_SKRIPT, () => `<script type="module">\n${code}</script>`);
  const bytes = Buffer.byteLength(seite);
  if (bytes > GRENZE) throw new Error(`Seite hat ${(bytes / 2 ** 20).toFixed(1)} MiB, erlaubt sind 16 MiB`);
  return seite;
}

/** Adressen in src, href und url(), die auf die eigene Adresse zeigen (relativ oder ab /). Inhalte von
 *  <script>-Elementen zählen nicht: Code und eingebettete Daten sind keine Adressen der Seite. */
export function eigeneAdressen(html) {
  const ohneSkriptinhalt = html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, "$1</script>");
  const adressen = [];
  for (const treffer of ohneSkriptinhalt.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']|url\(\s*["']?([^"')]+)/gi)) {
    const adresse = (treffer[1] ?? treffer[2]).trim();
    if (!/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(adresse)) adressen.push(adresse);
  }
  return adressen;
}

/** Baut die Einzeldatei aus app/: Code mit esbuild gebündelt (three.js bleibt extern, über die Import-Map). */
export async function baueEinzeldatei() {
  const namen = Object.keys(MODELLE);
  const [html, daten, touren, buendel, ...dateien] = await Promise.all([
    readFile(new URL("index.html", APP), "utf8"),
    readFile(new URL("data/strukturen.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/touren.json", APP), "utf8").then(JSON.parse),
    build({
      entryPoints: [fileURLToPath(new URL("js/main.js", APP))],
      bundle: true,
      format: "esm",
      charset: "utf8",
      external: ["three", "three/addons/*"],
      write: false,
      logLevel: "silent",
    }),
    ...namen.map((name) =>
      readFile(new URL(MODELLE[name], APP)).catch((fehler) => {
        if (fehler.code !== "ENOENT" || !OPTIONALE_MODELLE.has(name)) throw fehler;
        console.warn(`Hinweis: app/${MODELLE[name]} fehlt, die Einzeldatei bekommt die Ebene ${name} ohne Modell.`);
        return null;
      }),
    ),
  ]);
  const modelle = Object.fromEntries(namen.flatMap((name, i) => (dateien[i] ? [[name, dateien[i]]] : [])));
  const seite = baueSeite({ html, code: buendel.outputFiles[0].text, daten, touren, modelle });
  const eigene = eigeneAdressen(seite);
  if (eigene.length) throw new Error(`Einzeldatei zeigt noch auf eigene Dateien: ${eigene.join(", ")}`);
  return seite;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const seite = await baueEinzeldatei();
  const ziel = new URL("../dist/index.html", import.meta.url);
  await mkdir(new URL(".", ziel), { recursive: true });
  await writeFile(ziel, seite);
  console.log(`dist/index.html geschrieben: ${(Buffer.byteLength(seite) / 2 ** 20).toFixed(1)} MiB`);
}
