// Baut die Web-Ausgabe für GitHub Pages: dist-web/ mit index.html, models/, Manifest, Symbolen, Lizenzen.
// Es kommt NUR hinein, was in POSITIVLISTE steht (keine Quell-Inhalte: kein content/, docs/, pipeline/, keine Skripte,
// PDFs oder Markdown-Dateien). Modelle werden relativ aus models/ geladen, so geht die Seite auch unter /lernatlas/.
// Die Aufnahmen der Hör-Runde ebenso aus stimme/. Dazu sw.js für die Offline-Nutzung (scripts/web/sw.js, offline.js).
// Aufruf: npm run web; Notausgang ohne Service Worker: npm run web -- --ohne-offline
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { MODELLE } from "../app/js/modell.js";
import { liesImportMap } from "./importmap.mjs";
import { OPTIONALE_MODELLE, baueSeite, eigeneAdressen, gitKurz } from "./einzeldatei.mjs";

const APP = new URL("../app/", import.meta.url);
const QUELLE = new URL("./web/", import.meta.url);
export const ZIEL = new URL("../dist-web/", import.meta.url);

/** Dateiendungen, die dist-web/ enthalten darf (alles andere bricht den Bau ab). `.nojekyll` hat keine Endung. */
export const ERLAUBTE_ENDUNGEN = new Set([".html", ".glb", ".mp3", ".png", ".webmanifest", ".txt", ""]);
/** Das einzige Skript, das als eigene Datei hinausgeht: ein Service Worker kann nicht in der Seite stehen. */
export const DIENST = "sw.js";
export const SYMBOLE = [
  { src: "symbol-192.png", sizes: "192x192", purpose: "any" },
  { src: "symbol-512.png", sizes: "512x512", purpose: "any" },
  { src: "symbol-maskable-512.png", sizes: "512x512", purpose: "maskable" },
];
const SCHIEFER = "#11182d";

const MANIFEST = {
  name: "Lernatlas Bewegungsapparat",
  short_name: "Lernatlas",
  description: "3D-Lernatlas des Bewegungsapparats für die Physiotherapie-Ausbildung",
  lang: "de",
  start_url: "./",
  scope: "./",
  display: "standalone",
  orientation: "any",
  background_color: SCHIEFER,
  theme_color: SCHIEFER,
  icons: SYMBOLE,
};

// Ersetzungen in app/index.html: jede muss genau einmal passen, sonst Abbruch (die Seite hat sich dann geändert).
const KOPF_ALT = '<link rel="icon" href="data:,">';
const KOPF_NEU = [
  '<link rel="icon" type="image/png" sizes="192x192" href="symbol-192.png">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '<link rel="manifest" href="manifest.webmanifest">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Lernatlas">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black">',
].join("\n");
const SUCHMETA = /<meta name="claude:search" content="[^"]*">\n?/;
const LERNSTAND_ALT =
  "<li><strong>Lernstand</strong> (was du geschafft hast, Wiederholungsplan): pro Person in der Datenbank des Artifacts, nur für dich lesbar; zusätzlich in diesem Browser auf diesem Gerät, ohne Datenbank nur dort.</li>";
const LERNSTAND_NEU =
  "<li><strong>Lernstand</strong> (was du geschafft hast, Wiederholungsplan): nur in diesem Browser auf diesem Gerät. Er wird nirgends hingeschickt und nicht zwischen Geräten abgeglichen; löschst du die Website-Daten des Browsers, ist er weg.</li>";
const MELDUNGEN_ALT = /<li><strong>Meldungen<\/strong>[^\n]*<\/li>/;
const MELDUNGEN_NEU =
  "<li><strong>Fehler melden</strong>: Es wird nichts automatisch gesendet; die App kopiert dir eine Zeile mit der Struktur zum Weitergeben.</li>";
const PROGRAMM_ALT = "Der Code der App steht unter der MIT-Lizenz.</p>";
const PROGRAMM_NEU = 'Der Code der App steht unter der MIT-Lizenz. Alle Lizenzen und Quellen: <a href="LIZENZEN.txt">LIZENZEN.txt</a>.</p>';

const VERSION_ZEILE = '<p>Version: <code id="version"></code></p>';
const OFFLINE_ZEILE = '<p id="offline-zeile" class="leise" hidden>Offline verfügbar</p>';
const MODELL_URLS_LEER = '<script type="application/json" id="modell-urls">{}</script>';
const sha256 = (inhalt) => createHash("sha256").update(inhalt).digest("hex");

