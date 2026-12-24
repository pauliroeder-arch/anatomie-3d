// Prüfbilder zu P5b (Organe von Kopf und Hals): iPhone 15 und Desktop 1440×900, Faktor 1.
// Aufruf: node scripts/bilder-p5b.mjs   → docs/pruefung/p5b-organe-kopf/
import { mkdir } from "node:fs/promises";
import { starteServer } from "../e2e/server.mjs";
import { chromium, oeffneApp } from "../e2e/hilfen.mjs";

const ziel = new URL("../docs/pruefung/p5b-organe-kopf/", import.meta.url).pathname;
await mkdir(ziel, { recursive: true });
const server = await starteServer(new URL("../app/", import.meta.url).pathname);
const browser = await chromium.launch();

const GERAETE = {
  iphone15: { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } },
  desktop1440: { breite: 1440, hoehe: 900, kontext: { reducedMotion: "reduce" } },
};
const KOPF = { mitte: [0, 1.6, 0.01], radius: 0.16 };
const HALS = { mitte: [0, 1.48, 0.015], radius: 0.09 };

for (const [name, g] of Object.entries(GERAETE)) {
  const { seite, konsolenfehler } = await oeffneApp(browser, server.url, { ...g, skala: 1 });
  await seite.evaluate(() => window.__atlas.bereit);
  const ebenen = (liste) =>
    seite.evaluate(async (l) => {
      for (const e of ["knochen", "muskeln", "organe"]) await window.__atlas.zeigeEbene(e, l.includes(e));
    }, liste);
  const ansicht = async (rahmen, richtung) => {
    await seite.evaluate(({ r, d }) => window.__atlas.viewer.fliegeZuAus(r, d, { rand: 1.1 }), { r: rahmen, d: richtung });
    await seite.waitForTimeout(700);
  };
  const bild = async (n) => {
    await seite.waitForTimeout(500);
    await seite.screenshot({ path: `${ziel}${name}-${n}.png` });
  };
  await ebenen(["knochen", "organe"]);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.has("cerebrum") && window.__atlas.viewer.objekte.has("larynx"), null, { timeout: 60000 });
  await ansicht(KOPF, [0, 0.1, 1]);
  await bild("1-kopf-vorn-organe");
  await ansicht(KOPF, [-1, 0.1, 0.15]);
  await bild("2-kopf-seitlich-organe");
  await ebenen(["organe"]);
  await ansicht(KOPF, [-1, 0.1, 0.15]);
  await bild("3-kopf-seitlich-nur-organe");
  await ansicht(KOPF, [0, 0.1, 1]);
  await bild("3b-kopf-vorn-nur-organe");
  await ebenen(["knochen", "organe"]);
  await ansicht(KOPF, [-1, 0.3, 0.2]);
  await seite.evaluate(() => window.__atlas.waehle("cerebrum", { fliegen: true, schild: false }));
  await bild("4-gehirn-geroentgt");
  await seite.evaluate(() => window.__atlas.waehle("truncus-encephali", { fliegen: true, schild: false }));
  await bild("5-hirnstamm-geroentgt");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await ebenen(["organe"]);
  await ansicht(HALS, [0, 0.1, 1]);
  await bild("6-hals-vorn-organe");
  await ansicht(HALS, [-1, 0.1, 0.2]);
  await bild("7-hals-seitlich-organe");
  await ebenen(["knochen", "organe"]);
  await seite.evaluate(() => window.__atlas.waehle("glandula-thyroidea", { fliegen: true, schild: false }));
  await bild("8-schilddruese-gewaehlt");
  await seite.evaluate(() => window.__atlas.waehle("bulbus-oculi-r", { fliegen: true, schild: false }));
  await bild("9-auge-gewaehlt");
  await seite.evaluate(() => window.__atlas.waehle("lingua", { fliegen: true, schild: false }));
  await bild("10-zunge-gewaehlt");
  if (konsolenfehler.length) console.error(name, "Konsolenfehler:", konsolenfehler);
}
await browser.close();
await server.stop();
