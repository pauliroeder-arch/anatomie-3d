// Orientierung: Gesten-Hilfe, Knopf „Ansicht zurücksetzen“, Doppeltipp auf leere Fläche.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, raten } from "./hilfen.mjs";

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

const hilfe = (seite) => seite.locator("#gesten");
const knopf = (seite) => seite.locator("#ansicht-zurueck");
const zeiten = (seite, werte) => seite.evaluate((w) => { Object.assign(window.__atlas.orientierung.zeiten, w); window.__atlas.orientierung.plane(); }, werte);
const weicht = (seite) => seite.evaluate(() => window.__atlas.viewer.weichtVonStartAb());
const sichtbar = (loc) => loc.waitFor({ state: "visible", timeout: 6000 });
const weg = (loc, timeout = 3000) => loc.waitFor({ state: "hidden", timeout });

/** Mit der Maus über die Ansicht ziehen (dreht die Kamera). */
async function ziehe(seite, dx = 160, dy = 40) {
  const r = await seite.locator("#ansicht").boundingBox();
  const x = r.x + r.width / 2;
  const y = r.y + r.height / 2;
  await seite.mouse.move(x, y);
  await seite.mouse.down();
  await seite.mouse.move(x + dx / 2, y + dy / 2, { steps: 5 });
  await seite.mouse.move(x + dx, y + dy, { steps: 5 });
  await seite.mouse.up();
}

test("Gesten-Hilfe: erscheint beim ersten Start nach 3 s, Desktop-Texte, verschwindet bei der ersten Geste", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  // Die 3 s laufen ab dem Start der Orientierung; auf langsamen Rechnern ist ein Teil davon schon beim Warten auf
  // „bereit“ vergangen. Die Untätigkeit hier neu beginnen lassen, damit „nach 1 s noch nicht“ gilt.
  await seite.evaluate(() => window.__atlas.orientierung.plane());
  assert.equal(await hilfe(seite).isHidden(), true, "nicht sofort");
  await seite.waitForTimeout(1200);
  assert.equal(await hilfe(seite).isHidden(), true, "auch nach 1 s noch nicht");
  await sichtbar(hilfe(seite));
  const texte = await hilfe(seite).locator(".geste span").allTextContents();
  assert.deepEqual(texte, ["Ziehen", "Mausrad, Rechtsklick", "Klicken", "Doppelklick: wegnehmen"]);
  assert.equal(await hilfe(seite).locator(".geste svg").count(), 4, "vier Linienzeichnungen");
  await ziehe(seite);
  await weg(hilfe(seite));
  assert.deepEqual(konsolenfehler, []);
});

test("Gesten-Hilfe: Handy-Texte", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true } });
  await zeiten(seite, { erst: 200 });
  await sichtbar(hilfe(seite));
  assert.deepEqual(await hilfe(seite).locator(".geste span").allTextContents(), ["Drehen", "Zoomen, Schieben", "Antippen", "Doppeltippen: wegnehmen"]);
  const zeilen = await hilfe(seite).locator(".geste-weg > span").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size; });
  assert.ok(zeilen <= 2, `„Doppeltippen:“ bricht mitten im Wort um (${zeilen} Zeilen)`);
});

test("Gesten-Hilfe: verschwindet nach der Anzeigezeit, kommt nach Untätigkeit wieder, bis einmal gedreht wurde", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await zeiten(seite, { erst: 200, sichtbar: 500, wieder: 400 });
  await sichtbar(hilfe(seite));
  await weg(hilfe(seite), 2000);
  await sichtbar(hilfe(seite)); // Wiederholung nach Untätigkeit
  await ziehe(seite);
  await weg(hilfe(seite));
  await seite.waitForTimeout(1500);
  assert.equal(await hilfe(seite).isHidden(), true, "nach dem Drehen nie wieder");
});

test("Gesten-Hilfe: erscheint nur einmal beim ersten Start, danach erst nach 20 s Untätigkeit", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await sichtbar(hilfe(seite));
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.waitForTimeout(4500);
  assert.equal(await hilfe(seite).isHidden(), true, "kein zweiter „erster Start“");
  await zeiten(seite, { wieder: 300 });
  await sichtbar(hilfe(seite));
});

