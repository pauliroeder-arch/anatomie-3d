// Erster Eindruck (Stufe 8b F): Poster-Silhouette und Ladelinie vor dem Modell, eine Überblendung, Ladering am Dock-Chip.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { MODELLE } from "../app/js/modell.js";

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
  return geoeffnet;
}
const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));
const verzoegere = (muster, ms) => (seite) =>
  seite.route(muster, async (route) => {
    await new Promise((weiter) => setTimeout(weiter, ms));
    await route.continue();
  });
const stil = (seite, wahl, eigenschaft, pseudo = null) =>
  seite.evaluate(([w, e, p]) => getComputedStyle(document.querySelector(w), p)[e], [wahl, eigenschaft, pseudo]);

test("Silhouette und Ladelinie stehen vor dem Modell und sind danach weg", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { vorher: verzoegere(`**/${MODELLE.knochen}`, 1500) });
  await seite.locator("#poster .poster-bild").waitFor({ state: "visible", timeout: 900 });
  assert.equal(await seite.locator("#ladelinie").isVisible(), true);
  assert.equal(await seite.locator("#lage").isVisible(), true);
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.start), "laedt");
  // Silhouette: nur Eis mit 35 % Linienstärke-Deckkraft, atmet über die Deckkraft (2,4 s)
  assert.equal(await stil(seite, ".poster-bild", "animationName"), "atmen");
  assert.equal(await stil(seite, ".poster-bild", "animationDuration"), "2.4s");
  assert.equal(await stil(seite, ".poster-bild", "strokeOpacity"), "0.35");
  await bereit(seite);
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.start), "fertig");
  assert.equal(await seite.locator("#poster").isVisible(), false);
  assert.equal(await seite.locator("#ladelinie").isVisible(), false);
  assert.equal(await stil(seite, ".ansicht canvas", "opacity"), "1");
  assert.deepEqual(konsolenfehler, []);
});

test("Ladelinie zeigt den echten Fortschritt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: async (s) => {
      await s.addInitScript(() => {
        window.__anteile = [];
        new MutationObserver(() => {
          const wert = document.getElementById("ladelinie")?.style.getPropertyValue("--p");
          if (wert && window.__anteile.at(-1) !== wert) window.__anteile.push(wert);
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"] });
      });
      await verzoegere(`**/${MODELLE.knochen}`, 800)(s);
    },
  });
  await bereit(seite);
  const anteile = (await seite.evaluate(() => window.__anteile)).map(Number);
  assert.ok(anteile.length > 0 && anteile.at(-1) === 1, `Fortschritt ${JSON.stringify(anteile)} endet nicht bei 1`);
  assert.deepEqual(anteile, [...anteile].sort((a, b) => a - b), "Fortschritt geht zurück");
});

test("Übergang: Modell wird erst mit dem Heranfahren sichtbar, Dock und Suche folgen gestaffelt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: verzoegere(`**/${MODELLE.knochen}`, 600) });
  await seite.waitForFunction(() => document.documentElement.dataset.start === "ein", null, { timeout: 30_000 });
  assert.equal(await stil(seite, ".ansicht canvas", "animationName"), "licht, ort-heranfahren");
  assert.equal(await stil(seite, ".ansicht canvas", "animationDuration"), "0.4s, 0.7s");
  const suche = await stil(seite, ".suche", "animationDelay");
  const dock = await stil(seite, ".ebenen", "animationDelay");
  assert.equal(Math.round((parseFloat(dock) - parseFloat(suche)) * 1000), 60);
  await bereit(seite);
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.start), "fertig");
});

test("Ebene wird geladen: Dock-Chip zeigt den Ladering, danach nicht mehr", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: verzoegere(`**/${MODELLE.muskeln}`, 1500) });
  await bereit(seite);
  const chip = '.dock-item[data-ebene="muskeln"]';
  assert.equal(await stil(seite, chip, "animationName", "::before"), "none");
  await seite.evaluate(() => {
    window.__laden = window.__atlas.zeigeEbene("muskeln", true);
  });
  assert.equal(await seite.locator("#ebene-muskeln").isDisabled(), true);
  assert.equal(await stil(seite, chip, "animationName", "::before"), "ladering");
  await seite.evaluate(() => window.__laden);
  assert.equal(await seite.locator("#ebene-muskeln").isDisabled(), false);
  assert.equal(await stil(seite, chip, "animationName", "::before"), "none");
});

test("prefers-reduced-motion: keine Animation, Poster sofort weg", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" }, vorher: verzoegere(`**/${MODELLE.knochen}`, 1200) });
  await seite.locator("#poster .poster-bild").waitFor({ state: "visible", timeout: 900 });
  assert.equal(await stil(seite, ".poster-bild", "animationName"), "none");
  assert.equal(await stil(seite, ".ladelinie", "transitionDuration"), "0s");
  await bereit(seite);
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.start), "fertig");
  assert.equal(await seite.locator("#poster").isVisible(), false);
  assert.equal(await stil(seite, ".ansicht canvas", "animationName"), "none");
  assert.equal(await stil(seite, ".ansicht canvas", "opacity"), "1");
});

test("Modell fehlt: Silhouette verschwindet, Fehlerzustand bleibt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: (s) => s.route(`**/${MODELLE.knochen}`, (route) => route.fulfill({ status: 404, body: "fehlt" })),
  });
  await bereit(seite);
  assert.equal(await seite.locator("#poster").isVisible(), false);
  assert.ok(await seite.getByText("Das Modell konnte nicht geladen werden.").isVisible());
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.start), "fertig");
});
