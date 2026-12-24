// Prüfbilder Haut + Tasten (P11): Haut über dem Skelett, Ebenen-Blatt, Tast-Übung. Faktor 1.
// Aufruf: node scripts/bilder-haut-tasten.mjs   → docs/pruefung/haut-tasten/
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/haut-tasten/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();
const GERAETE = { iphone15: [393, 852], quer: [852, 393], ipad: [820, 1180], se: [375, 667] };

for (const [name, [breite, hoehe]] of Object.entries(GERAETE)) {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, { breite, hoehe, skala: 1, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const bild = async (n) => {
    await seite.waitForTimeout(700);
    await seite.screenshot({ path: `${ziel}${name}-${n}.png` });
  };
  await seite.mouse.move(breite / 2, hoehe / 2);
  await seite.mouse.down();
  await seite.mouse.move(breite / 2 + 30, hoehe / 2, { steps: 4 });
  await seite.mouse.up(); // der Gesten-Hinweis weicht
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  const ansicht = (richtung) =>
    seite.evaluate((d) => window.__atlas.viewer.fliegeZuAus({ mitte: [0, 0.88, 0], radius: 0.92 }, d, { rand: 1.1 }), richtung);
  await ansicht([0, 0.05, 1]);
  await bild("1-haut-vorn");
  await ansicht([0, 0.05, -1]);
  await bild("2-haut-hinten");
  await seite.locator("#ebenen-knopf").click();
  await bild("3-ebenen-blatt");
  await seite.keyboard.press("Escape");
  await seite.evaluate(() => window.__atlas.tasten.starte({ ids: ["spina-iliaca-anterior-superior"] }));
  await bild("4-aufgabe");
  const ort = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const [x, y, z] = window.__atlas.tasten.frage().haut[0];
    return v.bildschirmPosition(new v.kamera.position.constructor(x - 0.005, y - 0.025, z));
  });
  await seite.touchscreen.tap(ort.x, ort.y);
  await bild("5-aufloesung");
  console.log(name, konsolenfehler);
  await seite.context().close();
}
await browser.close();
await server.stop();
