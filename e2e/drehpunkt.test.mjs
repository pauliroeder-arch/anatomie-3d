// Drehpunkt folgt dem Blick: Nach Zoomen (zum Zeiger) und Verschieben liegt das Drehziel auf dem Modellpunkt in der Bildmitte.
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
  const g = await oeffneApp(browser, server.url, { breite: 1000, hoehe: 800, kontext: { reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const pos = (seite, id) => seite.evaluate((id) => window.__atlas.bildschirmPosition(id), id);
const ziel = (seite) => seite.evaluate(() => window.__atlas.viewer.steuerung.target.toArray());
/** Auf (x, y) zoomen: Mausrad, dann ausklingen lassen und den Drehpunkt setzen (die Bildschleife tut es von selbst). */
async function zoome(seite, x, y, schritte) {
  await seite.mouse.move(x, y);
  for (let i = 0; i < schritte; i++) await seite.mouse.wheel(0, -240);
  await seite.waitForFunction(() => {
    const v = window.__atlas.viewer;
    v.zeichne();
    return v.steuerung.state === -1;
  });
  await seite.evaluate(async () => {
    const v = window.__atlas.viewer;
    for (let i = 0; i < 80; i++) await new Promise((r) => requestAnimationFrame(() => (v.zeichne(), r())));
  });
}

test("Zoom auf den Fuß, dann Drehen: der Fuß bleibt im Bild, die Hüfte nicht", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const fuss = await pos(seite, "calcaneus-r");
  await zoome(seite, fuss.x, fuss.y, 14);
  const vorher = await pos(seite, "calcaneus-r");
  assert.ok(vorher.sichtbar, "Fuß nach dem Zoomen im Bild");
  const mitte = await seite.evaluate(() => {
    const r = document.getElementById("buehne").getBoundingClientRect(); // der freie Teil neben dem Panel
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  // Verschieben: rechte Maustaste zieht den Fuß in die Bildmitte; der Drehpunkt folgt auf den Fuß
  await seite.mouse.move(vorher.x, vorher.y);
  await seite.mouse.down({ button: "right" });
  await seite.mouse.move(mitte.x, mitte.y, { steps: 10 });
  await seite.mouse.up({ button: "right" });
  await seite.evaluate(async () => {
    const v = window.__atlas.viewer;
    for (let i = 0; i < 80; i++) await new Promise((r) => requestAnimationFrame(() => (v.zeichne(), r())));
  });
  // Drehen: Maus 300 px nach links ziehen
  await seite.mouse.move(mitte.x, mitte.y);
  await seite.mouse.down();
  await seite.mouse.move(mitte.x - 300, mitte.y, { steps: 12 });
  await seite.mouse.up();
  await seite.evaluate(async () => {
    const v = window.__atlas.viewer;
    for (let i = 0; i < 80; i++) await new Promise((r) => requestAnimationFrame(() => (v.zeichne(), r())));
  });
  const nachher = await pos(seite, "calcaneus-r");
  const hueft = await pos(seite, "os-coxae-r");
  const abstand = (p) => Math.hypot(p.x - mitte.x, p.y - mitte.y);
  assert.ok(nachher.sichtbar, "Fuß bleibt im Bild");
  assert.ok(abstand(nachher) < 120, `Fuß nahe der Mitte (Abstand ${abstand(nachher)})`);
  assert.ok(!hueft.sichtbar || abstand(hueft) > abstand(nachher), "Hüfte liegt weiter außen als der Fuß");
  assert.deepEqual(konsolenfehler, []);
});

test("Zoom zum Zeiger: der Punkt unter dem Zeiger bleibt unter dem Zeiger", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const kopf = await pos(seite, "femur-r");
  const vorher = kopf;
  await zoome(seite, vorher.x, vorher.y, 6);
  const nachher = await pos(seite, "femur-r");
  assert.ok(Math.hypot(nachher.x - vorher.x, nachher.y - vorher.y) < 120, `Femur wandert nicht weit (${JSON.stringify(vorher)} → ${JSON.stringify(nachher)})`);
});

test("Drehpunkt wandert ohne Sprung; Ansicht zurücksetzen stellt alles zurück", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const start = await ziel(seite);
  const fuss = await pos(seite, "calcaneus-r");
  await zoome(seite, fuss.x, fuss.y, 14);
  assert.notDeepEqual(await ziel(seite), start);
  // Sprungfrei: Neu-Setzen ändert die Bildschirmposition nicht
  const davor = await pos(seite, "calcaneus-r");
  await seite.evaluate(() => window.__atlas.viewer.richteDrehpunktAus());
  const danach = await pos(seite, "calcaneus-r");
  assert.ok(Math.hypot(davor.x - danach.x, davor.y - danach.y) < 0.5);
  await seite.evaluate(() => window.__atlas.viewer.setzeAnsichtZurueck());
  await seite.evaluate(() => window.__atlas.viewer.zeichne());
  const zurueck = await ziel(seite);
  zurueck.forEach((z, i) => assert.ok(Math.abs(z - start[i]) < 1e-3, `Ziel ${i}: ${z} vs ${start[i]}`));
});

/** Höhe des ganzen Skeletts (Box) auf dem Bildschirm und Höhe der Bühne. */
const skelettHoehe = (seite) =>
  seite.evaluate(() => {
    const v = window.__atlas.viewer;
    let oben = Infinity;
    let unten = -Infinity;
    for (let i = 0; i < 8; i++) {
      const p = window.__atlas.bildschirmPosition([i & 1 ? v.box.max.x : v.box.min.x, i & 2 ? v.box.max.y : v.box.min.y, i & 4 ? v.box.max.z : v.box.min.z]);
      oben = Math.min(oben, p.y);
      unten = Math.max(unten, p.y);
    }
    const css = getComputedStyle(v.container);
    const frei = v.renderer.domElement.getBoundingClientRect().height - (parseFloat(css.getPropertyValue("--frei-oben")) || 0) - (parseFloat(css.getPropertyValue("--frei-unten")) || 0);
    return { hoehe: unten - oben, buehne: frei };
  });

for (const [name, breite, hoehe] of [["Desktop", 1000, 800], ["Handy hoch", 393, 852]]) {
  test(`Rauszoomen ist begrenzt (${name}): das ganze Skelett bleibt füllend im Bild`, { timeout: 120_000 }, async (t) => {
    const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { reducedMotion: "reduce" } });
    t.after(() => g.kontext.close());
    const { seite } = g;
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    const start = await skelettHoehe(seite);
    await seite.mouse.move(breite / 2, hoehe / 2);
    for (let i = 0; i < 30; i++) await seite.mouse.wheel(0, 300);
    await seite.evaluate(async () => {
      const v = window.__atlas.viewer;
      for (let i = 0; i < 60; i++) await new Promise((r) => requestAnimationFrame(() => (v.zeichne(), r())));
    });
    const { hoehe: h, buehne } = await skelettHoehe(seite);
    assert.ok(h >= 0.9 * buehne && h >= 0.97 * start.hoehe, `Skelett ${Math.round(h)} px von ${Math.round(buehne)} px freier Höhe (Start ${Math.round(start.hoehe)})`);
    assert.ok(h <= buehne * 1.02, `Skelett nicht größer als die Bühne (${Math.round(h)} px)`);
  });
}
