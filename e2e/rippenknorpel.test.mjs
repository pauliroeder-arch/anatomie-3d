// Rippenknorpel: mit den Knochen zu sehen (ohne die Bänder), antippbar, mit eigener Karte und auffindbar.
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

test("Rippenknorpel: beim Start mit den Knochen sichtbar, eigene Farbe, Karte und Suche", async (t) => {
  const { seite, kontext, konsolenfehler } = await oeffneApp(browser, server.url, { breite: 420, hoehe: 860 });
  t.after(() => kontext.close());
  const lage = await seite.evaluate(async () => {
    await window.__atlas.bereit;
    const { viewer } = window.__atlas;
    const netze = [...viewer.objekte].filter(([id]) => id.startsWith("cartilago-costalis-")).map(([, netz]) => netz);
    return {
      anzahl: netze.length, sichtbar: netze.every((n) => n.visible), ebenen: [...new Set(netze.map((n) => n.userData.ebene))],
      gewebe: [...new Set(netze.map((n) => n.userData.gewebe))], wieKnochen: netze[0].material.color.equals(viewer.objekte.get("costa-5-r").material.color),
      baender: viewer.ebenen.has("baender"),
    };
  });
  assert.deepEqual(lage, { anzahl: 20, sichtbar: true, ebenen: ["knochen"], gewebe: ["rippenknorpel"], wieKnochen: false, baender: false });
  await seite.locator("#suche-knopf").click();
  await seite.locator("#suche").fill("Rippenbogen");
  await seite.getByRole("option").filter({ hasText: "Cartilago costalis VII" }).first().click();
  const karte = seite.locator("#karte");
  await karte.filter({ hasText: "7. Rippenknorpel" }).waitFor();
  assert.match(await karte.innerText(), /Rippenbogen/);
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().baender), false, "die Bänder bleiben aus");
  assert.deepEqual(konsolenfehler, []);
});