test("Gesten-Hilfe: nie im Quiz", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await raten(seite);
  await zeiten(seite, { erst: 200, wieder: 200 });
  await seite.waitForTimeout(1500);
  assert.equal(await hilfe(seite).isHidden(), true);
});

test("Ansicht zurücksetzen: Knopf erscheint nach Drehen, setzt zurück, Auswahl bleibt", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  assert.equal(await knopf(seite).isHidden(), true, "in der Startansicht kein Knopf");
  assert.equal(await knopf(seite).getAttribute("aria-label"), "Ansicht zurücksetzen");
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  await ziehe(seite);
  await sichtbar(knopf(seite));
  const rahmen = await knopf(seite).boundingBox();
  assert.ok(Math.abs(rahmen.width - 44) < 1 && Math.abs(rahmen.height - 44) < 1, `Knopf ${rahmen.width}×${rahmen.height}`);
  const buehne = await seite.locator("#buehne").boundingBox();
  assert.ok(rahmen.x + rahmen.width > buehne.x + buehne.width - 40 && rahmen.y > buehne.y + buehne.height / 2, "rechts unten in der Bühne");
  assert.equal(await weicht(seite), true);
  await knopf(seite).click();
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb(), null, { timeout: 4000 });
  await weg(knopf(seite));
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r", "Auswahl bleibt");
  assert.deepEqual(konsolenfehler, []);
});

test("Ansicht zurücksetzen: Knopf auch nach Zoomen mit dem Mausrad, nicht im Handy-Hochformat verdeckt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true } });
  await seite.evaluate(() => window.__atlas.waehle("patella-r"));
  await sichtbar(knopf(seite));
  const rahmen = await knopf(seite).boundingBox();
  const dock = await seite.locator("#ebenen-feld").boundingBox();
  assert.ok(rahmen.y + rahmen.height <= dock.y, "über dem Dock");
});

test("Doppeltipp auf leere Fläche setzt die Ansicht zurück, ein einzelner Tipp nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const r = await seite.locator("#ansicht").boundingBox();
  const x = r.x + 20;
  const y = r.y + 20;
  await ziehe(seite);
  await seite.waitForFunction(() => window.__atlas.viewer.weichtVonStartAb());
  await seite.mouse.click(x, y);
  await seite.waitForTimeout(1200);
  assert.equal(await weicht(seite), true, "ein Tipp setzt nicht zurück");
  await seite.waitForTimeout(500);
  await seite.mouse.click(x, y); // zu langer Abstand zum vorigen Tipp
  await seite.waitForTimeout(1200);
  assert.equal(await weicht(seite), true, "zwei Tipps mit Pause setzen nicht zurück");
  await seite.mouse.click(x, y);
  await seite.mouse.click(x + 3, y + 2);
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb(), null, { timeout: 4000 });
});

test("Doppeltipp: Isolierung bleibt, Tipp auf ein Objekt zählt nicht als leer", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.waitForTimeout(900);
  assert.equal(await weicht(seite), true);
  const r = await seite.locator("#ansicht").boundingBox();
  await seite.mouse.click(r.x + 20, r.y + 20);
  await seite.mouse.click(r.x + 20, r.y + 20);
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb(), null, { timeout: 4000 });
});

test("Gesten-Hilfe: hinter einem Film gilt sie nicht als gesehen, danach kommt sie", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const gesehen = () => seite.evaluate(() => localStorage.getItem("atlas.gesten.gesehen"));
  await seite.waitForFunction(() => window.__atlas.physiologie);
  await seite.evaluate(() => { localStorage.removeItem("atlas.gesten.gesehen"); return window.__atlas.physiologie.oeffne("patellarsehnenreflex"); });
  await zeiten(seite, { erst: 100, wieder: 60_000, sichtbar: 300 });
  await seite.locator("#gesten.da").waitFor({ state: "attached" });
  assert.deepEqual([await hilfe(seite).isVisible(), await gesehen()], [false, null]);
  await seite.locator("#physio-zu").click();
  await sichtbar(hilfe(seite));
  assert.equal(await gesehen(), "1");
  assert.deepEqual(konsolenfehler, []);
});
