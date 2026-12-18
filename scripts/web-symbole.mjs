// Erzeugt die App-Symbole der Web-Ausgabe aus SVG (schlichtes Linien-Symbol im Vitrine-Stil: Knochen in Eis auf Schiefer)
// und legt die PNG in scripts/web/ ab. Nur nötig, wenn sich das Symbol ändert; web.mjs kopiert die fertigen Dateien.
// Aufruf: node scripts/web-symbole.mjs
import { writeFile } from "node:fs/promises";
import { chromium } from "../e2e/hilfen.mjs";

const SCHIEFER = "#1b232b";
const EIS = "#8fd0f5";
// Knochen quer (zwei Wülste je Ende), um 35° gedreht; `rand`: Anteil des Bildes, der frei bleibt (maskable: Sicherheitszone).
const KNOCHEN =
  "M172.2 232A42 42 0 1 0 110.4 256A42 42 0 1 0 172.2 280L339.8 280A42 42 0 1 0 401.6 256A42 42 0 1 0 339.8 232Z";
const svg = (skala) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${SCHIEFER}"/>` +
  `<g transform="translate(256 256) rotate(-35) scale(${skala}) translate(-256 -256)" fill="none" stroke="${EIS}" stroke-width="15" stroke-linejoin="round" stroke-linecap="round">` +
  `<path d="${KNOCHEN}"/></g></svg>`;

export const SYMBOLE = [
  { datei: "symbol-192.png", groesse: 192, skala: 1 },
  { datei: "symbol-512.png", groesse: 512, skala: 1 },
  { datei: "symbol-maskable-512.png", groesse: 512, skala: 0.78 }, // Sicherheitszone: innere 80 % als Kreis
  { datei: "apple-touch-icon.png", groesse: 180, skala: 0.92 },
];

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const browser = await chromium.launch();
  try {
    for (const { datei, groesse, skala } of SYMBOLE) {
      const seite = await browser.newPage({ viewport: { width: groesse, height: groesse }, deviceScaleFactor: 1 });
      await seite.setContent(`<body style="margin:0;background:${SCHIEFER}">${svg(skala).replace("<svg ", `<svg width="${groesse}" height="${groesse}" `)}</body>`);
      await writeFile(new URL(`./web/${datei}`, import.meta.url), await seite.screenshot({ type: "png" }));
      await seite.close();
    }
    await writeFile(new URL("./web/symbol.svg", import.meta.url), svg(1) + "\n");
  } finally {
    await browser.close();
  }
}
