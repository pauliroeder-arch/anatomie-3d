// Startbildschirm: drei Wege vor dem Modell, Haus-Knopf zurück; passt auf jede Bildschirmgröße.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { uebenZeile } from "../app/js/startseite.js";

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

async function oeffne(t, { breite = 393, hoehe = 852, link = null, start = true, vorher, ...rest } = {}) {
  const klein = Math.min(breite, hoehe) < 700;
  const o = await oeffneApp(browser, server.url, { breite, hoehe, willkommen: start, kontext: { hasTouch: true, isMobile: klein, reducedMotion: "reduce" }, ...rest,
    vorher: vorher ?? (link && ((s) => s.addInitScript((h) => location.hash || history.replaceState(null, "", h), link))) });
  t.after(() => o.kontext.close());
  await o.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return o;
}
const offen = (seite) => seite.evaluate(() => window.__atlas.startseite.offen());

test("Neben „Quiz und Üben“ steht nur eine Zahl, und nur wenn etwas fällig ist", () => {
  assert.equal(uebenZeile(null), "");
  assert.equal(uebenZeile({ faellig: 0, hatDaten: false }), "");
  assert.equal(uebenZeile({ faellig: 0, hatDaten: true }), "");
  assert.equal(uebenZeile({ faellig: 1, hatDaten: true }), "1 fällig");
  assert.equal(uebenZeile({ faellig: 8, hatDaten: true }), "8 fällig");
});

for (const [breite, hoehe] of [[320, 568], [375, 667], [393, 852], [852, 393], [667, 375], [568, 320], [768, 1024], [1280, 800]]) {
  test(`Startbildschirm ${breite}×${hoehe}: alles ohne Scrollen da, nichts überlappt oder ist abgeschnitten`, { timeout: 100_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    assert.equal(await offen(seite), true);
    const messe = () => seite.evaluate(() =>
      [...document.querySelectorAll("#startseite-titel, #startseite-info, #startseite-wahl h3, .startseite-knopf, #startseite-neu")].map((e) => {
        const r = e.getBoundingClientRect();
        // Name und Zahl; ohne Fälliges ist das Zahlenfeld leer und nicht da
        const name = document.createRange();
        name.selectNodeContents(e.firstChild);
        const texte = e.matches(".startseite-knopf") ? [name, ...[...e.querySelectorAll("small")].filter((k) => k.textContent)].map((k) => k.getBoundingClientRect()) : [];
        return { name: e.id || e.tagName, knopf: e.tagName === "BUTTON", x: r.x, y: r.y, r: r.right, u: r.bottom, w: r.width, h: r.height,
          drin: texte.every((k) => k.top >= r.top + 2 && k.bottom <= r.bottom - 2 && k.right <= r.right - 20) };
      }));
    const teile = await messe();
    assert.equal(teile.length, 7);
    for (const e of teile) {
      assert.ok(e.w > 0 && e.x >= 0 && e.y >= 0 && e.r <= breite && e.u <= hoehe, `${e.name} ragt hinaus: ${JSON.stringify(e)}`);
      if (e.knopf) assert.ok(e.w >= 44 && e.h >= 44, `${e.name} zu klein`);
      assert.ok(e.drin, `Text in ${e.name} abgeschnitten`);
    }
    for (const [i, a] of teile.entries()) for (const b of teile.slice(i + 1)) {
      assert.ok(!(a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.u - 0.5 && b.y < a.u - 0.5), `${a.name} überlappt ${b.name}`);
    }
    // Mit vielen Fälligen passt die Zahl daneben, ohne dass der Name umbricht
    await seite.evaluate(() => (document.getElementById("startseite-ueben-zeile").textContent = "128 fällig"));
    for (const [i, e] of (await messe()).entries()) assert.ok(e.drin && Math.abs(e.h - teile[i].h) < 1 && e.u <= hoehe, `${e.name} mit Zahl: ${JSON.stringify(e)}`);
    assert.equal(await seite.evaluate(() => ["suche", "suche-knopf", "heute-chip", "quiz-an", "ebenen", "haus-knopf"].filter((id) => document.getElementById(id).checkVisibility({ visibilityProperty: true })).join()), "", "vom Modell ist nichts zu sehen");
    // Im Modell: Haus-Knopf groß genug, überlappt nichts in der Kopfzeile
    await seite.locator("#startseite-modell").click();
    assert.equal(await offen(seite), false);
    const kopf = await seite.evaluate(() => ["#haus-knopf", "#suche-knopf", "#suche", "#heute-chip", ".quiz-schalter", "#quellen-knopf", ".kopf h1"].map((s) => document.querySelector(s)).filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.offsetWidth > 2)
      .map((e) => { const r = e.getBoundingClientRect(); return { name: e.id || e.className || e.tagName, x: r.x, y: r.y, r: r.right, u: r.bottom, w: r.width, h: r.height }; }));
    assert.equal(kopf[0].name, "haus-knopf");
    assert.ok(kopf[0].w >= 44 && kopf[0].h >= 44);
    for (const e of kopf) assert.ok(e.x >= 0 && e.r <= breite, `${e.name} ragt hinaus`);
    for (const [i, a] of kopf.entries()) for (const b of kopf.slice(i + 1)) assert.ok(!(a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.u - 0.5 && b.y < a.u - 0.5), `${a.name} überlappt ${b.name}`);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Die drei Wege: Modell, Quiz und Üben, Erklärungen; Haus-Knopf führt zurück", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  assert.match(await seite.locator("#startseite-neu").innerText(), /DocCheck, Wikipedia.*ohne Gewähr/);
  await seite.locator("#startseite-erklaerungen").click();
  await seite.getByRole("dialog", { name: "Erklärungen", exact: true }).waitFor();
  assert.equal(await offen(seite), false);
  await seite.locator("#physio-zu").click();
  assert.equal(await offen(seite), true);
  assert.equal(await seite.locator("#startseite-neu").isVisible(), false, "der Hinweis steht nur beim ersten Mal da");
  await seite.locator("#startseite-ueben").click();
  await seite.locator("#heute").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#heute-titel").innerText(), "Quiz und Üben");
  assert.equal(await offen(seite), false);
  await seite.keyboard.press("Escape");
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await seite.locator("#haus-knopf").click();
  await seite.keyboard.press("Escape");
  assert.equal(await offen(seite), false, "Escape führt ins Modell");
  assert.deepEqual(konsolenfehler, []);
});

