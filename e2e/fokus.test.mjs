// Lernmodus Fokus: Start aus der Karte und aus „Fokus wählen“, Runde nur aus dem Pool, Beenden räumt auf.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { erstelleFokus } from "../app/js/fokus.js";

const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));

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
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" }, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
const stand = (seite) => seite.locator("#quiz-stand").textContent();
/** Wartet auf die nächste Frage (Feld sichtbar) und gibt die aktuelle Struktur-ID zurück. */
const frageId = async (seite) => {
  await seite.locator("#karte .quiz-frage").waitFor();
  return seite.evaluate(() => window.__atlas.quiz.aktuelleId());
};
/** Löst die offene Frage leer auf und bewertet „Nochmal“ → Weiter. */
async function ueberspringe(seite) {
  await seite.locator("#karte .quiz-frage").waitFor();
  const aufloesen = seite.locator("#karte .quiz-frage button", { hasText: "Auflösen" });
  await aufloesen.click();
  await seite.locator("#karte button", { hasText: "Weiter" }).click();
}

test("Start aus der Knochenkarte: nur Pool, Leiste zeigt den Fokus, Beenden räumt auf", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const knopf = seite.locator("#karte .fokus-knopf", { hasText: "Abfragen" });
  await knopf.waitFor();
  assert.deepEqual(await seite.locator("#karte .karte-aktionen button").allInnerTexts(), ["Abfragen", "Prüfung", "Isolieren", "Bewegung", "Ausblenden"]);
  const wahl = seite.locator("#karte .karte-auswahl button");
  assert.equal(await wahl.first().isVisible(), false, "Auswahl erst auf Tipp");
  await knopf.click();
  assert.equal(await knopf.getAttribute("aria-expanded"), "true");
  assert.deepEqual(await wahl.allInnerTexts(), ["Femur", "Hüftgelenk", "Kniegelenk"]);
  await wahl.filter({ hasText: "Femur" }).click();
  await seite.locator("#quiz-ende").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#quiz-an").isChecked(), true);
  assert.equal(await seite.locator("#quiz-ende").innerText(), "Fokus beenden");
  assert.equal(await seite.locator("#quiz-fokus").isHidden(), true);
  assert.match(await stand(seite), /^Fokus: Femur · Frage 1 von 10 · \d+ von \d+ geschafft$/);

  // Zehn Fragen aus dem Pool: jede Struktur gehört zum Pool des Femur (oder ist eine Fokus-Frage)
  const pool = await seite.evaluate(() => {
    const p = window.__atlas.quiz.fokusDaten.pool("femur-r");
    return { ids: [...p.ids], extra: [...p.extra.entries()].map(([k, v]) => [k, v.punktId ?? v.knochenId]) };
  });
  const erlaubt = new Set([...pool.ids, ...pool.extra.map(([, id]) => id)]);
  for (let i = 0; i < 10; i++) {
    const id = await frageId(seite);
    assert.ok(erlaubt.has(id), `${id} gehört nicht zum Femur-Pool`);
    assert.equal(await seite.evaluate(() => window.__atlas.quiz.fokusId()), "femur-r");
    await ueberspringe(seite);
  }
  // Ansicht: außerhalb des Pools nichts sichtbar (Isolieren)
  const sichtbar = await seite.evaluate(() => window.__atlas.isoliert());
  assert.equal(sichtbar, null); // die Fokus-Ansicht läuft am Viewer, nicht über die Isolier-Leiste
  const ausserhalb = await seite.evaluate((ids) => [...window.__atlas.viewer.objekte].filter(([id, netz]) => netz.visible && !ids.includes(id)).map(([id]) => id), [...pool.ids, ...(await seite.evaluate(() => window.__atlas.quiz.fokusDaten.pool("femur-r").sichtbar))]);
  assert.deepEqual(ausserhalb, []);

  // Beenden räumt auf
  await seite.locator("#quiz-ende").click();
  await seite.locator("#quiz-start").waitFor({ state: "visible" });
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.fokusId()), null);
  assert.equal(await seite.locator("#quiz-ende").isHidden(), true);
  assert.equal(await seite.locator("#quiz-fokus").isVisible(), true);
  assert.match(await stand(seite), /^Tippe eine Struktur an\. · \d+ von \d+ geschafft$/);
  const alleSichtbar = await seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([id, netz]) => !netz.visible && !window.__atlas.viewer.istHuelle(id)).length); // Kapseln und Sehnenscheiden sind beim Start aus
  assert.equal(alleSichtbar, 0);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), { knochen: true, baender: false, nerven: false, muskeln: false, organe: false });
  sauber(geoeffnet);
});

test("Fokus wählen: Suche, Gelenk-Fokus, Stand je Fokus und Fokus-Fragen", { timeout: 120_000 }, async (t) => {
  const geoeffnet = await oeffne(t);
  const { seite } = geoeffnet;
  await seite.locator("#quiz-an").check();
  await seite.locator("#quiz-fokus").click();
  await seite.locator("#fokus-dialog").waitFor({ state: "visible" });
  await seite.locator("#fokus-suche").fill("knie");
  const eintraege = seite.locator("#fokus-liste .fokus-eintrag");
  await eintraege.first().waitFor();
  assert.equal(await eintraege.first().getAttribute("data-id"), "kniegelenk");
  assert.match(await eintraege.first().locator(".stand").innerText(), /^0 von \d+$/);
  assert.deepEqual(await seite.locator("#fokus-liste .fokus-eintrag").evaluateAll((l) => [...new Set(l.map((e) => e.dataset.art))]).then((a) => a.sort()), ["gelenk", "knochen"]);
  await eintraege.first().click();
  await seite.locator("#quiz-ende").waitFor({ state: "visible" });
  assert.match(await stand(seite), /^Fokus: Art\. genus · Frage 1 von 10 · 0 von \d+ geschafft$/);
  const pool = await seite.evaluate(() => {
    const p = window.__atlas.quiz.fokusDaten.pool("kniegelenk");
    return { ids: [...p.ids], extra: [...p.extra.entries()].map(([k, v]) => [k, v.punktId ?? v.knochenId]) };
  });
  const erlaubt = new Set([...pool.ids, ...pool.extra.map(([, id]) => id)]);
  for (let i = 0; i < 3; i++) {
    assert.ok(erlaubt.has(await frageId(seite)));
    await ueberspringe(seite);
  }
  await seite.locator("#quiz-ende").click();
  await seite.locator("#quiz-fokus").waitFor({ state: "visible" });
  sauber(geoeffnet);
});

