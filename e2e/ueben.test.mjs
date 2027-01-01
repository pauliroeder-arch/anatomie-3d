// „Üben“: Seiten des Blatts, der Weg hinein und wieder heraus. Jede Runde und jede Übung führt dorthin zurück, wo sie begann.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneUeben, quizBereit } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";

const { strukturen } = JSON.parse(readFileSync(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
const NACH_ID = new Map(strukturen.map((s) => [s.id, s]));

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

async function oeffne(t, { breite = 393, hoehe = 852, ...rest } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" }, ...rest });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(g.seite);
  await g.seite.waitForFunction(() => { const a = window.__atlas; return a.tasten?.liste().length && a.faelle?.liste().length && a.bewegung?.liste().length && a.ansatzuebung?.liste().length && a.seitenuebung?.kapitel().length && a.werbinich?.vorrat().length && a.puzzle?.bereit(); });
  return g;
}
const blatt = (seite, name) => seite.locator(`#heute.da[data-seite="${name}"]`).waitFor();
const fokus = (seite) => seite.evaluate(() => document.activeElement?.dataset.fokus ?? document.activeElement?.id);
const frage = (seite) => seite.locator('#karte[data-quiz="frage"]').waitFor();

test("Seiten: hinein mit der Zeile, zurück mit Pfeil oder Escape; der Fokus bleibt an der Stelle", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await oeffneUeben(seite);
  assert.equal(await seite.locator("#heute-zurueck").isVisible(), false, "auf der Startseite gibt es kein Zurück");
  for (const [name, titel, zurueck] of [["modell", "Am Modell üben", () => seite.locator("#heute-zurueck").click()], ["spiele", "Spiele", () => seite.keyboard.press("Escape")], ["stand", "Mein Stand", () => seite.locator("#heute-zurueck").click()]]) {
    await seite.locator(`[data-fokus="seite-${name}"]`).click();
    await blatt(seite, name);
    assert.equal(await seite.locator("#heute-titel").innerText(), titel);
    assert.equal(await fokus(seite), "heute-titel");
    await zurueck();
    await blatt(seite, "start");
    assert.equal(await seite.locator("#heute-titel").innerText(), "Üben");
    assert.equal(await fokus(seite), `seite-${name}`);
  }
  await seite.keyboard.press("Escape");
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await oeffneUeben(seite); // beginnt immer auf der Startseite
  assert.deepEqual(konsolenfehler, []);
});

test("Jede Übung: ✕ führt auf die Seite zurück, auf der sie begann", { timeout: 170_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const wege = { modell: ["ansaetze", "bewegung", "kette", "tasten", "kennmuskeln"], spiele: ["werbinich", "puzzle", "seiten"], start: ["pruefung", "faelle"] };
  for (const [ort, namen] of Object.entries(wege)) for (const name of namen) {
    await oeffneUeben(seite, ort);
    await seite.locator(`#heute [data-fokus="${name}"]`).click();
    await seite.locator("#heute").waitFor({ state: "hidden" });
    await seite.locator({ pruefung: "#pruefung-zu", faelle: "#faelle-zu" }[name] ?? "#karte .schliessen").click();
    await blatt(seite, ort);
    await seite.locator("#heute-zu").click();
    await seite.locator("#heute").waitFor({ state: "hidden" });
  }
  // Hat etwas anderes übernommen, bleibt das Blatt zu
  await oeffneUeben(seite, "modell");
  await seite.locator('#heute [data-fokus="tasten"]').click();
  await seite.locator('#karte[data-tast="frage"]').waitFor();
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte h2", { hasText: "Femur" }).waitFor();
  await seite.locator("#karte .schliessen").click();
  await seite.waitForTimeout(400);
  assert.equal(await seite.locator("#heute").isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Antippen und raten: nach dem Tipp kommt die Frage, „Beenden“ führt zurück; die Suche ist wieder da", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await oeffneUeben(seite, "modell");
  await seite.locator('#heute [data-fokus="raten"]').click();
  await seite.locator("#raten-ende").waitFor({ state: "visible" });
  assert.match(await seite.locator("#quiz-stand").innerText(), /Antippen und raten[\s·]+Tippe im Modell etwas an\.[\s·]+\d+ von \d+ geschafft/);
  assert.equal(await seite.locator("#suche-knopf").isVisible(), false);
  const [x, y] = await seite.evaluate(() => { const v = window.__atlas.viewer, p = v.bildschirmPosition(v.mitteVon("corpus-sterni")); return [p.x, p.y]; });
  await seite.touchscreen.tap(x, y);
  await frage(seite);
  await seite.locator("#raten-ende").click(); // auch mitten in einer Frage
  await blatt(seite, "modell");
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.an()), false);
  await seite.locator("#heute-zu").click();
  assert.equal(await seite.locator("#suche-knopf").isVisible(), true);
  assert.deepEqual(konsolenfehler, []);
});

