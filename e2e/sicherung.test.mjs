// Lernstand sichern und laden (Einstellungen): Datei, Teilen, Zusammenführen, Ersetzen, Rückgängig, kaputte Dateien,
// Artifact mit Datenbank und Text zum Kopieren. Die Uhr ist eingespeist.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { baueSicherung } from "../app/js/sicherung.js";
import { tagVon } from "../app/js/leitner.js";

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

const FEST = new Date(2026, 11, 23, 12, 0).getTime();
const HEUTE = tagVon(FEST);
const LOKAL = "atlas.lernstand.v1";
const karte = (fach, vorMs) => ({ fach, faellig: HEUTE, z: FEST - vorMs });
const HIER = {
  geschafft: ["knochen:Femur", "knochen:Tibia"],
  karten: { "knochen:Femur": karte(4, 1000), "knochen:Tibia": karte(1, 9000), "knochen:Fibula": karte(2, 5000) },
  heute: { ziel: 10, zielZ: 1, log: { [HEUTE]: { a: 3, z: 10 } } },
};
const DORT = {
  geschafft: ["knochen:Femur", "knochen:Patella"],
  karten: { "knochen:Femur": karte(1, 8000), "knochen:Tibia": karte(3, 2000), "knochen:Patella": karte(2, 7000) },
  heute: { ziel: 20, zielZ: 2, log: { [HEUTE]: { a: 5, z: 20 }, [HEUTE - 1]: { a: 20, z: 20 } } },
};

/** `artifact`: window.claude mit Datenbank (Stand HIER dort); sonst liegt HIER im localStorage. */
async function oeffne(t, { breite = 393, hoehe = 852, stand = HIER, artifact = false, handy = false, teilen = null, ohneZwischenablage = false } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: handy, isMobile: handy, reducedMotion: "reduce", acceptDownloads: true },
    vorher: (seite) => seite.addInitScript(({ jetzt, schluessel, stand, artifact, teilen, ohneZwischenablage }) => {
      Date.now = () => jetzt;
      localStorage.setItem("atlas.willkommen.gesehen", "1");
      const daten = stand && { version: 1, ...stand };
      if (artifact) {
        window.__db = daten;
        const doc = { get: async () => ({ exists: Boolean(window.__db), data: () => structuredClone(window.__db) }), set: async (o) => void (window.__db = structuredClone(o)) };
        window.claude = { use: async (n) => (n === "db" ? { doc: () => doc } : n === "user" ? { id: async () => "u1" } : null) };
      } else if (daten && !sessionStorage.getItem("gesetzt")) {
        localStorage.setItem(schluessel, JSON.stringify(daten));
        sessionStorage.setItem("gesetzt", "1");
      }
      if (teilen) {
        window.__geteilt = [];
        navigator.canShare = () => true;
        navigator.share = async ({ files }) => {
          if (teilen === "abbruch") throw new DOMException("zu", "AbortError");
          if (teilen === "gesperrt") throw new DOMException("nein", "NotAllowedError");
          window.__geteilt.push({ name: files[0].name, text: await files[0].text() });
        };
      }
      if (ohneZwischenablage) navigator.clipboard.writeText = async () => { throw new DOMException("nein", "NotAllowedError"); };
    }, { jetzt: FEST, schluessel: LOKAL, stand, artifact, teilen, ohneZwischenablage }),
  });
  t.after(() => g.kontext.close());
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.locator("#quiz-an:not([disabled])").waitFor({ state: "attached" });
  // Weg über Info → „Was gespeichert wird“
  await seite.locator("#quellen-knopf").click();
  await seite.locator("#sicherung-oeffnen").click();
  await seite.locator("#einstellungen[open]").waitFor();
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, [], "nichts geht nach draußen");
};
const lokal = (seite) => seite.evaluate((k) => JSON.parse(localStorage.getItem(k)), LOKAL);
const meldung = (seite, text) => seite.locator("#sicherung-status", { hasText: text }).waitFor();
const waehle = (seite, inhalt, name = "lernstand.json") =>
  seite.locator("#lernstand-datei").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(inhalt) });
const DATEI = baueSicherung(DORT, FEST - 86_400_000);