function genau(html, alt, neu, was) {
  const treffer = typeof alt === "string" ? html.split(alt).length - 1 : (html.match(new RegExp(alt.source, "g")) ?? []).length;
  if (treffer !== 1) throw new Error(`app/index.html: ${was} genau einmal erwartet, gefunden ${treffer}`);
  return html.replace(alt, () => neu);
}

/** Passt app/index.html an die Web-Ausgabe an: Symbole und Manifest, Texte ohne Claude-Datenbank. */
export function webSeite(html) {
  let seite = genau(html, KOPF_ALT, KOPF_NEU, "Symbol-Zeile");
  seite = genau(seite, SUCHMETA, "", "claude:search-Meta");
  seite = genau(seite, LERNSTAND_ALT, LERNSTAND_NEU, "Lernstand-Zeile");
  seite = genau(seite, MELDUNGEN_ALT, MELDUNGEN_NEU, "Meldungen-Zeile");
  return genau(seite, PROGRAMM_ALT, PROGRAMM_NEU, "Programm-Absatz");
}

export const NOT_FOUND = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lernatlas Bewegungsapparat</title><meta name="theme-color" content="${SCHIEFER}">
<script>
// GitHub-Pages-Projektseite: /lernatlas/…; sonst die Wurzel.
location.replace(location.pathname.startsWith("/lernatlas/") ? "/lernatlas/" : "/");
</script>
<noscript><meta http-equiv="refresh" content="0; url=./"></noscript>
</head><body style="background:${SCHIEFER};color:#fbfaf6;font:16px system-ui,sans-serif;padding:2rem">
<p>Diese Seite gibt es nicht. <a href="./" style="color:#8daffe">Zum Lernatlas</a></p></body></html>
`;

/** Alle Dateien unter `ordner` als relative Pfade. */
export async function dateien(ordner, vor = "") {
  const liste = [];
  for (const eintrag of await readdir(ordner, { withFileTypes: true })) {
    if (eintrag.isDirectory()) liste.push(...(await dateien(new URL(`${eintrag.name}/`, ordner), `${vor}${eintrag.name}/`)));
    else liste.push(vor + eintrag.name);
  }
  return liste.sort();
}

/** Hängt den Offline-Vorrat an die Seite und baut den Service Worker dazu. `modelle`: Name → Adresse mit Prüfsumme;
 *  `stimme`: Adressen der Aufnahmen, die erst beim Hören gespeichert werden (nicht im Voraus geladen).
 *  `bau` ist die Prüfsumme über alles, was zusammengehört; daran erkennen Seite und Service Worker einander. */
export function mitOffline(seite, { dienst, skript, modelle, stimme = [] }) {
  const bau = sha256([seite, dienst, skript].join("\n")).slice(0, 16);
  const fertig = genau(
    genau(seite, VERSION_ZEILE, `${VERSION_ZEILE}\n  ${OFFLINE_ZEILE}`, "Versions-Zeile"),
    "</body>",
    `<script type="module">\nconst BAU = "${bau}";\n${skript}</script>\n</body>`,
    "</body>",
  );
  const { knochen, ...uebrige } = modelle;
  const plan = {
    bau,
    seite: sha256(fertig),
    drei: liesImportMap(fertig).integrity,
    kern: [knochen],
    modelle: Object.values(uebrige),
    stimme,
    klein: ["manifest.webmanifest", "symbol-192.png", "apple-touch-icon.png", "LIZENZEN.txt"],
  };
  return { seite: fertig, dienst: `const PLAN = ${JSON.stringify(plan, null, 1)};\n${dienst}` };
}

/** Baut die Web-Ausgabe nach `ziel` (Ordner-URL, wird vorher geleert). Gibt { seite, dateien } zurück.
 *  `app`: Ordner der App (die Tests bauen damit eine zweite Fassung).
 *  `offline: false` ist der Notausgang: Seite ohne Anmeldung, sw.js räumt auf und meldet sich ab. */
export async function baueWeb(ziel = ZIEL, { offline = true, app = APP } = {}) {
  const [html, daten, touren, engstellen, bewegungen, tasten, faelle, gefaesse, faszien, lymphknoten, weiblich, physiologie, stimme, buendel] = await Promise.all([
    readFile(new URL("index.html", app), "utf8"),
    readFile(new URL("data/strukturen.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/touren.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/engstellen.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/bewegungen.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/tasten.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/faelle.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/gefaesse.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/faszien.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/lymphknoten.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/weiblich.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/physiologie.json", app), "utf8").then(JSON.parse),
    readFile(new URL("data/stimme.json", app), "utf8").then(JSON.parse),
    build({
      entryPoints: [fileURLToPath(new URL("js/main.js", app))],
      bundle: true,
      format: "esm",
      charset: "utf8",
      minify: true, // wie in einzeldatei.mjs
      external: ["three", "three/addons/*"],
      write: false,
      logLevel: "silent",
    }),
  ]);
  // Jede Modell-Adresse trägt die Prüfsumme ihres Inhalts: die Seite nennt genau die Modelle, mit denen sie gebaut ist.
  const modelle = {};
  const modellBytes = {};
  for (const [name, pfad] of Object.entries(MODELLE)) {
    try {
      modellBytes[pfad] = await readFile(new URL(pfad, app));
      modelle[name] = `${pfad}?v=${sha256(modellBytes[pfad]).slice(0, 16)}`;
    } catch (fehler) {
      if (fehler.code !== "ENOENT" || !OPTIONALE_MODELLE.has(name)) throw fehler;
      console.warn(`Hinweis: app/${pfad} fehlt, die Web-Ausgabe lässt die Ebene ${name} ohne Modell.`);
    }
  }
  const stimmBytes = {};
  const pakete = []; // Aufnahmen der Hör-Runde, ebenso mit Prüfsumme
  for (const { url, klips } of stimme.pakete) {
    stimmBytes[url] = await readFile(new URL(url, app));
    pakete.push({ url: `${url}?v=${sha256(stimmBytes[url]).slice(0, 16)}`, klips });
  }
  let seite = baueSeite({ html: webSeite(html), code: buendel.outputFiles[0].text, daten, touren, engstellen, bewegungen, tasten, faelle, gefaesse, faszien, lymphknoten, weiblich, physiologie, stimme: { pakete }, modellUrls: {}, version: gitKurz() });
  seite = genau(seite, MODELL_URLS_LEER, MODELL_URLS_LEER.replace("{}", () => JSON.stringify(modelle)), "Modell-Adressen");
  const skriptdatei = (name) => readFile(new URL(name, QUELLE), "utf8");
  let dienst = await skriptdatei("sw-aus.js");
  if (offline) ({ seite, dienst } = mitOffline(seite, { dienst: await skriptdatei("sw.js"), skript: await skriptdatei("offline.js"), modelle, stimme: pakete.map((p) => p.url) }));
  const eigene = eigeneAdressen(seite);
  if (eigene.some((a) => a.startsWith("/"))) throw new Error(`Web-Ausgabe zeigt auf Adressen ab /: ${eigene.join(", ")}`);

  await rm(ziel, { recursive: true, force: true });
  await mkdir(new URL("models/", ziel), { recursive: true });
  const schreibe = (name, inhalt) => writeFile(new URL(name, ziel), inhalt);
  await schreibe("index.html", seite);
  await schreibe("404.html", NOT_FOUND);
  await schreibe(".nojekyll", "");
  await schreibe("manifest.webmanifest", JSON.stringify(MANIFEST, null, 2) + "\n");
  for (const { src } of SYMBOLE) await copyFile(new URL(src, QUELLE), new URL(src, ziel));
  await copyFile(new URL("apple-touch-icon.png", QUELLE), new URL("apple-touch-icon.png", ziel));
  await copyFile(new URL("LIZENZEN.txt", QUELLE), new URL("LIZENZEN.txt", ziel));
  for (const [pfad, bytes] of Object.entries(modellBytes)) await schreibe(pfad, bytes);
  if (stimme.pakete.length) await mkdir(new URL("stimme/", ziel), { recursive: true });
  for (const [pfad, bytes] of Object.entries(stimmBytes)) await schreibe(pfad, bytes);
  await schreibe(DIENST, dienst);

  // Sperre: nur erlaubte Dateiarten, nie Quellordner.
  const liste = await dateien(ziel);
  for (const datei of liste) {
    if (datei !== DIENST && !ERLAUBTE_ENDUNGEN.has(extname(datei))) throw new Error(`dist-web enthält die nicht erlaubte Datei ${datei}`);
    if (/^(content|docs|pipeline)\//.test(datei)) throw new Error(`dist-web enthält den Quellordner ${datei}`);
  }
  return { seite, dateien: liste };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { dateien: liste } = await baueWeb(ZIEL, { offline: !process.argv.includes("--ohne-offline") });
  let bytes = 0;
  for (const d of liste) bytes += (await readFile(new URL(d, ZIEL))).length;
  console.log(`dist-web/ geschrieben: ${liste.length} Dateien, ${(bytes / 2 ** 20).toFixed(1)} MiB`);
}
