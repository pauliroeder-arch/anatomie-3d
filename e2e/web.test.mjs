// Web-Ausgabe (npm run web) so, wie GitHub Pages sie ausliefert: statische Dateien, ohne window.claude, die Seite
// liegt in einem Unterordner (https://<name>.github.io/lernatlas/). Modelle kommen relativ aus models/.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";
import { baueWeb } from "../scripts/web.mjs";

let ordner;
let server; // Unterordner /lernatlas/
let wurzel; // Wurzel: die Seite liegt direkt unter /
let browser;
before(async () => {
  ordner = await mkdtemp(join(tmpdir(), "web-e2e-"));
  await baueWeb(pathToFileURL(join(ordner, "dist-web") + "/"));
  server = await starteServer(join(ordner, "dist-web"), { praefix: "/lernatlas/" });
  wurzel = await starteServer(join(ordner, "dist-web"));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
  await wurzel?.stop();
  await rm(ordner, { recursive: true, force: true });
});

async function oeffne(t, optionen = {}, adresse = server.url) {
  const geoeffnet = await oeffneApp(browser, adresse, optionen);
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}
const position = (seite, id) => seite.evaluate((id) => window.__atlas.bildschirmPosition(id), id);

test("Web-Ausgabe unter /lernatlas/: Modelle relativ geladen, Bild steht, Suche und Karte, keine fremden Dateien", { timeout: 120_000 }, async (t) => {
  const eigene = [];
  const { seite, konsolenfehler, fremde } = await oeffne(t, {
    vorher: (s) => s.on("request", (anfrage) => anfrage.url().startsWith(server.url) && eigene.push(new URL(anfrage.url()).pathname)),
  });
  const bild = await bildAuswerten(seite);
  assert.ok(bild.anteil > 0.02, `nur ${(bild.anteil * 100).toFixed(2)} % der Pixel zeigen das Modell`);
  assert.equal(await seite.locator("#lage").isVisible(), false, "Ladeanzeige noch sichtbar");
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r");
  assert.ok(await seite.locator("#karte").isVisible(), "Karte fehlt");
  assert.equal(await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true)), true);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.has("gluteus-maximus-r")), true);
  assert.ok(eigene.includes("/lernatlas/models/knochen.glb"), "Knochenmodell kommt relativ aus models/");
  assert.ok(eigene.includes("/lernatlas/models/muskeln.glb"), "Muskelmodell kommt relativ aus models/");
  assert.ok(!eigene.some((p) => p.endsWith("gefaesse.glb")), "Gefäße laden erst bei Bedarf");
  await seite.locator("#suche").fill("Halsschlagader");
  await seite.locator("#suche").press("Enter");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "a-carotis-communis-r");
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz());
  assert.ok(eigene.includes("/lernatlas/models/gefaesse.glb"), "Gefäßmodell kommt relativ aus models/");
  assert.ok(!eigene.some((p) => p.endsWith(".json")), "alle Texte stehen in der Seite");
  assert.ok(eigene.every((p) => p.startsWith("/lernatlas/")), `Anfrage außerhalb des Unterordners: ${eigene.filter((p) => !p.startsWith("/lernatlas/"))}`);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Web-Ausgabe an der Wurzel: lädt ebenso", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {}, wurzel.url);
  assert.ok((await bildAuswerten(seite)).anteil > 0.02);
  assert.deepEqual(konsolenfehler, []);
});

test("ohne window.claude: sofort lokaler Lernstand, kein Warten, Hinweis „in diesem Browser“", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  assert.equal(await seite.evaluate(() => typeof window.claude), "undefined");
  const start = Date.now();
  await seite.locator("#quiz-an").check();
  assert.equal(await seite.locator("#quiz-hinweis").innerText(), "Fortschritt bleibt in diesem Browser auf diesem Gerät.");
  assert.ok(Date.now() - start < 3000, "wartet auf eine Datenbank, die es nicht gibt");
  // Info-Dialog: Text der Web-Ausgabe, keine Rückmeldung an eine Datenbank, Lizenz-Link.
  await seite.evaluate(() => document.getElementById("quellen").showModal());
  const text = await seite.locator("#quellen").innerText();
  assert.match(text, /nur in diesem Browser auf diesem Gerät/);
  assert.doesNotMatch(text, /Artifact/);
  assert.equal(await seite.locator("#rueckmeldung").isHidden(), true);
  assert.equal(await seite.locator('#quellen a[href="LIZENZEN.txt"]').count(), 1);
});