test("Fokus-Fragen: „Welcher Muskel entspringt an …?“ und „Mit welchen Knochen …?“ werden gewertet", { timeout: 120_000 }, async (t) => {
  // Alles außer den beiden Fokus-Fragen gilt als geschafft: der erste Stapel enthält genau diese zwei.
  const pool = erstelleFokus(daten).pool("femur-r");
  const ziele = ["fokus:gelenk:knochen:Femur", [...pool.extra.keys()].find((k) => k.startsWith("fokus:U:"))];
  const start = pool.schluessel.filter((k) => !ziele.includes(k));
  const geoeffnet = await oeffneApp(browser, server.url, {
    kontext: { reducedMotion: "reduce" },
    vorher: (seite) =>
      seite.addInitScript((start) => {
        let dokument = { version: 1, geschafft: start };
        const db = { doc: () => ({ get: async () => ({ exists: true, data: () => dokument }), set: async (obj) => (dokument = structuredClone(obj)) }) };
        window.claude = { use: async (name) => (name === "db" ? db : name === "user" ? { id: async () => "u1" } : null) };
      }, start),
  });
  t.after(() => geoeffnet.kontext.close());
  const { seite } = geoeffnet;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await seite.locator("#quiz-an").check();
  await seite.evaluate(() => window.__atlas.starteFokus("femur-r"));
  assert.match(await stand(seite), /Frage 1 von 2 · 66 von 68 geschafft/);
  const gesehen = [];
  for (let i = 0; i < 2; i++) {
    await seite.locator("#karte .quiz-frage").waitFor();
    const titel = await seite.locator("#karte h2").innerText();
    gesehen.push(titel);
    if (titel === "Mit welchen Knochen bildet Femur ein Gelenk?") {
      await seite.locator("#quiz-feld-K").fill("Os coxae, Tibia, Patella");
      await seite.locator("#karte .quiz-frage button", { hasText: "Auflösen" }).click();
      assert.equal(await seite.locator('#karte .quiz-ergebnis[data-feld="K"]').getAttribute("data-richtig"), "ja");
    } else {
      assert.match(titel, /^Welcher Muskel entspringt an .+\?$/);
      const loesung = pool.extra.get(ziele[1]);
      const muskeln = loesung.erwartet.map((k) => k.replace(/^muskel:/, "")).join(", ");
      await seite.locator("#quiz-feld-M").fill(muskeln);
      await seite.locator("#karte .quiz-frage button", { hasText: "Auflösen" }).click();
      assert.equal(await seite.locator('#karte .quiz-ergebnis[data-feld="M"]').getAttribute("data-richtig"), "ja");
    }
    await seite.locator("#karte button", { hasText: "Weiter" }).click();
  }
  assert.equal(gesehen.length, 2);
  assert.notEqual(gesehen[0], gesehen[1]);
  await seite.locator("#karte h2", { hasText: "Stapel geschafft" }).waitFor();
  assert.match(await seite.locator("#karte .quiz-stand-gesamt").innerText(), /^Femur: 68 von 68 geschafft$/);
  await seite.locator("#karte button", { hasText: "Fokus beenden" }).click();
  await seite.locator("#quiz-start").waitFor({ state: "visible" });
  assert.equal(await seite.evaluate(() => window.__atlas.quiz.fokusId()), null);
  sauber(geoeffnet);
});

for (const [name, breite, hoehe] of [["iPhone SE 1", 320, 568], ["iPhone SE", 375, 667], ["iPhone 15", 393, 852], ["iPhone 15 quer", 852, 393], ["iPad hoch", 820, 1180], ["iPad quer", 1180, 820]]) {
  test(`${name}: Kartenknöpfe stehen in einer Reihe (schmal und quer: fünf Knöpfe in zwei flachen Reihen), nichts läuft über, die Auswahl passt in die Karte`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
    await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
    await seite.locator("#karte .fokus-knopf.art-abfragen").tap();
    const lage = await seite.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const karte = r(document.getElementById("karte"));
      const knoepfe = [...document.querySelectorAll("#karte .karte-aktionen button")];
      return {
        zeilen: new Set(knoepfe.map((k) => k.offsetTop)).size,
        ueberlauf: knoepfe.filter((k) => k.querySelector(".knopf-text").scrollWidth > k.clientWidth || k.scrollHeight > k.clientHeight + 1).map((k) => k.innerText),
        hoehe: Math.min(...knoepfe.map((k) => r(k).height)),
        auswahl: [...document.querySelectorAll("#karte .karte-auswahl button")].map((k) => r(k)).every((k) => k.height >= 44 && k.left >= karte.left && k.right <= karte.right),
      };
    });
    assert.deepEqual({ ...lage, hoehe: lage.hoehe >= 44 }, { zeilen: breite < 390 || hoehe <= 500 ? 2 : 1, ueberlauf: [], hoehe: true, auswahl: true });
    assert.deepEqual(konsolenfehler, []);
  });
}
