// Erster Eindruck (Stufe 8b F): Lichtpunkt zeichnet die Silhouette, die Zeichnung ist die Ladeanzeige, dann Überblendung
// ins Modell; Ladering am Dock-Chip bei später geladenen Ebenen.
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
  const geoeffnet = await oeffneApp(browser, server.url, { start: true, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  return geoeffnet;
}
const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));
const verzoegere = (muster, ms) => (seite) =>
  seite.route(muster, async (route) => {
    await new Promise((weiter) => setTimeout(weiter, ms));
    await route.continue();
  });
const zustand = (seite) => seite.evaluate(() => document.documentElement.dataset.start);
const warteZustand = (seite, soll, timeout = 30_000) =>
  seite.waitForFunction((w) => document.documentElement.dataset.start === w, soll, { timeout });
const stil = (seite, wahl, eigenschaft, pseudo = null) =>
  seite.evaluate(([w, e, p]) => getComputedStyle(document.querySelector(w), p)[e], [wahl, eigenschaft, pseudo]);
const beobachteZeichnung = (s) =>
  s.addInitScript(() => {
    window.__stand = [];
    const lies = () => {
      const w = Number(document.documentElement.dataset.zeichnung);
      if (w >= 0 && window.__stand.at(-1) !== w && document.documentElement.dataset.zeichnung) window.__stand.push(w);
    };
    new MutationObserver(lies).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-zeichnung"] });
  });

test("Lichtpunkt zeichnet, die Zeichnung wächst mit dem Ladestand und bleibt monoton", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    vorher: async (s) => {
      await beobachteZeichnung(s);
      await verzoegere(`**/${MODELLE.knochen}`, 2500)(s);
    },
  });
  await seite.locator("#poster .poster-bild").waitFor({ state: "visible", timeout: 900 });
  assert.equal(await zustand(seite), "zeichnet");
  assert.equal(await seite.locator("#poster-punkt").evaluate((e) => e.classList.contains("an")), true);
  // nach 1,2 s Mindestdauer wartet die Zeichnung auf das Laden: weit unter 100 %
  await seite.waitForTimeout(1600);
  const mitten = Number(await seite.evaluate(() => document.documentElement.dataset.zeichnung));
  assert.ok(mitten > 0.05 && mitten < 0.99, `Zeichnung bei ${mitten} statt zwischen Anfang und Ende, solange das Modell lädt`);
  await bereit(seite);
  const stand = await seite.evaluate(() => window.__stand);
  assert.ok(stand.length > 5, `zu wenige Zeichenschritte: ${stand.length}`);
  assert.deepEqual(stand, [...stand].sort((a, b) => a - b), "Zeichnung geht zurück");
  assert.equal(stand.at(-1), 1);
  assert.equal(await zustand(seite), "fertig");
  assert.equal(await seite.locator("#poster").isVisible(), false);
  assert.equal(await stil(seite, ".ansicht canvas", "opacity"), "1");
  assert.deepEqual(konsolenfehler, []);
});

test("Zeichnung dauert mindestens 1,2 s und höchstens 1,8 s plus Rest nach dem Laden", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => {
        new MutationObserver(() => {
          const w = document.documentElement.dataset;
          window.__zeiten ??= {};
          if (w.zeichnung && !("anfang" in window.__zeiten)) window.__zeiten.anfang = performance.now();
          if (w.start === "ein" && !("ein" in window.__zeiten)) window.__zeiten.ein = performance.now();
        }).observe(document, { attributes: true, subtree: true });
      }),
  });
  await bereit(seite);
  const { anfang, ein } = await seite.evaluate(() => window.__zeiten);
  const dauer = ein - anfang;
  assert.ok(dauer >= 1200, `Zeichnung nach ${dauer} ms schon fertig`);
  assert.ok(dauer < 3500, `Zeichnung dauert ${dauer} ms`);
});

test("Ein Tipp überspringt die Zeichnung sofort", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { start: { min: 20_000 } });
  await seite.waitForFunction(() => Boolean(window.__atlas?.viewer), null, { timeout: 30_000 });
  assert.equal(await zustand(seite), "zeichnet");
  await seite.mouse.click(300, 300);
  await warteZustand(seite, "ein", 3000);
  await bereit(seite);
});