test("Filme noch unterwegs: die Knöpfe stehen schon richtig, ein früher Tipp auf „Erklärungen“ kommt an", { timeout: 60_000 }, async (t) => {
  let weiter;
  const halt = new Promise((r) => (weiter = r));
  const { seite, konsolenfehler } = await oeffne(t, { vorher: (s) => s.route("**/data/physiologie.json", async (r) => (await halt, r.continue())) });
  const lage = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const p = v.bildschirmPosition(v.box.max.clone());
    return [...[...document.querySelectorAll(".startseite-knopf")].map((k) => k.getBoundingClientRect().top), p.x, p.y].map(Math.round);
  });
  assert.equal(await seite.evaluate(() => Boolean(window.__atlas.physiologie)), false);
  const vorher = await lage();
  assert.equal(vorher.length, 5);
  await seite.locator("#startseite-erklaerungen").click();
  assert.equal(await seite.locator("#startseite-erklaerungen").getAttribute("aria-busy"), "true");
  assert.equal(await offen(seite), true);
  assert.deepEqual(await lage(), vorher);
  weiter();
  await seite.getByRole("dialog", { name: "Erklärungen", exact: true }).waitFor();
  assert.equal(await offen(seite), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Ohne Filme kein leerer Bereich", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { vorher: (s) => s.route("**/data/physiologie.json", (r) => r.abort()) });
  while (!konsolenfehler.some((f) => f.includes("Erklärungen nicht geladen"))) await seite.waitForTimeout(100);
  assert.equal(await offen(seite), true);
  assert.equal(await seite.locator("#startseite-erklaerungen").isVisible(), false);
});

test("Haus und zurück: Karte und Blick sind wieder da; Übungen enden", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { start: false });
  assert.equal(await offen(seite), false);
  await seite.evaluate(() => window.__atlas.waehle("humerus-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(900);
  const kamera = () => seite.evaluate(() => JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Math.round(w * 100) / 100 : w)));
  const vorher = await kamera();
  await seite.evaluate(() => window.__atlas.startseite.oeffne());
  await seite.waitForTimeout(700);
  assert.notEqual(await kamera(), vorher, "der Startbildschirm hat seinen eigenen Ausschnitt");
  await seite.locator("#startseite-modell").click();
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "humerus-r");
  assert.equal(await kamera(), vorher);
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.evaluate(() => window.__atlas.werbinich.starte());
  assert.equal(await seite.evaluate(() => window.__atlas.werbinich.aktiv()), true);
  await seite.evaluate(() => window.__atlas.startseite.oeffne());
  assert.equal(await seite.evaluate(() => window.__atlas.werbinich.aktiv()), false);
  await seite.locator("#startseite-modell").click();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink geht vor; ein Link ins Leere führt auf den Startbildschirm", { timeout: 100_000 }, async (t) => {
  const { seite } = await oeffne(t, { link: "#s=femur-r" });
  await seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await offen(seite), false);
  const leer = await oeffne(t, { link: "#s=gibtsnicht" });
  await leer.seite.waitForFunction(() => window.__atlas.startseite.offen());
});

test("Gesten-Hilfe wartet auf den Startbildschirm; dahinter ist nichts mit der Tastatur erreichbar", { timeout: 100_000 }, async (t) => {
  const { seite } = await oeffne(t, { willkommen: { gestenNach: 50 } });
  await seite.waitForTimeout(600);
  assert.equal(await seite.locator("#gesten").isVisible(), false);
  const erreicht = new Set();
  for (let i = 0; i < 8; i += 1) {
    await seite.keyboard.press("Tab");
    erreicht.add(await seite.evaluate(() => (document.activeElement === document.body ? "body" : document.activeElement.closest("#startseite") ? "start" : document.activeElement.id || document.activeElement.tagName)));
  }
  assert.deepEqual([...erreicht].filter((w) => w !== "start" && w !== "body"), []);
  await seite.locator("#startseite-modell").click();
  await seite.locator("#gesten").waitFor({ state: "visible", timeout: 8000 });
});
