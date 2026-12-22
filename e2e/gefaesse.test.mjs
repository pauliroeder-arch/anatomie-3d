// Gefäßebene (Prototyp): ohne ?gefaesse unsichtbar; mit ihr ein Schalter im Ebenen-Blatt, der aus ist.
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
  await seite.evaluate(async () => { await window.__atlas.bereit; });
});
after(async () => { await browser?.close(); await server?.stop(); });

/** Bild zeichnen und fragen, ob die Gefäße darin stehen. */
const zuSehen = () => seite.evaluate(() => {
  const { viewer, gefaesse } = window.__atlas;
  viewer.renderer.render(viewer.szene, viewer.kamera);
  return Boolean(gefaesse.netz()?.gruppe.visible);
});
const schalte = async (an) => {
  await seite.evaluate((an) => { const s = document.getElementById("gefaesse-an"); if (s.checked !== an) s.click(); }, an);
  if (an) await seite.waitForFunction(() => window.__atlas.gefaesse.netz());
};

test("Ohne ?gefaesse gibt es keinen Schalter, und nichts wird geladen", async () => {
  assert.equal(await seite.locator("#gefaesse-an").count(), 0);
  assert.equal(await seite.evaluate(async () => { await window.__atlas.gefaesse.waehle("aorta"); return Boolean(window.__atlas.gefaesse.netz()); }), false);
});

test("Mit ?gefaesse steht der Schalter im Ebenen-Blatt und ist aus; die Leiste behält sechs Einträge", async () => {
  const leiste = () => seite.locator(".dock-item:visible").count();
  const vorher = await leiste();
  assert.equal(vorher, 6);
  await seite.goto(`${server.url}?gefaesse`);
  await seite.evaluate(async () => { await window.__atlas.bereit; });
  assert.equal(await seite.locator("#gefaesse-an").isChecked(), false);
  assert.equal(await seite.evaluate(() => Boolean(window.__atlas.gefaesse.netz())), false);
  assert.equal(await leiste(), vorher);
});

test("Eingeschaltet öffnet ein Tipp auf die Aorta ihre Karte mit Quellen; ein Knochen löst sie ab", async () => {
  await schalte(true);
  assert.equal(await zuSehen(), true);
  // Punkt auf der Bauchaorta vor der Lendenwirbelsäule, der im Bild frei liegt
  const ort = await seite.evaluate(() => {
    const { viewer, gefaesse } = window.__atlas;
    const r = viewer.renderer.domElement.getBoundingClientRect();
    for (let y = r.top + 80; y < r.bottom - 120; y += 4)
      for (let x = r.left + r.width * 0.4; x < r.left + r.width * 0.6; x += 2)
        if (gefaesse.netz().trefferBei(x, y)?.id === "aorta" && document.elementFromPoint(x, y)?.closest("#ansicht")) {
          const t = gefaesse.netz().trefferBei(x, y), k = viewer.strahl(x, y)[0];
          if (!k || t.abstand < k.abstand) return { x, y };
        }
    return null;
  });
  assert.ok(ort, "die Aorta liegt irgendwo frei");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.waitForFunction(() => window.__atlas.gefaesse.auswahl() === "aorta");
  assert.match(await seite.locator("#karte").innerText(), /Aorta/);
  assert.ok((await seite.locator("#karte .gefaess-quellen a").count()) > 0);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.auswahl()), null);
  assert.equal(await seite.locator("#karte .gefaess-quellen").count(), 0);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Regionsfilter: nur die Gefäße der Region sind da, eine fremde Auswahl geht zu", async () => {
  const dreiecke = () => seite.evaluate(() => window.__atlas.gefaesse.netz().gruppe.children[0].geometry.index.count / 3);
  const alle = await dreiecke();
  await seite.evaluate(() => { window.__atlas.gefaesse.waehle("a-brachialis-r"); window.__atlas.setzeRegion("untere"); });
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.auswahl()), null);
  const bein = await dreiecke();
  assert.ok(bein > 0 && bein < alle);
  await seite.evaluate(() => window.__atlas.setzeRegion("alle"));
  assert.equal(await dreiecke(), alle);
});

test("Im Quiz sind die Gefäße weg und kommen danach wieder; ausgeschaltet bleiben sie weg", async () => {
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  assert.equal(await zuSehen(), false);
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.waehle("aorta")), false);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.waitForFunction(() => !window.__atlas.quiz.an());
  assert.equal(await zuSehen(), true);
  await schalte(false);
  assert.equal(await zuSehen(), false);
  assert.deepEqual(geraet.konsolenfehler, []);
});
