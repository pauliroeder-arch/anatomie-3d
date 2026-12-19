// Prüfbilder zum Nervensystem (ZNS-Auftrag): iPhone 15 und Desktop 1440×900, Faktor 1.
// Aufruf: node scripts/bilder-zns.mjs   → docs/pruefung/zns/
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/zns/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();

const GERAETE = {
  iphone15: { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } },
  desktop1440: { breite: 1440, hoehe: 900, kontext: { reducedMotion: "reduce" } },
};
const KOERPER = { mitte: [0, 0.95, -0.02], radius: 0.78 };
const RUMPF = { mitte: [0, 1.3, -0.04], radius: 0.32 };
const MARK = { mitte: [0, 1.3, -0.05], radius: 0.27 };
const CONUS = { mitte: [0, 1.06, -0.03], radius: 0.1 };
const KOPF = { mitte: [0, 1.6, 0.01], radius: 0.16 };
const HALS = { mitte: [0, 1.5, -0.02], radius: 0.13 };

for (const [name, g] of Object.entries(GERAETE)) {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, { ...g, skala: 1 });
  await seite.evaluate(() => window.__atlas.bereit);
  const ebenen = (liste) =>
    seite.evaluate(async (l) => {
      for (const e of ["knochen", "baender", "muskeln", "nerven", "organe"]) await window.__atlas.zeigeEbene(e, l.includes(e));
    }, liste);
  const ansicht = async (rahmen, richtung) => {
    await seite.evaluate(({ r, d }) => window.__atlas.viewer.fliegeZuAus(r, d, { rand: 1.1 }), { r: rahmen, d: richtung });
    await seite.waitForTimeout(700);
  };
  const bild = async (n) => {
    await seite.waitForTimeout(500);
    await seite.screenshot({ path: `${ziel}${name}-${n}.png` });
  };
  await ebenen(["nerven"]);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("medulla-spinalis") && window.__atlas.viewer.objekte.has("cerebrum"), null, { timeout: 60000 });
  await ansicht(KOERPER, [0, 0.1, 1]);
  await bild("1-nerven-vorn");
  await ansicht(KOERPER, [0, 0.1, -1]);
  await bild("2-nerven-hinten");
  await ansicht(KOERPER, [-1, 0.1, 0]);
  await bild("3-nerven-seitlich");
  await ansicht(MARK, [-1, 0.05, 0]);
  await bild("4-zns-seitlich-nah");
  await ansicht(MARK, [0, 0.05, -1]);
  await bild("5-zns-hinten-nah");
  await ansicht(RUMPF, [0.5, 0.2, -1]);
  await bild("6-zns-schraeg-hinten");
  await ebenen(["knochen", "nerven"]);
  await ansicht(MARK, [-1, 0.05, 0]);
  await bild("7-mit-knochen-seitlich");
  await seite.evaluate(() => window.__atlas.waehle("medulla-spinalis", { fliegen: true, schild: false }));
  await bild("8-rueckenmark-gewaehlt");
  await seite.evaluate(() => window.__atlas.waehle("conus-medullaris", { fliegen: true, schild: false }));
  await bild("9-conus-gewaehlt");
  await seite.evaluate(() => window.__atlas.waehle("cauda-equina", { fliegen: true, schild: false }));
  await bild("10-cauda-gewaehlt");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await ebenen(["nerven"]);
  await ansicht(CONUS, [0, 0.05, -1]);
  await bild("11-conus-cauda-hinten");
  await ansicht(HALS, [-1, 0.05, 0]);
  await bild("12-hirnstamm-halsmark-seitlich");
  await ansicht(KOPF, [-1, 0.1, 0.15]);
  await bild("13-gehirn-seitlich");
  await ansicht(KOPF, [0, 0.1, 1]);
  await bild("14-gehirn-vorn");
  // Tour „ZNS – vom Gehirn zum Nerv“: je Station ein Bild
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.evaluate(() => window.__atlas.touren.starte("zns"));
  for (let i = 1; i <= 7; i += 1) {
    await seite.waitForFunction((n) => window.__atlas.touren.stand()?.schritt === n - 1, i, { timeout: 30000 });
    await seite.waitForTimeout(1200);
    await bild(`tour-${i}`);
    if (i < 7) await seite.locator("#tour-weiter").click();
  }
  if (konsolenfehler.length) console.error(name, "Konsolenfehler:", konsolenfehler);
}
await browser.close();
await server.stop();
