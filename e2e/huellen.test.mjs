// Gelenkkapseln und Sehnenscheiden: beim Start aus, eigener Schalter im Ebenen-Blatt, gewählt immer zu sehen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

let server, browser, geraet, seite;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  seite = geraet.seite;
  await seite.evaluate(async () => { await window.__atlas.bereit; await window.__atlas.zeigeEbene("baender", true); });
});
after(async () => { await browser?.close(); await server?.stop(); });

const zuSehen = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).visible, id);

test("Beim Start sind Kapseln und Sehnenscheiden aus, Bänder und Schleimbeutel an", async () => {
  assert.equal(await zuSehen("capsula-genus-r"), false);
  assert.equal(await zuSehen("vagina-communis-flexorum-r"), false);
  assert.equal(await zuSehen("bursa-subacromialis-r"), true);
  assert.equal(await zuSehen("lig-cruciatum-anterius-r"), true);
});

test("Eine gewählte Kapsel ist zu sehen, nur sie, und verschwindet danach wieder", async () => {
  await seite.evaluate(() => window.__atlas.waehle("capsula-genus-r", { fliegen: true }));
  assert.equal(await zuSehen("capsula-genus-r"), true);
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => window.__atlas.isoliere());
  assert.equal(await zuSehen("capsula-genus-r"), true);
  await seite.evaluate(() => { window.__atlas.allesZeigen(); window.__atlas.waehle(null); });
  assert.equal(await zuSehen("capsula-genus-r"), false);
});

test("Der Schalter zeigt alle Hüllen und nimmt sie wieder weg; die isolierte Bandebene folgt ihm", async () => {
  const schalte = (an) => seite.evaluate((an) => { const s = document.getElementById("huellen-an"); if (s.checked !== an) s.click(); }, an);
  await schalte(true);
  assert.equal(await zuSehen("capsula-coxae-r"), true);
  await schalte(false);
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => window.__atlas.isoliereEbene("baender"));
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  assert.equal(await zuSehen("lig-cruciatum-anterius-r"), true);
  await schalte(true);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("capsula-coxae-r").visible);
  await schalte(false);
  await seite.waitForFunction(() => !window.__atlas.viewer.objekte.get("capsula-coxae-r").visible);
  await seite.evaluate(() => window.__atlas.allesZeigen());
});