test("Quiz läuft, der Lernstand bleibt nach dem Neuladen (localStorage)", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.locator("#quiz-an").check();
  await seite.locator("#quiz-start").click();
  await seite.locator("#quiz-feld-name").waitFor({ state: "visible" });
  const id = await seite.evaluate(() => window.__atlas.quiz.aktuelleId());
  const latein = await seite.evaluate((id) => window.__atlas.struktur(id).latein, id);
  await seite.locator("#quiz-feld-name").fill(latein);
  // Je nach Frage sind es mehrere Felder (Enter springt dann weiter): auflösen, übrige Felder selbst als richtig werten.
  await seite.getByRole("button", { name: "Auflösen" }).click();
  await seite.locator("#karte .quiz-ergebnis").first().waitFor();
  assert.equal(await seite.locator('#karte .quiz-ergebnis[data-feld="name"]').getAttribute("data-richtig"), "ja");
  for (const ergebnis of await seite.locator("#karte .quiz-ergebnis").all()) {
    if ((await ergebnis.getAttribute("data-richtig")) === "ja") continue;
    await ergebnis.getByRole("button", { name: /richtig/ }).first().click();
  }
  await seite.getByRole("button", { name: "Weiter" }).click();
  const gespeichert = await seite.evaluate(() => localStorage.getItem("atlas.lernstand.v1"));
  assert.equal(JSON.parse(gespeichert ?? "{}").geschafft?.length, 1, `Lernstand lokal nicht gespeichert: ${gespeichert}`);
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.locator("#quiz-an").check();
  await seite.waitForFunction(() => /\b1 von \d+ geschafft/.test(document.getElementById("quiz-stand").textContent));
  assert.deepEqual(konsolenfehler, []);
});

test("Fehler melden: Zeile zum Kopieren, nichts wird gesendet", { timeout: 120_000 }, async (t) => {
  const { seite, kontext } = await oeffne(t, { kontext: { permissions: [] } });
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("verweigert")) } }));
  await seite.getByRole("button", { name: "Fehler melden" }).click();
  await seite.locator("#fehlerzeile").waitFor({ state: "visible" });
  assert.match(await seite.locator("#fehlerzeile").inputValue(), /femur-r|Femur/);
  assert.equal(await seite.locator("#melde-text").isVisible(), false, "kein Formular ohne Datenbank");
  void kontext;
});

test("404.html leitet in den Projektordner um", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.goto(`${server.url}404.html`);
  await seite.waitForURL(server.url);
});

// iOS-Home-Bildschirm-App. iOS 26 gibt ihr eine um die Statusleiste zu kurze Fläche, solange das Dokument nicht höher ist (WebKit 301108);
// ein gesperrtes Dokument (overflow: hidden) zählt dabei nicht. Nachstellen lässt sich hier nur, was die Seite dafür tun muss.
const appModus = (seite) => seite.addInitScript(() => Object.defineProperty(navigator, "standalone", { configurable: true, get: () => true }));
const telefon = { breite: 393, hoehe: 852, skala: 1, kontext: { hasTouch: true, isMobile: true } };
const sichereZonen = async (seite, top, bottom) => {
  const cdp = await seite.context().newCDPSession(seite);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, bottom } });
};
const unterkanten = (seite) =>
  seite.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect().bottom;
    return { fenster: window.innerHeight, html: r("html"), body: r("body"), buehne: r(".buehne"), dock: r(".ebenen") };
  });

test("App-Modus (Home-Bildschirm): Dokument fordert den ganzen Bildschirm an, ohne zu scrollen; Bühne und Dock reichen nach unten", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { ...telefon, vorher: appModus });
  await sichereZonen(seite, 59, 34);
  const stil = await seite.evaluate(() => {
    const h = getComputedStyle(document.documentElement);
    return { app: document.documentElement.hasAttribute("data-app"), html: h.overflowY, body: getComputedStyle(document.body).overflowY, min: h.minHeight, scroll: document.documentElement.scrollHeight };
  });
  assert.equal(stil.app, true);
  assert.equal(stil.html, "visible", "gesperrtes html: iOS vergrößert die Fläche nicht");
  assert.equal(stil.body, "visible");
  assert.match(stil.min, /min\(852px, .*59px/, `min-height: ${stil.min}`);
  assert.equal(stil.scroll, 852, "höher als der Bildschirm: die Seite ließe sich verschieben");
  assert.equal(await seite.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(27, 35, 43)", "Bühnenfarbe (viewer.js liest sie vom body)");
  const u = await unterkanten(seite);
  assert.equal(u.html, 852);
  assert.equal(u.buehne, 852);
  assert.ok(u.dock > 852 - 40 && u.dock <= 852 - 16, `Dock endet bei ${u.dock}`);
});

test("App-Modus: feste Statusleiste (oben 0) und Querformat scrollen ebenso wenig", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { ...telefon, vorher: appModus });
  await sichereZonen(seite, 0, 34);
  const hoehe = () => seite.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
  assert.deepEqual(await hoehe(), [852, 852]);
  await seite.setViewportSize({ width: 852, height: 393 });
  assert.deepEqual(await hoehe(), [393, 393]);
});

test("normaler Modus: Dock-Position gleich, Anzeige prüfen zeigt Werte", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, telefon);
  assert.equal(await seite.evaluate(() => document.documentElement.hasAttribute("data-app")), false);
  const u = await unterkanten(seite);
  assert.equal(u.body, u.fenster, "normaler Modus: body endet am Fenster");
  assert.equal(u.buehne, u.fenster);
  await seite.evaluate(() => document.getElementById("quellen").showModal());
  await seite.locator("#anzeige-pruefen summary").click();
  await seite.waitForFunction(() => document.getElementById("anzeige-werte").children.length > 0);
  const text = await seite.locator("#anzeige-werte").innerText();
  assert.match(text, /Standalone\s+nein/);
  assert.match(text, /100svh/);
});