test("Übergang: Heranfahren, Dock und Suche folgen gestaffelt", { timeout: 90_000 }, async (t) => {
  // Die Stile werden im Augenblick des Wechsels auf "ein" gelesen (nicht erst nach einem Rückruf des Prüfers):
  // das Fenster "ein" dauert nur 700 ms und kann bei langsamen Bildern vorbei sein, bevor die Abfrage ankommt.
  const { seite } = await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => {
        new MutationObserver(() => {
          if (document.documentElement.dataset.start !== "ein" || window.__ein) return;
          const stil = (wahl) => getComputedStyle(document.querySelector(wahl));
          window.__ein = {
            name: stil(".ansicht canvas").animationName,
            dauer: stil(".ansicht canvas").animationDuration,
            suche: stil(".suche").animationDelay,
            schalter: stil(".quiz-schalter").animationDelay,
            dock: stil(".ebenen").animationDelay,
          };
        }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-start"] });
      }),
  });
  await bereit(seite);
  const ein = await seite.evaluate(() => window.__ein);
  assert.equal(ein.name, "licht, ort-heranfahren");
  assert.equal(ein.dauer, "0.4s, 0.7s");
  assert.equal(ein.schalter, ein.suche);
  assert.equal(Math.round((parseFloat(ein.dock) - parseFloat(ein.suche)) * 1000), 60);
  assert.equal(await zustand(seite), "fertig");
});

test("Ladelinie gibt es nicht mehr, der Text in #lage bleibt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: verzoegere(`**/${MODELLE.knochen}`, 600) });
  assert.equal(await seite.locator("#ladelinie").count(), 0);
  assert.equal(await seite.locator("#lage").getAttribute("role"), "status");
  await seite.locator("#lage").filter({ hasText: "Modell wird geladen" }).waitFor({ state: "visible", timeout: 900 });
  await bereit(seite);
});

test("Ebene wird geladen: Dock-Chip zeigt den Ladering, danach nicht mehr", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { start: false, vorher: verzoegere(`**/${MODELLE.muskeln}`, 1500) });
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

test("prefers-reduced-motion: statische Silhouette ohne Zeichnung und Animation", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" }, vorher: verzoegere(`**/${MODELLE.knochen}`, 1200) });
  await seite.locator("#poster .poster-bild").waitFor({ state: "visible", timeout: 900 });
  assert.equal(await zustand(seite), "laedt");
  assert.equal(await stil(seite, ".poster-bild", "animationName"), "none");
  assert.equal(await seite.locator("#poster-punkt").evaluate((e) => e.classList.contains("an")), false);
  assert.equal(await seite.evaluate(() => document.documentElement.dataset.zeichnung ?? null), null);
  await bereit(seite);
  assert.equal(await zustand(seite), "fertig");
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
  assert.equal(await zustand(seite), "fertig");
});

test("Beim Laden nur Zeichnung und Ladetext: keine Bedienelemente, kein Modell; danach beides da", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: verzoegere(`**/${MODELLE.knochen}`, 2500) });
  await seite.locator("#poster .poster-bild").waitFor({ state: "visible", timeout: 900 });
  await seite.waitForTimeout(1500); // Zeichnung läuft, das Modell fehlt noch
  const sichtbar = ["#suche", "#quiz-an", "#quellen-knopf", "#ebenen", "#ebene-knochen", "#ebenen-knopf"];
  for (const wahl of sichtbar) {
    assert.equal(await seite.locator(wahl).isVisible(), false, `${wahl} ist beim Laden sichtbar`);
    assert.equal(await seite.locator(wahl).evaluate((e) => e.closest("[inert]") !== null), true, `${wahl} ist beim Laden nicht inert`);
  }
  assert.equal(await seite.locator(".ansicht canvas").evaluateAll((l) => l.every((c) => getComputedStyle(c).opacity === "0")), true);
  assert.equal(await seite.locator("#poster .poster-bild").isVisible(), true);
  assert.equal(await seite.locator("#lage").isVisible(), true);
  // Tastatur kommt nicht an die Bedienung: Tab landet auf nichts Sichtbarem
  await seite.keyboard.press("Tab");
  assert.equal(await seite.evaluate(() => document.activeElement === document.body || document.activeElement === null), true);
  await bereit(seite);
  assert.equal(await zustand(seite), "fertig");
  for (const wahl of sichtbar.filter((w) => w !== "#ebene-knochen")) assert.equal(await seite.locator(wahl).isVisible(), true, `${wahl} fehlt nach dem Laden`);
  assert.equal(await seite.locator("[inert]").count(), 0);
  assert.equal(await stil(seite, ".ansicht canvas", "opacity"), "1");
});
