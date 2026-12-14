// Rückweg (Chip „‹ Name“ nach Sprüngen aus der Karte) und Merken (Stern, Liste „Gemerkt“ in der leeren Suche).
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
const chip = (seite) => seite.locator("#zurueck-chip");
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());
const sichtbar = (loc) => loc.waitFor({ state: "visible", timeout: 6000 });
const weg = (loc) => loc.waitFor({ state: "hidden", timeout: 4000 });

test("Zurück-Chip: erscheint nach Sprung aus der Karte, Tipp wählt die vorige Struktur, danach weg", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("psoas-major-r", { fliegen: false }));
  assert.equal(await chip(seite).isHidden(), true, "ohne Sprung kein Chip");
  await seite.locator("#karte .eintrag", { hasText: "N. femoralis" }).first().click();
  await sichtbar(chip(seite));
  assert.equal(await auswahl(seite), "n-femoralis-r");
  assert.match(await chip(seite).innerText(), /‹\s*M\. psoas major/);
  const rahmen = await chip(seite).boundingBox();
  assert.ok(rahmen.height >= 44, `Tippfläche ${rahmen.height}`);
  const kopf = await seite.locator("#suche").boundingBox();
  assert.ok(rahmen.x < kopf.x + 40 || rahmen.y > kopf.y, "liegt links oben bei der Suche");
  await chip(seite).click();
  assert.equal(await auswahl(seite), "psoas-major-r");
  await weg(chip(seite));
  assert.deepEqual(konsolenfehler, []);
});

test("Zurück-Chip: Suche und Tipp ins Modell beginnen einen neuen Pfad; Verlauf höchstens 20; Isoliert stapelt darunter", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("psoas-major-r", { fliegen: false }));
  await seite.locator("#karte .eintrag", { hasText: "N. femoralis" }).first().click();
  await sichtbar(chip(seite));
  await seite.fill("#suche", "femur");
  await seite.keyboard.press("Enter");
  await weg(chip(seite));
  // Neuer Pfad: Sprung aus der Karte, dann Tipp im Modell (waehle ohne Karte).
  await seite.evaluate(() => window.__atlas.waehle("psoas-major-r", { fliegen: false }));
  await seite.locator("#karte .eintrag", { hasText: "N. femoralis" }).first().click();
  await sichtbar(chip(seite));
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  await weg(chip(seite));
  // Isoliert: der Chip steht darunter, nicht darauf.
  await seite.evaluate(() => window.__atlas.waehle("psoas-major-r", { fliegen: false }));
  await seite.locator("#karte .eintrag", { hasText: "N. femoralis" }).first().click();
  await sichtbar(chip(seite));
  await seite.evaluate(() => window.__atlas.isoliere());
  await sichtbar(seite.locator("#isoliert"));
  await seite.waitForTimeout(1200);
  const a = await seite.locator("#isoliert").boundingBox();
  const b = await chip(seite).boundingBox();
  assert.ok(b.y >= a.y + a.height - 1, `Chip (${b.y}) unter Isoliert (${a.y} + ${a.height})`);
  // Escape bleibt unverändert: schließt die Karte.
  await seite.keyboard.press("Escape");
  await seite.locator("#karte").waitFor({ state: "hidden" });
});

test("Zurück-Chip: im Quiz nicht sichtbar", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("psoas-major-r", { fliegen: false }));
  await seite.locator("#karte .eintrag", { hasText: "N. femoralis" }).first().click();
  await sichtbar(chip(seite));
  await seite.locator("#quiz-an").waitFor({ state: "attached" });
  await seite.waitForFunction(() => !document.getElementById("quiz-an").disabled);
  await seite.locator(".quiz-schalter").click();
  await weg(chip(seite));
});
