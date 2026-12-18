// „Rücke ins Freie“: Beim Antippen kein Zoom, keine Drehung; nur wenn die Struktur unter der Karte läge, rückt sie nach oben.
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

async function oeffne(t) {
  const g = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
/** Kamera: Abstand zum Ziel und Blickrichtung (gerundet), dazu die Lage eines Knochens in der Bühne (Bildschirm-y). */
const kamera = (seite, id) =>
  seite.evaluate((id) => {
    const v = window.__atlas.viewer;
    const d = v.kamera.position.clone().sub(v.steuerung.target);
    const r = (x) => Math.round(x * 1e5) / 1e5;
    const p = window.__atlas.bildschirmPosition(id);
    return {
      abstand: r(d.length()),
      richtung: d.normalize().toArray().map(r),
      ziel: v.steuerung.target.toArray().map(r),
      y: p?.y ?? null,
      kartenOben: document.getElementById("karte").getBoundingClientRect().top,
    };
  }, id);

test("Antippen eines Knochens unter der Karte: Pan nach oben, Abstand und Richtung bleiben", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const vorher = await kamera(seite, "femur-r");
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  await seite.locator("#karte").waitFor({ state: "visible" });
  const nachher = await kamera(seite, "femur-r");
  assert.equal(nachher.abstand, vorher.abstand);
  assert.deepEqual(nachher.richtung, vorher.richtung);
  assert.notDeepEqual(nachher.ziel, vorher.ziel);
  assert.ok(nachher.y < nachher.kartenOben - 24, `Femur y=${nachher.y} liegt unter der Karte (oben ${nachher.kartenOben})`);
  assert.deepEqual(konsolenfehler, []);
});

test("Liegt die Struktur schon frei: nichts wird bewegt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  // ein Knochen im oberen Teil des Bildes (Karte ohne Auswahl ist zu: Karte öffnet erst beim Wählen)
  const id = await seite.evaluate(() => {
    const kandidaten = [...window.__atlas.viewer.objekte.keys()].filter((k) => !k.endsWith("-l"));
    return kandidaten.find((k) => {
      const p = window.__atlas.bildschirmPosition(k);
      return p?.sichtbar && p.y > 150 && p.y < 330 && p.x > 80 && p.x < 320;
    });
  });
  assert.ok(id, "kein Knochen im oberen Bildteil gefunden");
  const vorher = await kamera(seite, id);
  await seite.evaluate((id) => window.__atlas.waehle(id, { fliegen: false }), id);
  await seite.locator("#karte").waitFor({ state: "visible" });
  const nachher = await kamera(seite, id);
  assert.deepEqual(nachher.ziel, vorher.ziel);
  assert.equal(nachher.abstand, vorher.abstand);
});
