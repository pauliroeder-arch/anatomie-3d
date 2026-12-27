// Baut die Einzeldatei für das Artefakt: dist/index.html mit Code und Inhalten in der Seite; die Modelle liegen als
// Artifact-Assets (URLs in scripts/modell-assets.json), die Seite trägt nur ihre Adressen.
// Grund: Im Abfrage-Modus von claude.ai (Safari auf dem iPhone) trägt nur die Seite selbst den Zugangsschlüssel;
// jede weitere eigene Datei antwortet mit 403. three.js und die Schrift kommen weiter von ihren CDNs.
// Aufruf: npm run einzeldatei
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build, transformSync } from "esbuild";
import { MODELLE } from "../app/js/modell.js";
import { packeZwillinge } from "../app/js/zwillinge.js";

const APP = new URL("../app/", import.meta.url);
export const VERSION_META = '<meta name="version" content="entwicklung">';
export const MODUL_SKRIPT = '<script type="module" src="js/main.js"></script>';
export const GRENZE = 16 * 1024 * 1024; // Bytes: so groß darf eine Artefakt-Seite höchstens sein
// Bytes: so groß darf die Seite höchstens sein, damit sie in der Claude-App öffnet (Stand 14.12.2026;
// die frühere Grenze für iOS vor 26.2 entfällt, das Gerät ist aktualisiert).
export const GROESSEN_GRENZE = 12_000_000;
// Modelle, die fehlen dürfen (Stufe 7: organe.glb entsteht in einem eigenen Schritt): Die Einzeldatei lässt sie dann
// weg, die Ebene zeigt in der App ihren Fehlerhinweis. Jedes andere fehlende Modell bricht den Bau ab.
export const OPTIONALE_MODELLE = new Set(["organe"]);

/** Die Regeln im <style> ohne Kommentare und Einrückung (rund 30 KB weniger). Die Regeln selbst bleiben, wie sie sind. */
const packeStil = (html) =>
  html.replace(/(<style>)([\s\S]*?)(<\/style>)/g, (_, auf, stil, zu) => auf + transformSync(stil, { loader: "css", minifyWhitespace: true, charset: "utf8" }).code.trim() + zu);

/** Setzt die Seite zusammen: Das Modul-Skript wird zum Bündel, Inhalte und die Modell-Adressen kommen vor </body>,
 *  also nach dem sichtbaren Inhalt. `modellUrls`: Name → Adresse des Modells (Artifact-Asset). Bricht ab, wenn
 *  etwas davon nicht sicher in die Seite passt. */
