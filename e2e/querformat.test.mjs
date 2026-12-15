// Handy quer (iPhone 15: 852 × 393): Dock senkrecht links, Karte als Seitenblatt rechts, Bühne dazwischen, nichts überlappt.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";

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

const BREITE = 852;
const HOEHE = 393;

async function oeffne(t, { breite = BREITE, hoehe = HOEHE } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { hasTouch: true, isMobile: true } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const kasten = (seite, wahl) => seite.locator(wahl).boundingBox();
const schneidet = (a, b) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

test("Querformat: Dock senkrecht links, Bühne in der Mitte, Suche oben rechts", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const dock = await kasten(seite, "#ebenen-feld");
  const buehne = await kasten(seite, "#buehne");
  const suche = await kasten(seite, "#suche");
  assert.ok(dock.x < 20 && dock.width < 100, `Dock links und schmal (x ${dock.x}, Breite ${dock.width})`);
  assert.ok(dock.height > dock.width * 3, "Dock steht senkrecht");
  assert.ok(dock.y + dock.height <= HOEHE, "Dock passt in die Höhe");
  const zeilen = await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.deepEqual([...zeilen].sort((a, b) => a - b), zeilen, "Symbole übereinander, von oben nach unten");
  assert.equal(new Set(zeilen).size, zeilen.length, "jedes Symbol in einer eigenen Zeile");
  for (const hoch of await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) {
    assert.ok(hoch >= 44, `Tippfläche ${hoch} px`);
  }
  assert.ok(buehne.x >= dock.x + dock.width, "Bühne beginnt rechts vom Dock");
  assert.ok(suche.x > BREITE * 0.5 && suche.y < 30, "Suche oben rechts");
  assert.ok(buehne.x + buehne.width <= suche.x, "Bühne endet vor der Spalte rechts");
  assert.deepEqual(konsolenfehler, []);
});

test("Querformat: Karte rechts als Seitenblatt, nichts überlappt, Modell im freien Bereich", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  const karte = seite.locator("#karte");
  await karte.waitFor({ state: "visible", timeout: 3000 });
  await seite.waitForFunction(() => !document.getElementById("karte").getAnimations().length, null, { timeout: 5000 });
  const k = await karte.boundingBox();
  const dock = await kasten(seite, "#ebenen-feld");
  const suche = await kasten(seite, "#suche");
  const buehne = await kasten(seite, "#buehne");
  assert.ok(k.x > BREITE * 0.55, `Karte rechts (x ${k.x})`);
  assert.ok(k.width >= BREITE * 0.3 && k.width <= BREITE * 0.45, `Karte ca. 40 % breit (${k.width})`);
  assert.ok(k.y >= suche.y + suche.height, "Karte beginnt unter der Suche");
  assert.ok(k.y + k.height <= HOEHE, "Karte endet im Bild");
  assert.equal(await seite.locator(".griff").isVisible(), false, "kein Griff, kein Rastpunkt-Ziehen");
  assert.ok(!schneidet(k, dock) && !schneidet(k, suche), "Karte überlappt weder Dock noch Suche");
  assert.ok(!schneidet(k, buehne), "Karte überlappt die Bühne nicht");
  assert.ok(!schneidet(dock, buehne), "Dock überlappt die Bühne nicht");
  const bild = await bildAuswerten(seite);
  assert.ok(bild.anteil > 0.05, `Modell ist zu sehen (Anteil ${bild.anteil})`);
  assert.ok(bild.mitteX > 0.2 && bild.mitteX < 0.8 && bild.mitteY > 0.2 && bild.mitteY < 0.8, `Modell sitzt in der Bühne (${bild.mitteX}, ${bild.mitteY})`);
  assert.equal(await seite.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, "kein Seitenscroll");
  // Ziehen am Kartenrand bewegt das Blatt nicht (kein Rastpunkt-Ziehen)
  const x = k.x + k.width / 2;
  await seite.mouse.move(x, k.y + 20);
  await seite.mouse.down();
  await seite.mouse.move(x, k.y + 160, { steps: 6 });
  await seite.mouse.up();
  assert.equal(await karte.evaluate((e) => e.style.transform), "", "Karte hängt nicht am Finger");
  assert.ok((await karte.boundingBox()).y <= k.y + 1);
  assert.deepEqual(konsolenfehler, []);
});

test("Querformat: Chips und Gesten-Hilfe überdecken Dock und Karte nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible", timeout: 3000 });
  await seite.getByRole("button", { name: "Isolieren" }).click();
  const chip = seite.locator("#isoliert");
  await chip.waitFor({ state: "visible", timeout: 3000 });
  await seite.waitForFunction(() => !document.getElementById("isoliert").getAnimations().length, null, { timeout: 5000 });
  const c = await chip.boundingBox();
  const dock = await kasten(seite, "#ebenen-feld");
  const karte = await kasten(seite, "#karte");
  assert.ok(!schneidet(c, dock) && !schneidet(c, karte), "Isoliert-Chip liegt in der Bühne");
  assert.ok(c.x + c.width <= karte.x, "Chip endet vor der Karte");
});

test("Querformat: iPhone SE (667 × 375) bleibt bedienbar, Quizfrage sichtbar", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 667, hoehe: 375 });
  const dock = await kasten(seite, "#ebenen-feld");
  assert.ok(dock.y + dock.height <= 375 && dock.x < 20);
  for (const hoch of await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) {
    assert.ok(hoch >= 44, `Tippfläche ${hoch} px`);
  }
  await seite.locator("#quiz-an").evaluate((e) => e.click());
  await seite.locator("#quiz-start").click();
  const eingabe = seite.locator("#karte input").first();
  await eingabe.waitFor({ state: "visible" });
  const leiste = await kasten(seite, "#quizleiste");
  const karte = await kasten(seite, "#karte");
  const feld = await eingabe.boundingBox();
  assert.ok(!schneidet(leiste, karte), "Quizleiste und Frage überlappen nicht");
  assert.ok(feld.y >= karte.y && feld.y + feld.height <= karte.y + karte.height + 1, "Eingabefeld liegt in der Karte");
  assert.ok(karte.y + karte.height <= 375);
});
