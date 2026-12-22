// Prüfbilder der Gefäßebene (Prototyp): ganzer Körper, Leiste, Knie, Fuß, Schulter, Ellenbogen, Hals, Karte, Schalter.
// Aufruf: node scripts/bilder-gefaesse.mjs [zielordner]   → docs/pruefung/gefaesse/
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = process.argv[2] ?? fileURLToPath(new URL("../docs/pruefung/gefaesse/", import.meta.url));
const nur = process.env.NUR?.split(",");
await mkdir(ziel, { recursive: true });
const server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
const browser = await chromium.launch();
// Name, Ebenen, Mitte und Radius in m, Blickrichtung
const BILDER = [
  ["01-koerper-vorn", ["knochen"], [0, 0.85, 0], 0.88, [0, 0, 1]],
  ["02-koerper-hinten", ["knochen"], [0, 0.85, 0], 0.88, [0, 0, -1]],
  ["03-leiste-vorn", ["knochen"], [-0.08, 0.88, 0], 0.16, [-0.2, 0, 1]],
  ["04-gesaess-hinten", ["knochen"], [-0.08, 0.88, 0], 0.16, [-0.2, 0, -1]],
  ["05-knie-hinten", ["knochen"], [-0.1, 0.42, 0], 0.13, [-0.2, 0, -1]],
  ["06-fuss-medial", ["knochen"], [-0.09, 0.08, 0], 0.13, [1, 0.2, 0.35]],
  ["07-fuss-vorn", ["knochen"], [-0.1, 0.08, 0.02], 0.13, [-0.2, 0.7, 1]],
  ["08-schulter-vorn", ["knochen"], [-0.14, 1.34, 0], 0.15, [-0.3, 0, 1]],
  ["09-schulter-hinten", ["knochen"], [-0.16, 1.3, 0], 0.15, [-0.5, 0, -1]],
  ["10-ellenbogen-vorn", ["knochen"], [-0.22, 1.08, 0], 0.12, [-0.2, 0, 1]],
  ["11-hand-vorn", ["knochen"], [-0.27, 0.85, 0.02], 0.12, [-0.2, 0, 1]],
  ["12-hals-seitlich", ["knochen"], [-0.03, 1.45, 0], 0.15, [-1, 0.1, 0.5]],
  ["13-brust-vorn", ["knochen"], [0, 1.3, 0], 0.17, [0, 0.1, 1]],
  ["14-bein-mit-muskeln", ["knochen", "muskeln"], [-0.1, 0.6, 0], 0.4, [-0.1, 0, 1]],
  ["16-fusssohle", ["knochen"], [-0.08, 0.05, 0], 0.13, [0.5, -1, 0.1]],
  ["15-huefte-kopf-medial", ["knochen"], [-0.09, 0.85, 0], 0.09, [-0.4, -0.1, -1]],
];
try {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, { breite: 760, hoehe: 760, kontext: { reducedMotion: "reduce" } });
  await seite.goto(`${server.url}?gefaesse`); // Freischalter des Prototyps
  await seite.evaluate(() => window.__atlas.bereit);
  if (!(await seite.evaluate(() => window.__atlas.gefaesse.setze(true)))) throw new Error("Gefäße nicht geladen");
  const ruhe = await seite.addStyleTag({ content: "body * { visibility: hidden !important } #ansicht, #ansicht canvas { visibility: visible !important }" }); // Modell ohne Bedienung
  for (const [name, ebenen, mitte, radius, richtung] of BILDER) {
    if (nur && !nur.some((n) => name.startsWith(n))) continue;
    for (const e of ["baender", "muskeln", "nerven", "organe"]) await seite.evaluate(([n, an]) => window.__atlas.zeigeEbene(n, an), [e, ebenen.includes(e)]);
    await seite.evaluate(([m, r, b]) => window.__atlas.viewer.fliegeZuAus({ mitte: m, radius: r }, b), [mitte, radius, richtung]);
    await seite.waitForTimeout(500);
    await seite.locator("canvas").first().screenshot({ path: `${ziel}/${name}.png` });
  }
  await ruhe.evaluate((stil) => stil.remove());
  // Bedienung: iPhone und iPad, je Karte und Schalter
  for (const [geraet, width, height] of [["iphone", 393, 852], ["ipad-hoch", 834, 1194], ["ipad-quer", 1194, 834]]) {
    if (nur && !nur.includes(geraet)) continue;
    await seite.setViewportSize({ width, height });
    await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", false));
    await seite.evaluate(() => window.__atlas.gefaesse.waehle("a-femoralis-r"));
    await seite.waitForTimeout(400);
    await seite.evaluate(() => window.__atlas.viewer.fliegeZuAus({ mitte: [-0.09, 0.72, 0], radius: 0.22 }, [-0.2, 0, 1]));
    await seite.waitForTimeout(600);
    await seite.screenshot({ path: `${ziel}/20-${geraet}-karte.png` });
    await seite.evaluate(() => window.__atlas.waehle(null));
    await seite.locator("#ebenen-knopf").click();
    await seite.waitForTimeout(500);
    await seite.screenshot({ path: `${ziel}/21-${geraet}-schalter.png` });
    await seite.locator("#ebenen-knopf").click();
  }
  if (konsolenfehler.length) console.log("Konsolenfehler:", konsolenfehler);
} finally {
  await browser.close();
  await server.stop();
}