test("Sichern: Download mit Datum im Namen; die Datei lässt sich auf einem leeren Gerät laden", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { breite: 1180, hoehe: 820 });
  const [download] = await Promise.all([g.seite.waitForEvent("download"), g.seite.locator("#lernstand-sichern").click()]);
  assert.equal(download.suggestedFilename(), "lernatlas-lernstand-2026-12-23.json");
  const text = await readFile(await download.path(), "utf8");
  assert.deepEqual(JSON.parse(text).stand.karten, HIER.karten);
  await meldung(g.seite, "Download gestartet: lernatlas-lernstand-2026-12-23.json");
  sauber(g);
  await g.kontext.close();

  const h = await oeffne(t, { stand: null });
  await h.seite.locator("#lernstand-sichern").click();
  await meldung(h.seite, "noch nichts zu sichern");
  await waehle(h.seite, text);
  await h.seite.locator("#sicherung-vergleich", { hasText: "3 Karten kommen dazu" }).waitFor();
  await h.seite.locator("#sicherung-zusammen").click();
  await meldung(h.seite, "Zusammengeführt: 3 Karten.");
  const da = await lokal(h.seite);
  assert.deepEqual(da.karten, HIER.karten);
  assert.deepEqual(da.heute.log, HIER.heute.log);
  sauber(h);
});

test("Handy: Sichern öffnet das Teilen-Blatt mit der Datei; Abbrechen und Sperre werden freundlich gemeldet", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { handy: true, teilen: "ja" });
  await g.seite.locator("#lernstand-sichern").tap();
  await meldung(g.seite, "Dateien");
  const [datei] = await g.seite.evaluate(() => window.__geteilt);
  assert.equal(datei.name, "lernatlas-lernstand-2026-12-23.json");
  assert.deepEqual(JSON.parse(datei.text).stand.geschafft, HIER.geschafft);
  await g.seite.evaluate(() => (navigator.share = async () => { throw new DOMException("zu", "AbortError"); }));
  await g.seite.locator("#lernstand-sichern").tap();
  await meldung(g.seite, "Abgebrochen");
  await g.seite.evaluate(() => (navigator.share = async () => { throw new DOMException("nein", "NotAllowedError"); }));
  await Promise.all([g.seite.waitForEvent("download"), g.seite.locator("#lernstand-sichern").tap()]);
  // Tippflächen mindestens 44 px, nichts ragt seitlich heraus
  await waehle(g.seite, DATEI);
  await g.seite.locator("#sicherung-vergleich").waitFor();
  await g.seite.locator("#sicherung-text summary").tap();
  for (const el of await g.seite.locator("#sicherung :is(button, summary, textarea):visible").all()) {
    const k = await el.boundingBox();
    assert.ok(k.height >= 44 && k.width >= 44, `${await el.innerText()}: ${k.width}×${k.height}`);
  }
  assert.equal(await g.seite.locator("#einstellungen").evaluate((d) => d.scrollWidth <= d.clientWidth), true);
  sauber(g);
});

test("Laden: erst Vergleich, dann Zusammenführen ohne Verlust, einmal Rückgängig; nach dem Neuladen noch da", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const vorher = await lokal(seite);
  await waehle(seite, DATEI);
  const kasten = seite.locator("#sicherung-vergleich");
  await kasten.waitFor();
  const text = await kasten.innerText();
  assert.match(text, /Datei vom 22\.12\.2026/);
  assert.match(text, /Karten\s+3\s+3/);
  assert.match(text, /Übungstage\s+2\s+1/);
  assert.match(text, /1 Karte kommt dazu und 1 Karte wird aktualisiert\. Nichts geht verloren\./);
  assert.deepEqual(await lokal(seite), vorher, "bis hier ist nichts geändert");
  await seite.locator("#sicherung-zusammen").click();
  await meldung(seite, "Zusammengeführt: 4 Karten.");
  const da = await lokal(seite);
  assert.deepEqual(da.karten, { "knochen:Femur": karte(4, 1000), "knochen:Tibia": karte(3, 2000), "knochen:Fibula": karte(2, 5000), "knochen:Patella": karte(2, 7000) });
  assert.equal(da.heute.ziel, 20);
  // Rückgängig bleibt möglich, auch wenn das Blatt zwischendurch zu war
  await seite.locator("#einstellungen-zu").click();
  await seite.locator("#quellen-knopf").click();
  await seite.locator("#einstellungen-knopf").click();
  await seite.locator("#sicherung-zurueck").click();
  await meldung(seite, "Rückgängig gemacht");
  assert.equal(await seite.locator("#sicherung-zurueck").isHidden(), true);
  assert.deepEqual((await lokal(seite)).karten, HIER.karten);
  // Noch einmal laden (dieselbe Datei) und neu öffnen
  await waehle(seite, DATEI);
  await seite.locator("#sicherung-zusammen").click();
  await meldung(seite, "Zusammengeführt");
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal(Object.keys((await lokal(seite)).karten).length, 4);
  sauber(g);
});

