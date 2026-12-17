// P3: Ebenen-Blatt (langer Druck auf eine Ebene im Dock) und Regions-Filter.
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

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } };
async function oeffne(t, optionen = HANDY) {
  const g = await oeffneApp(browser, server.url, optionen);
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const item = (seite, name) => seite.locator(`.dock-item[data-ebene="${name}"]`);
/** Maus gedrückt halten (Playwright-Ersatz für langen Druck). */
async function langDruecken(seite, name, ms = 520) {
  const k = await item(seite, name).boundingBox();
  await seite.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await seite.mouse.down();
  await seite.waitForTimeout(ms);
  await seite.mouse.up();
}
const an = (seite) => seite.evaluate(() => window.__atlas.ebenenAn());

test("langer Druck öffnet das Blatt der Ebene, schaltet sie nicht um", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await langDruecken(seite, "muskeln");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true);
  assert.match(await seite.locator("#blatt-titel").textContent(), /Muskeln/);
  assert.equal((await an(seite)).muskeln, true, "der Klick nach dem langen Druck schaltet nicht um");
  assert.equal(await seite.locator("#ebene-muskeln").getAttribute("aria-haspopup"), "dialog");
  // kurzes Tippen schaltet weiterhin
  await item(seite, "baender").click();
  await seite.waitForFunction(() => window.__atlas.ebenenAn().baender === true);
});

test("kurzes Drücken öffnet kein Blatt", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await langDruecken(seite, "baender", 100);
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
});

test("Tastatur: Shift+F10 öffnet das Blatt, Esc schließt und gibt den Fokus zurück", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Shift+F10");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true);
  assert.match(await seite.locator("#blatt-titel").textContent(), /Knochen/);
  await seite.keyboard.press("Escape");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
  assert.equal(await seite.evaluate(() => document.activeElement.id), "ebene-knochen");
});

test("Regler im Blatt wirkt nur auf diese Ebene", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Shift+F10"); // Blatt der Knochen, obwohl Muskeln die oberste Ebene sind
  await seite.locator("#blatt-durchsicht").fill("40");
  const stand = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const deckkraft = (ebene) => {
      const netz = [...v.objekte.values()].find((n) => n.userData.ebene === ebene);
      return Array.isArray(netz.material) ? netz.material[0].opacity : netz.material.opacity;
    };
    return { knochen: deckkraft("knochen"), muskeln: deckkraft("muskeln") };
  });
  assert.ok(stand.knochen < 0.7, `Knochen ${stand.knochen}`);
  assert.ok(stand.muskeln > 0.95, `Muskeln ${stand.muskeln}`);
});

test("„Nur diese Ebene“ und „Isolieren“", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#ebene-muskeln").focus();
  await seite.keyboard.press("Shift+F10");
  await seite.locator("#blatt-nur").click();
  await seite.waitForFunction(() => { const a = window.__atlas.ebenenAn(); return a.muskeln && !a.knochen; });
  await seite.locator("#blatt-isolieren").click();
  await seite.waitForFunction(() => window.__atlas.isoliert()?.length > 0);
  assert.equal(await seite.locator("#isoliert").isVisible(), true);
  const nurMuskeln = await seite.evaluate(() => window.__atlas.isoliert().every((id) => window.__atlas.viewer.objekte.get(id).userData.ebene === "muskeln"));
  assert.equal(nurMuskeln, true);
  assert.equal(await seite.locator("#blatt-isolieren").textContent(), "Alles zeigen");
  await seite.locator("#blatt-isolieren").click();
  assert.equal(await seite.evaluate(() => window.__atlas.isoliert()), null);
  assert.equal(await seite.locator("#isoliert").isVisible(), false);
});
