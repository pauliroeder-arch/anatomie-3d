// Verwechslungs-Trainer: im Quiz Vertauschtes steht in „Heute“, lässt sich vergleichen und beide abfragen.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneUeben, quizBereit } from "./hilfen.mjs";

let browser, server;
before(async () => { [browser, server] = await Promise.all([chromium.launch(), starteServer(new URL("../app/", import.meta.url).pathname)]); });
after(async () => { await browser?.close(); await server?.stop(); });

const PAAR = "muskel:M. adductor brevis|muskel:M. adductor longus";
async function oeffne(t, { breite = 390, hoehe = 844, paare = {} } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (p) => p.addInitScript((start) => {
      localStorage.setItem("atlas.willkommen.gesehen", "1");
      if (!localStorage.getItem("atlas.verwechslungen.v1")) localStorage.setItem("atlas.verwechslungen.v1", start);
    }, JSON.stringify(paare)),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(async () => { await window.__atlas.bereit; });
  await quizBereit(g.seite);
  return g.seite;
}

test("Falscher Name im Quiz: das Paar steht in „Heute“", { timeout: 90_000 }, async (t) => {
  const seite = await oeffne(t);
  assert.equal(await seite.evaluate(() => window.__atlas.verwechslungen.liste().length), 0);
  await seite.evaluate(async () => {
    window.__atlas.quiz.setzeAntwortart("chips");
    await window.__atlas.heute.startRunde({ schluessel: ["muskel:M. gracilis"], nur: ["muskel:M. gracilis"] }, null);
  });
  const chips = seite.locator("#karte .antwort-chip");
  await chips.first().waitFor();
  await chips.filter({ hasNotText: "gracilis" }).first().click();
  for (let i = 0; i < 12 && !(await seite.evaluate(() => window.__atlas.verwechslungen.liste().length)); i++) {
    const weiter = seite.locator("#karte").getByRole("button", { name: /^(Weiter|Auflösung)$/ });
    if (await weiter.isVisible().catch(() => false)) await weiter.click();
    else await seite.locator("#karte .antwort-chip:not([disabled])").first().click({ timeout: 2000 }).catch(() => {});
    await seite.waitForTimeout(150);
  }
  const liste = await seite.evaluate(() => window.__atlas.verwechslungen.liste());
  assert.equal(liste.length, 1);
  assert.ok(liste[0].paar.includes("muskel:M. gracilis"));
});

for (const [name, breite, hoehe] of [["iPhone hoch", 390, 844], ["iPhone SE", 320, 568], ["iPhone quer", 844, 390], ["iPad quer", 1180, 820]]) {
  test(`Vergleich (${name}): zwei Farben, Kartenzeilen nebeneinander, danach alles wie vorher`, { timeout: 90_000 }, async (t) => {
    const seite = await oeffne(t, { breite, hoehe, paare: { [PAAR]: { n: 3, w: 4, z: 1, g: [] } } });
    await seite.evaluate(() => {
      const v = window.__atlas.viewer, alt = v.zeigeRollen.bind(v);
      v.zeigeRollen = (r) => { window.__rollen = r ? [...r] : []; alt(r); };
    });
    await oeffneUeben(seite, "stand");
    const zeile = seite.locator('[data-block="vertauscht"] .heute-zeile');
    assert.match(await zeile.innerText(), /adductor brevis oder M\. adductor longus\s+3-mal verwechselt/);
    await zeile.click();
    const blatt = seite.locator("#vergleich");
    await blatt.waitFor();
    await seite.waitForFunction(() => window.__rollen?.length === 2);
    assert.deepEqual(await seite.evaluate(() => window.__rollen), [["adductor-brevis-r", "agonist1"], ["adductor-longus-r", "antagonist"]]);
    assert.match(await blatt.innerText(), /Ursprung/i);
    const m = await seite.evaluate(() => {
      const b = document.getElementById("vergleich"), r = b.getBoundingClientRect(), k = document.getElementById("vergleich-abfragen").getBoundingClientRect();
      const i = document.getElementById("vergleich-inhalt");
      return { drin: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && k.bottom <= r.bottom && k.height >= 44, quer: i.scrollWidth <= i.clientWidth, kopf: document.getElementById("vergleich-zu").getBoundingClientRect().height };
    });
    assert.ok(m.drin && m.quer && m.kopf >= 40, JSON.stringify(m));
    await seite.keyboard.press("Escape");
    await blatt.waitFor({ state: "hidden" });
    await seite.locator('#heute.da[data-seite="stand"]').waitFor(); // dorthin, wo es begann
    assert.deepEqual(await seite.evaluate(() => [window.__rollen, window.__atlas.ebenenAn().muskeln]), [[], false]);
  });
}

test("„Beide abfragen“ startet eine Runde mit genau diesen zwei; beide auf Anhieb erkannt räumt das Paar weg", { timeout: 90_000 }, async (t) => {
  const seite = await oeffne(t, { paare: { [PAAR]: { n: 1, w: 2, z: 1, g: [] } } });
  await seite.evaluate(() => window.__atlas.quiz.setzeAntwortart("zeigen"));
  await oeffneUeben(seite, "stand");
  await seite.locator('[data-block="vertauscht"] .heute-zeile').click();
  await seite.locator("#vergleich-abfragen").click();
  await seite.locator("#vergleich").waitFor({ state: "hidden" });
  await seite.waitForFunction(() => /Tippe auf: M\. adductor (brevis|longus)/.test(document.getElementById("karte").innerText));
  await seite.evaluate(() => ["muskel:M. adductor brevis", "muskel:M. adductor longus"].forEach((k) => window.__atlas.verwechslungen.gewusst(k)));
  assert.equal(await seite.evaluate(() => window.__atlas.verwechslungen.liste().length), 0);
});

test("Zwei Knochenpunkte: der Name zeigt den Punkt am Modell und ist als gewählt markiert", { timeout: 60_000 }, async (t) => {
  const seite = await oeffne(t);
  await seite.evaluate(() => window.__atlas.vergleich.oeffne(["punkt:Tuberculum majus", "punkt:Tuberculum minus"]));
  const namen = seite.locator("#vergleich button.vergleich-name");
  await seite.waitForFunction(() => window.__atlas.auswahl()?.startsWith("tuberculum-majus"));
  assert.deepEqual(await namen.evaluateAll((k) => k.map((x) => x.getAttribute("aria-pressed"))), ["true", "false"]);
  await namen.nth(1).click();
  assert.match(await seite.evaluate(() => window.__atlas.auswahl()), /^tuberculum-minus/);
  assert.deepEqual(await namen.evaluateAll((k) => k.map((x) => x.getAttribute("aria-pressed"))), ["false", "true"]);
  assert.match(await seite.locator("#vergleich").innerText(), /Ansatz von/i);
  await seite.locator("#vergleich-zu").click();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
});

test("Suche während des Vergleichs: das Blatt weicht der Karte", { timeout: 60_000 }, async (t) => {
  const seite = await oeffne(t, { paare: { [PAAR]: { n: 1, w: 2, z: 1, g: [] } } });
  await seite.evaluate((p) => window.__atlas.vergleich.oeffne(p.split("|")), PAAR);
  await seite.locator("#vergleich").waitFor();
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#vergleich").waitFor({ state: "hidden" });
  assert.equal(await seite.locator("#karte").isVisible(), true);
});
