// Funktion eines Bands im Prüfungsgespräch, die die App nicht lesen kann: frei erzählen, aufdecken, selbst beurteilen.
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

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320]]) {
  test(`Funktion eines Bands (${name}): erst selbst erzählen, dann Kartenzeile und eigenes Urteil`, { timeout: 120_000 }, async (t) => {
    const { seite, kontext, konsolenfehler, fremde } = await oeffneApp(browser, server.url, {
      breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
      vorher: (s) => s.addInitScript(() => {
        localStorage.setItem("atlas.willkommen.gesehen", "1");
        window.__quizZufall = () => 0.99;
      }),
    });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    await seite.evaluate(() => window.__atlas.pruefung.oeffne());
    await seite.locator("[data-thema=kapitel]").click();
    await seite.locator("#pruefung-kapitel").selectOption({ label: "Bänder: Sprunggelenke" });
    await seite.locator('[data-dauer="15"]').click();
    await seite.locator("#pruefung-start").click();
    const aufdecken = seite.locator("#pruefung-aufdecken");
    for (let i = 0; i < 40 && !(await aufdecken.count()); i++) { // bis zur ersten Frage dieser Art
      await seite.locator("#pruefung-weiss-nicht").click();
      await seite.locator("#pruefung-weiter").click();
    }
    assert.match(await seite.locator("#pruefung-frage").innerText(), /^Welche Funktion ha(t|ben) /);
    assert.equal(await seite.locator("#pruefung-antwort").count(), 0, "kein Textfeld: Die App kann diese Antwort nicht lesen");
    assert.equal(await seite.locator("#pruefung-loesung").count(), 0, "noch nichts verraten");
    assert.match(await aufdecken.innerText(), /Funktion zeigen/);
    const ganzDa = async (wahl) => {
      const k = await seite.locator(wahl).boundingBox();
      assert.ok(k && k.height >= 44 && k.x >= 0 && k.x + k.width <= breite && k.y >= 0 && k.y + k.height <= hoehe, `${wahl} ganz zu sehen: ${JSON.stringify(k)}`);
    };
    await ganzDa("#pruefung-aufdecken");
    await aufdecken.click();
    const text = (await seite.locator("#pruefung-loesung").innerText()).trim();
    const karten = await seite.evaluate(() => window.__atlas.daten.strukturen.filter((s) => s.typ === "band").flatMap((s) => [...s.kern, ...(s.mehr ?? [])]).filter((z) => z.startsWith("**Funktion:**")).map((z) => z.slice(13).replace(/\*\*/g, "").trim().toLowerCase()));
    assert.ok(text.split(/\n+/).every((z) => karten.includes(z.trim().toLowerCase())), `wörtlich von der Karte: ${text}`);
    for (const u of ["sass", "luecke", "fehlt"]) await ganzDa(`[data-urteil=${u}]`);
    await seite.locator("[data-urteil=luecke]").click();
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    assert.match(await seite.locator("#pruefung").innerText(), /lückenhaft: [^\n]*Funktion/);
    assert.deepEqual([konsolenfehler, fremde], [[], []]);
  });
}

test("Knochenpunkt ohne Muskeln: Lage und Form beschreiben, dann die Karte", { timeout: 120_000 }, async (t) => {
  const { seite, kontext, konsolenfehler, fremde } = await oeffneApp(browser, server.url, {
    breite: 390, hoehe: 844, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => {
      localStorage.setItem("atlas.willkommen.gesehen", "1");
      window.__quizZufall = () => 0.99;
    }),
  });
  t.after(() => kontext.close());
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("[data-thema=kapitel]").click();
  const kapitel = await seite.locator("#pruefung-kapitel option").allInnerTexts();
  await seite.locator("#pruefung-kapitel").selectOption({ label: kapitel.find((k) => /^Knochenpunkte: .*(Ober|Becken|Hüft|Bein)/.test(k)) });
  await seite.locator('[data-dauer="15"]').click();
  await seite.locator("#pruefung-start").click();
  const frage = seite.locator("#pruefung-frage");
  for (let i = 0; i < 40 && !/^Beschreiben Sie Lage und Form/.test(await frage.innerText()); i++) {
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").click();
  }
  assert.equal(await seite.locator("#pruefung-aufdecken").innerText(), "Beschreibung zeigen");
  await seite.locator("#pruefung-aufdecken").click();
  assert.ok((await seite.locator("#pruefung-loesung").innerText()).length > 15);
  await seite.locator("[data-urteil=sass]").click();
  assert.deepEqual([konsolenfehler, fremde], [[], []]);
});
