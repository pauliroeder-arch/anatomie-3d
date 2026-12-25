// Willkommen für Neue und Info-Dialog (Versionsstand, Rückmeldung, Datenschutz).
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

test("Willkommen kommt nicht mehr von selbst; aus dem Info-Dialog des Startbildschirms ist es aufrufbar und führt ins Modell", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { willkommen: true });
  const blatt = seite.locator("#willkommen");
  const start = seite.locator("#startseite");
  assert.equal(await start.isVisible(), true, "der Startbildschirm empfängt");
  await seite.waitForTimeout(900);
  assert.equal(await blatt.isVisible(), false);
  await seite.locator("#startseite-info").click();
  assert.match(await seite.locator("#version").innerText(), /\S/);
  await seite.locator("#willkommen-nochmal").click();
  await blatt.waitFor({ state: "visible" });
  assert.match(await blatt.innerText(), /Physiotherapie-Ausbildung/);
  assert.match(await blatt.innerText(), /Bewegungsapparat in 3D.*Ursprung, Ansatz, Innervation und Funktion/s);
  assert.doesNotMatch(await blatt.innerText(), /Becken|Wirbelsäule/);
  assert.match(await blatt.innerText(), /DocCheck, Wikipedia.*ohne Gewähr/s);
  assert.equal(await seite.locator("#gesten").isHidden(), true, "Gesten-Hilfe wartet");
  await seite.locator("#willkommen-zu").click();
  await blatt.waitFor({ state: "hidden" });
  assert.equal(await start.isVisible(), true, "✕ führt dahin zurück, wo man war");
  await seite.locator("#startseite-info").click();
  await seite.locator("#willkommen-nochmal").click();
  await seite.locator("#willkommen-los").click();
  assert.equal(await start.isVisible(), false, "„Los geht’s“ führt ins Modell");
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal(await start.isVisible(), true, "der Startbildschirm kommt jedes Mal");
  assert.equal(await seite.locator("#startseite-neu").isVisible(), false, "der Hinweis nur beim ersten Mal");
  assert.deepEqual(konsolenfehler, []);
});

test("Ohne Speicher (localStorage wirft) kommt der Startbildschirm trotzdem und lässt sich schließen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    willkommen: true,
    vorher: (s) =>
      s.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("gesperrt", "SecurityError"); } })),
  });
  assert.equal(await seite.locator("#startseite-neu").isVisible(), true);
  await seite.locator("#startseite-modell").click();
  assert.equal(await seite.locator("#startseite").isVisible(), false);
  assert.equal(await seite.locator("#haus-knopf").isVisible(), true);
});

test("Rückmeldung im Info-Dialog landet anonym in der Sammlung; ohne Datenbank fehlt der Abschnitt", { timeout: 90_000 }, async (t) => {
  const mit = await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => {
        window.__meldungen = [];
        const db = { collection: (name) => ({ add: async (daten) => window.__meldungen.push({ name, daten }) }), doc: () => ({ get: async () => ({ exists: false }), set: async () => {} }) };
        window.claude = { use: async (n) => (n === "db" ? db : n === "user" ? { id: async () => "u1" } : null) };
      }),
  });
  await mit.seite.locator("#quellen-knopf").click();
  await mit.seite.locator("#rueckmeldung").waitFor({ state: "visible", timeout: 4000 });
  await mit.seite.locator('[data-daumen="runter"]').click();
  await mit.seite.locator("#rueckmeldung-text").fill("Karte zu lang");
  await mit.seite.locator("#rueckmeldung-senden").click();
  await mit.seite.getByText("Danke – die Rückmeldung ist angekommen.").waitFor({ timeout: 2000 });
  const eintraege = await mit.seite.evaluate(() => window.__meldungen);
  assert.equal(eintraege.length, 1);
  assert.equal(eintraege[0].name, "meldungen");
  assert.deepEqual(Object.keys(eintraege[0].daten).sort(), ["art", "daumen", "text", "version", "zeit"]);
  assert.equal(eintraege[0].daten.daumen, "runter");

  const ohne = await oeffne(t, {});
  await ohne.seite.locator("#quellen-knopf").click();
  await ohne.seite.waitForTimeout(300);
  assert.equal(await ohne.seite.locator("#rueckmeldung").isVisible(), false);
  assert.match(await ohne.seite.locator("#quellen").innerText(), /Was gespeichert wird/);
});
