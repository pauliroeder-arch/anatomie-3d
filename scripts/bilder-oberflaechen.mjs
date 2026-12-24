// Bildschirmfotos der Gewebe-Oberflächen (Stufe 8b-r). Aufruf: node scripts/bilder-oberflaechen.mjs vorher|nachher
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const phase = process.argv[2] ?? "nachher";
const ziel = new URL("../docs/pruefung/stufe-8b-r/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const b = await chromium.launch();
const GERAETE = {
  desktop: { breite: 1440, hoehe: 900 },
  iphone: { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } },
};
// [Name, Ebenen an, Struktur, Abstand in m (ohne: Kameraflug der App)]
const SZENEN = [
  ["1-femur", ["knochen"], "femur-r", 0.3],
  ["2-oberschenkel", ["knochen", "muskeln"], "rectus-femoris-r"],
  ["3-schulter", ["knochen", "muskeln"], "deltoideus-acromialis-r"],
  ["4-knie", ["knochen", "baender"], "lig-patellae-r", 0.28],
  ["5-oberbauch", ["knochen", "organe"], "hepar"],
  ["6-nerven", ["knochen", "muskeln", "nerven"], "n-ischiadicus-r"],
];
for (const [geraet, optionen] of Object.entries(GERAETE)) {
  const { seite } = await oeffneApp(b, server.url, { skala: 1, ...optionen });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  for (const [name, ebenen, id, abstand] of SZENEN) {
    for (const e of ["muskeln", "baender", "nerven", "organe"]) await seite.evaluate(([n, an]) => window.__atlas.zeigeEbene(n, an), [e, ebenen.includes(e)]);
    await seite.evaluate(([i, nah]) => window.__atlas.waehle(i, { karte: false, schild: false, fliegen: !nah }), [id, abstand]);
    if (abstand) {
      await seite.evaluate(([i, d]) => {
        const v = window.__atlas.viewer;
        const m = v.mitteVon(i);
        v.setzeKameraZustand({ ziel: [m.x, m.y, m.z], position: [m.x, m.y + d * 0.1, m.z + d] });
      }, [id, abstand]);
    }
    await seite.waitForTimeout(3500);
    await seite.locator("#ansicht").screenshot({ path: `${ziel}${phase}-${geraet}-${name}.png` });
  }
}
await b.close();
await server.stop();
