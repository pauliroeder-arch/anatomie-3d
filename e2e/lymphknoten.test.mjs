// Lymphknoten: Knopf über den Nerven (aus), Laden erst bei Bedarf, Tippen auch knapp daneben, Karte, Suche, Region, Übungen ohne Lymphknoten.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche, oeffneEbenenBlatt } from "./hilfen.mjs";

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server, browser, geraet, seite;
const anfragen = [];
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), { eingriff: (pfad) => (anfragen.push(pfad), false) });
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, HANDY);
  seite = geraet.seite;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
});
after(async () => { await browser?.close(); await server?.stop(); });

const wirdZuSehen = (soll, s = seite) =>
  s.waitForFunction((soll) => Boolean(window.__atlas.lymphknoten.netz()?.gruppe.visible) === soll, soll, { timeout: 10_000 });
const auswahl = () => seite.evaluate(() => window.__atlas.auswahl());
/** Freie Stelle im Bild, an der ein Tipp diese Gruppe wählt; `daneben`: ohne den Knoten selbst zu treffen. */
const punktAuf = (id, daneben) => seite.evaluate(([id, daneben]) => {
  const { viewer, lymphknoten } = window.__atlas;
  const netz = lymphknoten.netz();
  const r = viewer.renderer.domElement.getBoundingClientRect();
  const frei = (x, y) => document.elementFromPoint(x, y)?.closest("#ansicht");
  const mitte = netz.rahmen(id).mitte.clone().project(viewer.kamera);
  const [mx, my] = [r.left + ((mitte.x + 1) * r.width) / 2, r.top + ((1 - mitte.y) * r.height) / 2];
  for (let y = Math.max(r.top + 90, my - 90); y < Math.min(r.bottom - 160, my + 90); y += 6)
    for (let x = Math.max(r.left + 30, mx - 90); x < Math.min(r.right - 60, mx + 90); x += 6) {
      const t = netz.trefferBei(x, y);
      if (t?.id !== id || !frei(x, y) || Boolean(t.daneben) !== daneben) continue;
      const k = viewer.strahl(x, y)[0];
      if (!k || t.abstand < k.abstand) return { x, y };
    }
  return null;
}, [id, daneben]);

test("Knopf „Lymphe“ über den Nerven, aus; Schalter „Lymphknoten“ in deren Blatt; Suchdaten da, Modell nicht geladen", async () => {
  assert.equal(await seite.locator("#lymphknoten-chip").isVisible(), false, "ohne Nerven kein Knopf");
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  assert.equal(await seite.locator("#lymphknoten-chip").getAttribute("aria-pressed"), "false");
  assert.equal((await seite.locator("#lymphknoten-chip").innerText()).trim(), "Lymphe");
  assert.match(await seite.locator("#lymphknoten-chip").getAttribute("aria-label"), /^Lymphe.*Lymphknoten$/);
  await oeffneEbenenBlatt(seite, "nerven");
  assert.equal((await seite.locator(".blatt-lymphknoten label").innerText()).trim(), "Lymphknoten");
  assert.equal(await seite.locator("#lymphknoten-an").isChecked(), false);
  await seite.keyboard.press("Escape");
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Achsellymphknoten");
  assert.match(await seite.locator("#vorschlaege [role=option]").first().innerText(), /Nodi lymphatici axillares/);
  await seite.locator("#suche").fill("");
  assert.equal(anfragen.filter((p) => p.endsWith("lymphknoten.glb")).length, 0, "das Modell lädt erst bei Bedarf");
});

