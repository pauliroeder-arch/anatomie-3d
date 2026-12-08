// Die Einzeldatei so, wie claude.ai sie in Safari auf dem iPhone ausliefert (Abfrage-Modus): Nur die Seite selbst
// trägt den Zugangsschlüssel, jede weitere eigene Datei antwortet mit 403. Die App muss so vollständig laufen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";
import { baueEinzeldatei } from "../scripts/einzeldatei.mjs";

let ordner;
let server;
let browser;
before(async () => {
  ordner = await mkdtemp(join(tmpdir(), "einzeldatei-"));
  await writeFile(join(ordner, "index.html"), await baueEinzeldatei());
  server = await starteServer(ordner, { nurSeite: true });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
  await rm(ordner, { recursive: true, force: true });
});

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, optionen);
  t.after(() => geoeffnet.kontext.close());
  return geoeffnet;
}
const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());

async function sucheFemur(seite) {
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  assert.equal(await auswahl(seite), "femur-r");
  assert.ok(await seite.locator("#karte").isVisible(), "Karte fehlt");
}

test("Einzeldatei: Modell, Suche und Karte, obwohl jede weitere eigene Datei 403 liefert", { timeout: 120_000 }, async (t) => {
  const eigene = [];
  const { seite, konsolenfehler, fremde } = await oeffne(t, {
    vorher: (s) => s.on("request", (anfrage) => anfrage.url().startsWith(server.url) && eigene.push(anfrage.url())),
  });
  await bereit(seite);
  const bild = await bildAuswerten(seite);
  assert.ok(bild.anteil > 0.02, `nur ${(bild.anteil * 100).toFixed(2)} % der Pixel zeigen das Modell`);
  assert.equal(await seite.locator("#lage").isVisible(), false, "Ladeanzeige noch sichtbar");
  await sucheFemur(seite);
  // Die Muskeln kommen ebenfalls aus der Seite: eingebettet, erst beim Einschalten entpackt.
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)), true);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.has("gluteus-maximus-r")), true);
  assert.deepEqual(eigene, [server.url], "nur die Seite selbst darf von der eigenen Adresse kommen");
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Einzeldatei ohne three.js: Meldung mit „Neu laden“, Suche und Karten gehen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: (s) => s.route("https://cdn.jsdelivr.net/**", (route) => route.abort()) });
  await bereit(seite);
  assert.ok(await seite.getByText("Das Modell konnte nicht geladen werden.").isVisible());
  assert.ok(await seite.getByRole("button", { name: "Neu laden" }).isVisible());
  await sucheFemur(seite);
});

// Nur ein Anhaltspunkt wie in app.test.mjs: Die echte Messung ist der Test auf dem Handy.
test("Einzeldatei: erstes Bild unter Handy-Emulation mit 4-fach gedrosselter CPU", { timeout: 240_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    breite: 390,
    hoehe: 844,
    skala: 3,
    kontext: { isMobile: true, hasTouch: true },
    vorher: async (s) => {
      const cdp = await s.context().newCDPSession(s);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    },
  });
  const erstesBild = await seite.evaluate(() =>
    window.__atlas.bereit.then(
      () => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(() => weiter(performance.now())))),
    ),
  );
  t.diagnostic(`erstes Bild nach ${(erstesBild / 1000).toFixed(1)} s`);
  assert.ok(erstesBild > 0 && (await bildAuswerten(seite)).anteil > 0.01, "kein Modell im Bild");
});
