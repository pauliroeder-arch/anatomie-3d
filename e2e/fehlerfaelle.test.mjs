// Fehlerfälle: Speicher hängt (D1) und Modell lässt sich nicht laden (D2). Gewartet wird auf Ereignisse, nicht auf Uhren.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";
import { MODELLE } from "../app/js/modell.js";

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } };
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
  const g = await oeffneApp(browser, server.url, { ...HANDY, ...optionen });
  t.after(() => g.kontext.close());
  return g;
}
const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));

test("Speicher hängt: Hinweis „Lernstand wird geladen …“, danach geht das Quiz mit dem lokalen Stand", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    // Mitschreiben ab dem ersten Moment: Lädt das Modell langsam, ist der Hinweis vorbei, bevor die App bereit ist.
    vorher: (s) => s.addInitScript(() => {
      window.claude = { use: () => new Promise(() => {}) };
      window.__gezeigt = [];
      new MutationObserver(() => {
        const h = document.getElementById("hinweis");
        if (h && !h.hidden && window.__gezeigt.at(-1) !== h.textContent) window.__gezeigt.push(h.textContent);
      }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
    }),
  });
  await bereit(seite);
  await seite.waitForFunction(() => window.__gezeigt.some((x) => x.includes("Lernstand wird geladen")), null, { timeout: 8000 });
  await seite.locator("#hinweis").waitFor({ state: "hidden", timeout: 8000 }); // nach dem Zeitlimit gilt der lokale Stand
  await seite.locator("label.quiz-schalter").tap();
  await seite.locator("#quiz-start").tap();
  await seite.locator(".quiz-feld input, .quiz-frage").first().waitFor({ state: "visible", timeout: 8000 });
  assert.equal(await seite.locator("#quiz-hinweis").innerText(), "Fortschritt bleibt in diesem Browser auf diesem Gerät.");
  assert.deepEqual(konsolenfehler, []);
});

for (const [name, route, offline, erwartet] of [
  ["404", (r) => r.fulfill({ status: 404, body: "fehlt" }), false, "Das Modell konnte nicht geladen werden."],
  ["abgebrochen", (r) => r.abort("failed"), false, "Das Modell konnte nicht geladen werden."],
  ["halbes Modell", async (r) => {
    const antwort = await r.fetch();
    const koerper = await antwort.body();
    return r.fulfill({ response: antwort, body: koerper.subarray(0, koerper.length >> 1) });
  }, false, "Das Modell konnte nicht geladen werden."],
  ["offline", (r) => r.abort("internetdisconnected"), true, "Keine Verbindung: Das Modell konnte nicht geladen werden."],
]) {
  test(`Modell ${name}: Meldung, Hinweis „Suche und Karten funktionieren trotzdem“, Neu laden, Suche geht`, { timeout: 90_000 }, async (t) => {
    const { seite } = await oeffne(t, {
      vorher: async (s) => {
        if (offline) await s.addInitScript(() => Object.defineProperty(Navigator.prototype, "onLine", { get: () => false }));
        await s.route(`**/${MODELLE.knochen}`, route);
      },
    });
    await bereit(seite);
    await seite.getByText(erwartet, { exact: true }).waitFor({ state: "visible", timeout: 10_000 });
    assert.ok(await seite.getByText("Suche und Karten funktionieren trotzdem.").isVisible(), "Zusatz fehlt");
    assert.ok(await seite.getByRole("button", { name: "Neu laden" }).isVisible());
    await oeffneSuche(seite);
    await seite.locator("#suche").fill("Femur");
    await seite.locator("#suche").press("Enter");
    await seite.locator("#karte").waitFor({ state: "visible" });
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r");
  });
}