test("Abfrage starten: fragt reihum Knochen, Muskel, Band, Nerv aus dem Skript, egal was zu sehen ist; „Beenden“ stellt alles wieder her", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  const lage = () => seite.evaluate(() => { const a = window.__atlas; const k = a.viewer.kameraZustand(); return { ebenen: a.ebenenAn(), region: a.region(), kamera: [...k.position, ...k.ziel].map((z) => Math.round(z * 200) / 200) }; });
  const vorher = await lage();
  await oeffneUeben(seite);
  await seite.locator("#heute-neu").click();
  const arten = [];
  for (let i = 0; i < 4; i += 1) {
    await frage(seite);
    const s = NACH_ID.get(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()));
    arten.push(s.typ);
    assert.notEqual(s.im_skript, false, `${s.latein} steht im Skript`);
    await seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht" }).click();
    if (i < 3) await seite.locator("#karte").getByRole("button", { name: "Weiter" }).click();
  }
  assert.deepEqual(arten, ["knochen", "muskel", "band", "nerv"]);
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle", "in der Runde ist das Gefragte zu sehen");
  await seite.locator("#quiz-ende").click();
  await blatt(seite, "start");
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.an()), false);
  await seite.waitForFunction(() => { const e = window.__atlas.ebenenAn(); return e.knochen && !e.muskeln && !e.nerven && !e.baender; });
  assert.deepEqual(await lage(), vorher);
  assert.deepEqual(konsolenfehler, []);
});

test("„Abfragen“ auf der Karte: fragt genau diese eine, am Ende geht es zur Karte zurück (Muskel, Nerv, Band)", { timeout: 150_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  for (const id of ["brachialis-r", "n-radialis-r", strukturen.find((s) => s.typ === "band" && s.im_skript !== false).id]) {
    await seite.evaluate((id) => window.__atlas.waehle(id, { fliegen: false }), id);
    const name = await seite.locator("#karte h2").first().innerText();
    await seite.locator("#karte .karte-aktionen button", { hasText: /^Abfragen$/ }).click();
    await frage(seite);
    const gefragt = NACH_ID.get(await seite.evaluate(() => window.__atlas.quiz.aktuelleId()));
    assert.equal(gefragt.latein, NACH_ID.get(id).latein);
    assert.match(await seite.locator("#quiz-stand").innerText(), /Frage 1 von 1/);
    await seite.locator("#quiz-ende").click();
    await seite.waitForFunction((n) => !document.getElementById("karte").hidden && document.querySelector("#karte h2")?.innerText === n, name);
    assert.deepEqual(await seite.evaluate(() => [window.__atlas.quiz.an(), document.getElementById("heute").hidden]), [false, true]);
  }
  assert.deepEqual(konsolenfehler, []);
});

for (const [name, breite, hoehe] of [["iPhone SE 1", 320, 568], ["iPhone 15", 393, 852], ["iPhone quer", 844, 390], ["iPad hoch", 820, 1180], ["iPad quer", 1180, 820]]) {
  test(`Beim Abfragen steht oben nur die Leiste, „Beenden“ ist groß genug und frei (${name})`, { timeout: 90_000 }, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe, antwortart: null });
    await seite.evaluate(() => window.__atlas.heute.startRunde({ schluessel: ["muskel:M. extensor carpi radialis longus"] }));
    await frage(seite);
    const m = await seite.evaluate(() => {
      const r = (w) => document.querySelector(w).getBoundingClientRect();
      const k = r("#quiz-ende");
      const da = document.elementFromPoint(k.x + k.width / 2, k.y + k.height / 2);
      const andere = ["#haus-knopf", "#suche-knopf", "#heute-chip", "#suchform"].filter((w) => document.querySelector(w).checkVisibility({ visibilityProperty: true }));
      const l = r("#quizleiste");
      return { frei: da?.id === "quiz-ende", gross: k.width >= 44 && k.height >= 44, andere, drin: l.left >= 0 && l.right <= innerWidth && l.top >= 0 };
    });
    assert.deepEqual(m, { frei: true, gross: true, andere: [], drin: true });
  });
}

test("Sprachsteuerung: Der Name jeder Zeile beginnt mit dem, was zu sehen ist", { timeout: 90_000 }, async (t) => {
  // Ein wenig Lernstand: Dann steht rechts in der Zeile auch eine Zahl und auf dem Chip die Serie
  const karten = Object.fromEntries(["werbinich:M. sartorius", "muskel:M. sartorius"].map((k) => [k, { fach: 5, faellig: 99_999, z: Date.now() }]));
  const { seite } = await oeffne(t, { vorher: (s) => s.addInitScript((k) => localStorage.setItem("atlas.lernstand.v1", JSON.stringify(k)), { version: 1, geschafft: [], karten, heute: { ziel: 10, log: { [tagVon(Date.now()) - 1]: { a: 10, r: 10 } } } }) });
  const glatt = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const chip = await seite.locator("#heute-chip").evaluate((b) => [b.innerText, b.getAttribute("aria-label")]);
  assert.match(chip[0], /Üben\s+1 Tag/);
  assert.ok(glatt(chip[1]).startsWith(glatt(chip[0])), `Chip: ${JSON.stringify(chip)}`);
  for (const ort of ["start", "modell", "spiele", "stand"]) {
    await oeffneUeben(seite, ort);
    const zeilen = await seite.evaluate(() => {
      document.querySelectorAll("#heute details").forEach((d) => (d.open = true));
      return [...document.querySelectorAll("#heute-inhalt :is(button, summary)[aria-label]")].filter((b) => b.innerText.trim()).map((b) => [b.innerText, b.getAttribute("aria-label")]);
    });
    assert.ok(ort === "start" ? zeilen.length >= 3 : zeilen.length, `${ort}: ${zeilen.length} Zeilen`);
    for (const [zu, name] of zeilen) assert.ok(glatt(name).startsWith(glatt(zu)), `${ort}: „${glatt(zu)}“ steht nicht vorn in „${name}“`);
    await seite.locator("#heute-zu").click();
    await seite.locator("#heute").waitFor({ state: "hidden" });
  }
});