test("Ersetzen fragt nach, nennt den Verlust, lässt sich abbrechen und rückgängig machen", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await waehle(seite, DATEI);
  await seite.locator("#sicherung-ersetzen").click();
  // Fibula fehlt in der Datei; Femur ist dort älter bewertet, Tibia dort noch nicht geschafft
  assert.equal(await seite.locator("#sicherung-folge").innerText(), "1 Karte geht verloren und 2 Karten fallen auf einen älteren Stand zurück.");
  await seite.locator("#sicherung-nein").click();
  await seite.locator("#sicherung-zusammen").waitFor();
  assert.deepEqual((await lokal(seite)).karten, HIER.karten);
  await seite.locator("#sicherung-ersetzen").click();
  await seite.locator("#sicherung-ja").click();
  await meldung(seite, "Ersetzt: 3 Karten.");
  assert.deepEqual((await lokal(seite)).karten, DORT.karten);
  await seite.locator("#sicherung-zurueck").click();
  await meldung(seite, "Rückgängig gemacht");
  assert.deepEqual((await lokal(seite)).karten, HIER.karten);
  sauber(g);
});

test("Kaputte, fremde, neuere und riesige Dateien: klare Meldung, nichts geändert, nichts wird Markup", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const vorher = await lokal(seite);
  const boese = JSON.parse(DATEI);
  boese.stand.geschafft.push('<img src=x onerror="window.__boese=1">');
  for (const [inhalt, text] of [
    [DATEI.slice(0, 200), "beschädigt"],
    [Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x10]), "beschädigt"],
    ["", "beschädigt"],
    ['{"name":"etwas anderes"}', "keine Lernstand-Datei"],
    [JSON.stringify({ ...boese, format: 99 }), "neueren Fassung"],
    [Buffer.alloc(5_000_000, 32), "viel zu groß"],
    [JSON.stringify({ ...boese, gesichert: "<b>x</b>" }), "beschädigt"],
  ]) {
    await waehle(seite, inhalt);
    await meldung(seite, text);
    assert.equal(await seite.locator("#sicherung-vergleich").isHidden(), true);
  }
  assert.deepEqual(await lokal(seite), vorher);
  await waehle(seite, JSON.stringify(boese)); // gültige Form, bösartiger Schlüssel: bleibt bloßer Text
  await seite.locator("#sicherung-zusammen").click();
  await meldung(seite, "Zusammengeführt");
  assert.equal(await seite.evaluate(() => window.__boese ?? document.querySelectorAll('img[src="x"]').length), 0);
  sauber(g);
});

test("Artifact: Stand aus der Datenbank, Text zum Kopieren und Einfügen, Ersetzen und Rückgängig in der Datenbank", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { artifact: true, ohneZwischenablage: true });
  const { seite } = g;
  await seite.locator("#lernstand-sichern").click();
  await meldung(seite, "Text kopieren");
  await seite.locator("#sicherung-kopieren").click();
  await meldung(seite, "markiert");
  const text = await seite.locator("#sicherung-feld").inputValue();
  assert.deepEqual(JSON.parse(text).stand.karten, HIER.karten);
  await seite.locator("#sicherung-text-laden").click();
  await seite.locator("#sicherung-vergleich", { hasText: "Beide Stände sind gleich" }).waitFor();
  await seite.locator("#sicherung-feld").fill(DATEI);
  await seite.locator("#sicherung-text-laden").click();
  await seite.locator("#sicherung-ersetzen").click();
  await seite.locator("#sicherung-ja").click();
  await meldung(seite, "Ersetzt: 3 Karten.");
  await seite.waitForFunction(() => window.__db.karten["knochen:Patella"] && !window.__db.karten["knochen:Fibula"]);
  assert.deepEqual(await seite.evaluate(() => window.__db.karten), DORT.karten);
  await seite.locator("#sicherung-zurueck").click();
  await seite.waitForFunction(() => window.__db.karten["knochen:Fibula"] && !window.__db.karten["knochen:Patella"]);
  assert.deepEqual(await seite.evaluate(() => window.__db.karten), HIER.karten);
  sauber(g);
});
