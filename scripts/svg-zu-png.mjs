// SVG-Dateien eines Ordners als PNG daneben ablegen. Aufruf: node scripts/svg-zu-png.mjs Ordner
import { readdir, readFile } from "node:fs/promises";
import { chromium } from "../e2e/hilfen.mjs";

const ordner = process.argv[2];
const b = await chromium.launch();
const seite = await b.newPage({ viewport: { width: 1000, height: 1000 } });
for (const datei of (await readdir(ordner)).filter((d) => d.endsWith(".svg"))) {
  await seite.setContent(`<body style="margin:0">${await readFile(`${ordner}/${datei}`, "utf-8")}</body>`);
  await seite.screenshot({ path: `${ordner}/${datei.replace(/\.svg$/, ".png")}` });
}
await b.close();