test("Antippen: Leistenknoten auf beiden Seiten, genau und knapp daneben; der Abfluss ist ein Sprung weiter", async () => {
  await seite.locator("#lymphknoten-chip").tap();
  await seite.waitForFunction(() => window.__atlas.lymphknoten.netz());
  await wirdZuSehen(true);
  for (const id of ["nodi-inguinales-l", "nodi-inguinales-r"]) {
    await seite.evaluate((id) => window.__atlas.waehle(id), id);
    await seite.evaluate(() => window.__atlas.waehle(null));
    await seite.waitForTimeout(250);
    for (const daneben of [false, true]) {
      const ort = await punktAuf(id, daneben);
      assert.ok(ort, `${id}${daneben ? " knapp daneben" : ""}: keine freie Stelle`);
      await seite.touchscreen.tap(ort.x, ort.y);
      await seite.waitForFunction((id) => window.__atlas.auswahl() === id, id);
      await seite.evaluate(() => window.__atlas.waehle(null));
      await seite.waitForTimeout(400); // sonst zählt der nächste Tipp als Doppeltipp
    }
  }
  await seite.evaluate(() => window.__atlas.waehle("nodi-inguinales-r"));
  assert.equal(await seite.locator("#karte h2").textContent(), "Nodi lymphatici inguinales");
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Lymphknoten");
  assert.ok((await seite.locator('#karte a[href^="https://flexikon.doccheck.com/"]').count()) > 0);
  await seite.locator('#karte .eintrag[data-typ="lymphknoten"]', { hasText: "iliaci externi" }).first().click();
  assert.equal(await auswahl(), "nodi-iliaci-externi-r");
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.lymphknoten.auswahl()), null, "ein Knochen löst die Lymphknoten ab");
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Mit den Gefäßen zusammen: jeder Schalter gilt nur für sich, die Auswahl wechselt", async () => {
  await seite.evaluate(() => window.__atlas.gefaesse.setze(true));
  await seite.evaluate(() => { window.__atlas.waehle("nodi-axillares-r"); window.__atlas.waehle("v-axillaris-r"); });
  assert.equal(await auswahl(), "v-axillaris-r");
  assert.equal(await seite.evaluate(() => window.__atlas.lymphknoten.auswahl()), null);
  await seite.evaluate(() => { window.__atlas.waehle(null); return window.__atlas.gefaesse.setze(false); });
  await seite.waitForFunction(() => !window.__atlas.gefaesse.netz().gruppe.visible && window.__atlas.lymphknoten.netz().gruppe.visible);
});

test("Weiblicher Körper: Die Lymphknoten gehen mit", async () => {
  const mitte = () => seite.evaluate(() => window.__atlas.lymphknoten.netz().rahmen("nodi-iliaci-externi-r").mitte.toArray());
  const mann = await mitte();
  await seite.evaluate(() => window.__atlas.weiblich.setze(true));
  await seite.waitForFunction((alt) => window.__atlas.lymphknoten.netz().rahmen("nodi-iliaci-externi-r").mitte.toArray().some((w, i) => Math.abs(w - alt[i]) > 0.001), mann);
  await seite.evaluate(() => window.__atlas.weiblich.setze(false));
  await seite.waitForFunction((alt) => window.__atlas.lymphknoten.netz().rahmen("nodi-iliaci-externi-r").mitte.toArray().every((w, i) => Math.abs(w - alt[i]) < 1e-6), mann);
});

test("Regionsfilter: nur die Gruppen der Region; ein Treffer von außerhalb holt „Alle“ zurück", async () => {
  const dreiecke = () => seite.evaluate(() => window.__atlas.lymphknoten.netz().gruppe.children[0].geometry.index.count / 3);
  const alle = await dreiecke();
  await seite.evaluate(() => { window.__atlas.waehle("nodi-axillares-r"); window.__atlas.setzeRegion("untere"); });
  assert.equal(await auswahl(), null);
  const bein = await dreiecke();
  assert.ok(bein > 0 && bein < alle);
  await seite.evaluate(() => window.__atlas.waehle("nodi-axillares-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await dreiecke(), alle);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Isolieren, „Nur diese Ebene“, Quiz und mündliche Prüfung: Lymphknoten weg, danach wieder da", async () => {
  await seite.evaluate(async () => { window.__atlas.waehle("femur-r"); await window.__atlas.isoliere(); });
  await wirdZuSehen(false);
  await seite.evaluate(() => window.__atlas.allesZeigen());
  await wirdZuSehen(true);
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  await wirdZuSehen(false);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("nodi-axillares-r")), false);
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await wirdZuSehen(true);
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("#pruefung-start").click();
  await seite.waitForFunction(() => window.__atlas.pruefung.laeuft());
  await wirdZuSehen(false);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("nodi-axillares-r")), false);
  await seite.evaluate(() => window.__atlas.pruefung.schliesse());
  await wirdZuSehen(true);
  await seite.evaluate(async () => { window.__atlas.waehle(null); for (const [e, an] of Object.entries(window.__atlas.ebenenAn())) if (an && e !== "knochen") await window.__atlas.zeigeEbene(e, false); });
  assert.equal(await seite.locator("#lymphknoten-an").isChecked(), false);
  await wirdZuSehen(false);
  assert.deepEqual(geraet.konsolenfehler, []);
});

test("Direktlink auf eine unpaare Gruppe öffnet Karte und Ebene", { timeout: 120_000 }, async (t) => {
  const g = await oeffneApp(browser, server.url, HANDY);
  t.after(() => g.kontext.close());
  await g.seite.goto("about:blank");
  await g.seite.goto(`${server.url}#s=nodi-lumbales`);
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal(await g.seite.locator("#karte h2").textContent(), "Nodi lymphatici lumbales");
  await wirdZuSehen(true, g.seite);
  assert.deepEqual(g.konsolenfehler, []);
});