export function baueSeite({ html, code, daten, touren, engstellen, bewegungen, tasten, faelle, gefaesse, faszien, weiblich, physiologie, stimme, modellUrls, version }) {
  if (html.split(MODUL_SKRIPT).length !== 2) throw new Error(`app/index.html: ${MODUL_SKRIPT} genau einmal erwartet`);
  if (version !== undefined && !/^[\w.-]{1,40}$/.test(version)) throw new Error(`Versionsstand ${JSON.stringify(version)} ungültig`);
  if (version !== undefined && html.split(VERSION_META).length !== 2) throw new Error(`app/index.html: ${VERSION_META} genau einmal erwartet`);
  if (html.split("</body>").length !== 2) throw new Error("app/index.html: </body> genau einmal erwartet");
  for (const folge of ["</script", "<!--"]) {
    if (code.toLowerCase().includes(folge)) throw new Error(`Bündel enthält ${folge}: so kann es nicht in die Seite`);
  }
  for (const [name, url] of Object.entries(modellUrls)) {
    if (!/^[a-z]+$/.test(name)) throw new Error(`Modellname ${JSON.stringify(name)}: nur Kleinbuchstaben erlaubt`);
    if (typeof url !== "string" || !/^\/[\w./-]+$/.test(url)) throw new Error(`Modell ${name}: Adresse ${JSON.stringify(url)} ungültig`);
  }
  // Erst </body>, dann der Code: Ein „</body>“ im Code bliebe so unberührt. Ersetzen per Funktion, sonst
  // blieben Folgen wie $& im Code nicht, was sie sind.
  const seite = packeStil(html)
    .replace(VERSION_META, (alt) => (version === undefined ? alt : `<meta name="version" content="${version}">`))
    .replace(
      "</body>",
      () =>
        `<script type="application/json" id="daten">${JSON.stringify(daten?.strukturen ? packeZwillinge(daten) : daten).replaceAll("<", "\\u003c")}</script>\n` +
        (touren ? `<script type="application/json" id="daten-touren">${JSON.stringify(touren).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (engstellen ? `<script type="application/json" id="daten-engstellen">${JSON.stringify(engstellen).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (bewegungen ? `<script type="application/json" id="daten-bewegungen">${JSON.stringify(bewegungen).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (tasten ? `<script type="application/json" id="daten-tasten">${JSON.stringify(tasten).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (faelle ? `<script type="application/json" id="daten-faelle">${JSON.stringify(faelle).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (gefaesse ? `<script type="application/json" id="daten-gefaesse">${JSON.stringify(gefaesse).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (faszien ? `<script type="application/json" id="daten-faszien">${JSON.stringify(faszien).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (weiblich ? `<script type="application/json" id="daten-weiblich">${JSON.stringify(weiblich).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (physiologie ? `<script type="application/json" id="daten-physiologie">${JSON.stringify(physiologie).replaceAll("<", "\\u003c")}</script>\n` : "") +
        (stimme ? `<script type="application/json" id="daten-stimme">${JSON.stringify(stimme).replaceAll("<", "\\u003c")}</script>\n` : "") +
        `<script type="application/json" id="modell-urls">${JSON.stringify(modellUrls)}</script>\n` +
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

/** Liest scripts/modell-assets.json und prüft die sha256 jeder app/models/*.glb dagegen. Gibt Name → URL zurück.
 *  Ein Modell, das geändert, aber nicht neu hochgeladen wurde, bricht den Bau ab; die Meldung nennt alle auf einmal. */
export async function pruefeModellAssets(assets, ordner = APP) {
  const urls = {};
  const offen = [];
  for (const [name, pfad] of Object.entries(MODELLE)) {
    const datei = pfad.split("/").pop();
    const bytes = await readFile(new URL(pfad, ordner)).catch((fehler) => {
      if (fehler.code !== "ENOENT" || !OPTIONALE_MODELLE.has(name)) throw fehler;
      console.warn(`Hinweis: app/${pfad} fehlt, die Einzeldatei bekommt die Ebene ${name} ohne Modell.`);
      return null;
    });
    if (!bytes) continue;
    const eintrag = assets[name];
    if (!eintrag?.url || !eintrag.sha256) offen.push(`${datei}: kein Eintrag in scripts/modell-assets.json – als Asset hochladen und eintragen`);
    else if (createHash("sha256").update(bytes).digest("hex") !== eintrag.sha256) offen.push(`${datei} geändert – neu als Asset hochladen und scripts/modell-assets.json aktualisieren`);
    else urls[name] = eintrag.url;
  }
  if (offen.length) throw new Error(offen.join("\n"));
  return urls;
}

/** Verzeichnis der Aufnahmen (app/data/stimme.json) mit den Asset-Adressen aus scripts/stimme-assets.json; prüft wie
 *  pruefeModellAssets, dass jedes Paket so hochgeladen ist, wie es in app/stimme/ liegt. */
export async function stimmeMitAssets(stimme, assets, ordner = APP) {
  const offen = [];
  const pakete = [];
  for (const { url, klips } of stimme.pakete) {
    const name = url.split("/").pop();
    const summe = createHash("sha256").update(await readFile(new URL(url, ordner))).digest("hex");
    if (!assets[name]?.url || assets[name].sha256 !== summe) offen.push(`${url}: neu als Asset hochladen und scripts/stimme-assets.json aktualisieren`);
    else pakete.push({ url: assets[name].url, klips });
  }
  if (offen.length) throw new Error(offen.join("\n"));
  return { pakete };
}

/** Kurz-ID des aktuellen Commits (mit „-geaendert“ bei ungesicherten Änderungen); ohne git „unbekannt“. */
export function gitKurz() {
  try {
    const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain", "--", "app") ? "-geaendert" : "");
  } catch {
    return "unbekannt";
  }
}

/** Baut die Einzeldatei aus app/: Code mit esbuild gebündelt (three.js bleibt extern, über die Import-Map).
 *  `modellUrls`: Platzhalter statt der geprüften Assets, nur zum Messen der Seite (Tests), solange ein Modell nicht hochgeladen ist. */
export async function baueEinzeldatei({ modellUrls } = {}) {
  const [html, daten, touren, engstellen, bewegungen, tasten, faelle, gefaesse, faszien, weiblich, physiologie, stimme, stimmAssets, assets, buendel] = await Promise.all([
    readFile(new URL("index.html", APP), "utf8"),
    readFile(new URL("data/strukturen.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/touren.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/engstellen.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/bewegungen.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/tasten.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/faelle.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/gefaesse.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/faszien.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/weiblich.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/physiologie.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("data/stimme.json", APP), "utf8").then(JSON.parse),
    readFile(new URL("stimme-assets.json", import.meta.url), "utf8").then(JSON.parse),
    readFile(new URL("modell-assets.json", import.meta.url), "utf8").then(JSON.parse),
    build({
      entryPoints: [fileURLToPath(new URL("js/main.js", APP))],
      bundle: true,
      format: "esm",
      charset: "utf8",
      minify: true, // Leerraum, gleichbedeutend Kürzeres und kurze interne Namen; Eigenschaften und IDs bleiben, wie sie sind
      external: ["three", "three/addons/*"],
      write: false,
      logLevel: "silent",
    }),
  ]);
  const messen = Boolean(modellUrls); // Platzhalter: nur die Größe zählt
  modellUrls ??= await pruefeModellAssets(assets);
  const seite = baueSeite({ html, code: buendel.outputFiles[0].text, daten, touren, engstellen, bewegungen, tasten, faelle, gefaesse, faszien, weiblich, physiologie, stimme: messen ? stimme : await stimmeMitAssets(stimme, stimmAssets), modellUrls, version: gitKurz() });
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
