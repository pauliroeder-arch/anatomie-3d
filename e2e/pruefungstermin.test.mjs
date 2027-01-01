// Prüfungstermin in „Heute“: eintragen, Portion lesen, genau so viele neue Fragen bekommen, letzte Tage, löschen.
// Die Uhr ist eingespeist, der volle Datensatz bleibt (Stoff nach Region und Skript).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, quizBereit } from "./hilfen.mjs";
import { tagVon } from "../app/js/leitner.js";
import { schluessel } from "../app/js/pruefen.js";
import { vorrat } from "../app/js/quiz.js";
import { gruppeVon } from "../app/js/region.js";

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

const FEST = new Date(2026, 11, 15, 12, 0).getTime();
const HEUTE = tagVon(FEST);
const DATEN = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen;
const ALLE = { knochen: true, baender: true, muskeln: true, nerven: true };
const zahl = (filter) => vorrat(DATEN.filter(filter), ALLE).length;

async function oeffne(t, { heute, karten = {}, breite = 390, hoehe = 844 } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (seite) => seite.addInitScript(({ jetzt, stand }) => {
      Date.now = () => jetzt;
      if (localStorage.getItem("atlas.willkommen.gesehen")) return; // Neuladen behält den Stand
      localStorage.setItem("atlas.willkommen.gesehen", "1");
      if (stand) localStorage.setItem("atlas.lernstand.v1", JSON.stringify(stand));
    }, { jetzt: FEST, stand: heute || Object.keys(karten).length ? { version: 1, geschafft: [], karten, ...(heute ? { heute } : {}) } : null }),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(g.seite);
  await g.seite.locator("#heute-chip").click();
  await g.seite.locator("#heute.da").waitFor();
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
/** Im offenen Blatt zu „Mein Stand“ (dort steht der Termin) und zurück. */
const zuStand = (seite) => seite.locator('#heute [data-fokus="seite-stand"]').click();
const zumStart = (seite) => seite.locator("#heute-zurueck").click();
const gespeichert = (seite) => seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1"))?.heute?.pruefung ?? null);
const mitTermin = (tage, mehr = {}) => ({ ziel: 10, zielZ: 1, log: {}, zuletzt: null, pruefung: { tag: HEUTE + tage, stoff: [], skript: true, z: 1, ...mehr } });

test("Termin eintragen: Vorschau rechnet mit, Speichern zeigt die Portion, die Runde hat genau so viele Fragen; nach Neuladen noch da", { timeout: 150_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await zuStand(seite);
  await seite.locator("#heute-termin > summary").click();
  assert.equal(await seite.locator("[data-fokus=termin-sichern]").isDisabled(), true);
  await seite.locator("#termin-datum").fill("2027-02-01"); // 48 Tage, davon 45 mit Neuem
  const alles = zahl((s) => s.im_skript !== false);
  assert.match(await seite.locator("#heute-termin .termin-vorschau").innerText(), new RegExp(`^${alles} noch nie gefragt, das sind etwa ${Math.ceil(alles / 45)} neue am Tag\\.$`));
  await seite.locator("#heute-termin .termin-stoff button", { hasText: "Arm" }).click();
  const arm = zahl((s) => s.im_skript !== false && [null, "obere"].includes(gruppeVon(s)));
  const jeTag = Math.ceil(arm / 45);
  assert.match(await seite.locator("#heute-termin .termin-vorschau").innerText(), new RegExp(`^${arm} noch nie gefragt, das sind etwa ${jeTag} neue am Tag\\.$`));
  await seite.locator("[data-fokus=termin-sichern]").click();
  assert.match(await seite.locator("#heute-termin > summary").innerText(), /^Prüfung am Mo\., 1\. Februar, Arm$/);
  await zumStart(seite);
  assert.equal(await seite.locator(".heute-faellig p").innerText(), `Noch 48 Tage: heute ${jeTag} neue`);
  assert.deepEqual(await gespeichert(seite), { tag: HEUTE + 48, stoff: ["obere"], skript: true, z: FEST });
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await quizBereit(seite);
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  await seite.locator("#heute-neu").click();
  await seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.match(await seite.locator("#quiz-stand").textContent(), new RegExp(`Frage 1 von ${jeTag}\\b`));
  sauber(g);
});

test("Portion geschafft: „Fertig für heute“ mit leisem Angebot zum Vorziehen; Fälliges außerhalb des Stoffs wartet", { timeout: 120_000 }, async (t) => {
  const bein = DATEN.find((s) => s.typ === "muskel" && s.im_skript !== false && gruppeVon(s) === "untere");
  const g = await oeffne(t, { heute: { ...mitTermin(48, { stoff: ["obere"] }), neu: { tag: HEUTE, n: 50 } }, karten: { [schluessel(bein)]: { fach: 1, faellig: HEUTE, z: 1 } } });
  assert.equal(await g.seite.locator("#heute-fertig").innerText(), "Fertig für heute");
  assert.equal(await g.seite.locator(".heute-faellig p").innerText(), "Noch 48 Tage: die Portion für heute ist geschafft");
  await g.seite.locator("#heute-noch", { hasText: "10 neue Fragen vorziehen" }).click();
  await g.seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.match(await g.seite.locator("#quiz-stand").textContent(), /Frage 1 von 10\b/);
  sauber(g);
});

test("Zwei Tage vorher: nichts Neues, die wackligsten Karten zum Auffrischen; Löschen bringt den gewohnten Knopf zurück", { timeout: 120_000 }, async (t) => {
  const drei = vorrat(DATEN.filter((s) => s.typ === "knochen" && s.im_skript !== false), ALLE).slice(0, 3).map((e) => e.schluessel);
  const g = await oeffne(t, { heute: mitTermin(2), karten: Object.fromEntries(drei.map((k) => [k, { fach: 4, faellig: HEUTE + 5, z: 1 }])) });
  const { seite } = g;
  assert.equal(await seite.locator(".heute-faellig p").innerText(), "Noch 2 Tage: jetzt nur noch wiederholen");
  assert.equal(await seite.locator("#heute-auffrischen").innerText(), "3 Fragen auffrischen");
  await zuStand(seite);
  await seite.locator("#heute-termin > summary").click();
  await seite.locator("#heute-termin .heute-leise").click();
  assert.equal(await seite.locator("#heute-termin > summary").innerText(), "Prüfungstermin eintragen");
  await zumStart(seite);
  assert.equal(await seite.locator("#heute-neu").innerText(), "Neue Fragen üben");
  assert.equal((await gespeichert(seite)).tag, null);
  sauber(g);
});

test("Auffrischen startet eine Runde mit genau diesen Karten", { timeout: 120_000 }, async (t) => {
  const drei = vorrat(DATEN.filter((s) => s.typ === "knochen" && s.im_skript !== false), ALLE).slice(0, 3).map((e) => e.schluessel);
  const g = await oeffne(t, { heute: mitTermin(1), karten: Object.fromEntries(drei.map((k) => [k, { fach: 4, faellig: HEUTE + 5, z: 1 }])) });
  await g.seite.locator("#heute-auffrischen").click();
  await g.seite.locator("#karte input").first().waitFor({ state: "visible" });
  assert.match(await g.seite.locator("#quiz-stand").textContent(), /Frage 1 von 3\b/);
  sauber(g);
});

test("Mit Termin bleiben auf kleinen Handys Lernauswahl, Hauptknopf und „Für die Prüfung“ ohne Rollen da; das Formular ist bedienbar", { timeout: 200_000 }, async (t) => {
  for (const [breite, hoehe] of [[320, 568], [375, 667], [844, 390]]) {
    for (const log of [{}, { [HEUTE]: { a: 12, z: 10 } }]) {
      const g = await oeffne(t, { breite, hoehe, heute: { ...mitTermin(41), log } });
      await g.seite.waitForFunction(() => window.__atlas.tasten?.liste().length && window.__atlas.faelle?.liste().length && window.__atlas.bewegung?.liste().length);
      await g.seite.evaluate(() => window.__atlas.heute?.zeichne?.());
      const mass = await g.seite.evaluate(() => {
        const rand = document.getElementById("heute-inhalt").getBoundingClientRect();
        return [...document.querySelectorAll('#heute-inhalt :is(#heute-auswahl > summary, .heute-faellig button, [data-block="pruefung"] .heute-art)')].filter((k) => k.getBoundingClientRect().bottom > rand.bottom + 1).map((k) => k.dataset.fokus);
      });
      assert.deepEqual(mass, [], `${breite}×${hoehe} ${JSON.stringify(log)}`);
      await zuStand(g.seite);
      await g.seite.locator("#heute-termin > summary").click();
      const klein = await g.seite.evaluate(() => {
        const inhalt = document.getElementById("heute-inhalt");
        return { quer: inhalt.scrollWidth > inhalt.clientWidth + 1, klein: [...document.querySelectorAll("#heute-termin :is(summary, button:not([hidden]), input[type=date])")].filter((k) => k.getBoundingClientRect().height < 43.5).length };
      });
      assert.deepEqual(klein, { quer: false, klein: 0 }, `${breite}×${hoehe}`);
      sauber(g);
      await g.kontext.close();
    }
  }
});
