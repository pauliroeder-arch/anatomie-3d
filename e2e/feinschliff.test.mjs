// Feinschliff Stufe 8b J: iPad-Blatt, Überlagerungen, Listen-Punkte, Tastatur, Kernzeilen, leere Suche, Doppeltipp wegnehmen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

let browser;
let server;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, optionen);
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}

const IPAD_HOCH = { breite: 820, hoehe: 1180, kontext: { isMobile: true, hasTouch: true } };
const HANDY = { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true } };

test("1: iPad hoch – Kartenblatt höchstens 600 px breit, mittig über dem Dock", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, IPAD_HOCH);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  const karte = await seite.locator("#karte").boundingBox();
  const dock = await seite.locator("#ebenen-feld").boundingBox();
  assert.ok(karte.width <= 600.5 && karte.width > 400, `Breite ${karte.width}`);
  assert.ok(Math.abs(karte.x + karte.width / 2 - 410) < 2, `Mitte ${karte.x + karte.width / 2}`);
  assert.ok(Math.abs(dock.x + dock.width / 2 - 410) < 2, "Dock bleibt zentriert");
  assert.ok(karte.y + karte.height <= dock.y, "Blatt liegt über dem Dock");
  assert.deepEqual(konsolenfehler, []);
});

test("1: Handy – Blatt bleibt über die volle Breite", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, HANDY);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  assert.ok((await seite.locator("#karte").boundingBox()).width > 370);
});
