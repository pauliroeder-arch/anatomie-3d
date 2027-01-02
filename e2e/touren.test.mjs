// Touren: Start aus der leeren Suche, Weiter/Zurück, Ebenen, Pfeiltasten, Fertig, Beenden, Quiz beendet die Tour.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, raten } from "./hilfen.mjs";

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

const TOUREN = JSON.parse(await readFile(new URL("../app/data/touren.json", import.meta.url), "utf8")).touren;
const STRUKTUREN = new Map(JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen.map((s) => [s.id, s]));

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, { kontext: { reducedMotion: "reduce" }, ...optionen });
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}
const leiste = (seite) => seite.locator("#tour");
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());
const ebenen = (seite) => seite.evaluate(() => window.__atlas.ebenenAn());
const stand = (seite) => seite.evaluate(() => window.__atlas.touren.stand());
const sichtbar = (loc) => loc.waitFor({ state: "visible", timeout: 6000 });
const weg = (loc) => loc.waitFor({ state: "hidden", timeout: 4000 });
/** Wartet, bis der Schritt `i` fertig ist: Struktur gewählt und die Ebenen des Schritts stehen. */
async function schrittFertig(seite, tour, i) {
  const schritt = tour.schritte[i];
  await seite.waitForFunction(
    ({ id, ebenenSoll }) => {
      const an = window.__atlas.ebenenAn();
      return window.__atlas.auswahl() === id && ["knochen", "baender", "nerven", "muskeln", "organe"].every((e) => an[e] === ebenenSoll.includes(e));
    },
    { id: schritt.id, ebenenSoll: schritt.ebenen },
    { timeout: 30_000 },
  );
}
const tour = (id) => TOUREN.find((t) => t.id === id);
async function startePerSuche(seite, id) {
  await seite.locator("#suche").focus();
  const zeile = seite.locator("#vorschlaege li.gruppe", { hasText: /touren/i });
  await sichtbar(zeile);
  await seite.locator("#vorschlaege [role=option]", { hasText: tour(id).titel }).click();
}

test("Touren: alle IDs der Touren gibt es auch im geladenen Atlas", async (t) => {
  const { seite } = await oeffne(t);
  const fehlend = await seite.evaluate((ids) => ids.filter((id) => !window.__atlas.struktur(id)), TOUREN.flatMap((x) => x.schritte.map((s) => s.id)));
  assert.deepEqual(fehlend, []);
  assert.ok(TOUREN.every((x) => x.schritte.every((s) => STRUKTUREN.has(s.id))));
});

test("Touren: leere Suche zeigt die Gruppe „Touren“ mit Zeichnung und Kurzsatz, unter „Gemerkt“", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  await seite.locator("#karte .merken-knopf").click(); // etwas merken
  await seite.locator("#suche").focus();
  // (Die Überschriften setzt das CSS in Großbuchstaben.)
  const gruppen = (await seite.locator("#vorschlaege li.gruppe").allInnerTexts()).map((text) => text.toLowerCase());
  assert.deepEqual(gruppen, ["gemerkt", "touren"]);
  const zeilen = seite.locator("#vorschlaege [role=option]");
  assert.equal(await zeilen.count(), 1 + TOUREN.length);
  const erste = seite.locator("#vorschlaege [role=option]", { hasText: TOUREN[0].titel });
  assert.match(await erste.innerText(), new RegExp(TOUREN[0].kurz.slice(0, 20)));
  assert.equal(await erste.locator("svg.ebene[data-ebene=tour]").count(), 1, "Wegpunkt-Symbol");
  assert.ok((await erste.boundingBox()).height >= 44);
  // Mit Text in der Suche gibt es keine Touren.
  await seite.locator("#suche").fill("femur");
  assert.equal(await seite.locator("#vorschlaege li.gruppe", { hasText: /touren/i }).count(), 0);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Touren: Start aus der Suche, Weiter und Zurück wählen die richtigen Strukturen, Ebenen werden geschaltet", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const x = tour("hueftgelenk");
  await startePerSuche(seite, "hueftgelenk");
  await sichtbar(leiste(seite));
  assert.equal(await seite.locator("#suche").inputValue(), "", "Suchfeld bleibt leer");
  assert.match(await leiste(seite).innerText(), new RegExp(`${x.titel}\\s*,?\\s*1 von ${x.schritte.length}`));
  await schrittFertig(seite, x, 0);
  assert.equal((await ebenen(seite)).baender, false);
  assert.equal(await seite.locator("#tour-zurueck").isDisabled(), true, "am Anfang kein Zurück");
  // bis zum ersten Schritt mit Bändern
  const iBand = x.schritte.findIndex((s) => s.ebenen.includes("baender"));
  for (let i = 1; i <= iBand; i += 1) {
    await seite.locator("#tour-weiter").click();
    await schrittFertig(seite, x, i);
  }
  assert.equal((await ebenen(seite)).baender, true);
  assert.deepEqual(await stand(seite), { id: "hueftgelenk", schritt: iBand, von: x.schritte.length });
  assert.match(await leiste(seite).innerText(), new RegExp(`${iBand + 1} von ${x.schritte.length}`));
  // Muskel-Schritt: Bänder gehen aus, Muskeln an
  const iMuskel = x.schritte.findIndex((s) => s.ebenen.includes("muskeln"));
  for (let i = iBand + 1; i <= iMuskel; i += 1) {
    await seite.locator("#tour-weiter").click();
    await schrittFertig(seite, x, i);
  }
  const jetzt = await ebenen(seite);
  assert.equal(jetzt.muskeln, true);
  assert.equal(jetzt.baender, false, "Bänder aus, wenn der Schritt sie nicht nennt");
  // Zurück zum Band-Schritt: Bänder wieder an
  await seite.locator("#tour-zurueck").click();
  await schrittFertig(seite, x, iMuskel - 1);
  // Karte zeigt die gewählte Struktur
  assert.match(await seite.locator("#karte").innerText(), new RegExp(STRUKTUREN.get(x.schritte[iMuskel - 1].id).latein.replace(".", "\\.")));
  const hoehe = (await seite.locator("#tour-weiter").boundingBox()).height;
  assert.ok(hoehe >= 44, `Weiter ${hoehe}`);
  assert.deepEqual(konsolenfehler, []);
});

test("Touren: Text des Schritts steht in der Karte; Pfeiltasten gehen vor und zurück; im Eingabefeld nicht", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const x = tour("pes-anserinus");
  await seite.evaluate(() => window.__atlas.touren.starte("pes-anserinus"));
  await schrittFertig(seite, x, 0);
  await seite.keyboard.press("ArrowRight");
  await schrittFertig(seite, x, 1);
  assert.equal((await stand(seite)).schritt, 1);
  assert.ok((await seite.locator("#karte").innerText()).includes(x.schritte[1].text), "Text aus der Tour in der Karte");
  await seite.keyboard.press("ArrowRight");
  await schrittFertig(seite, x, 2);
  await seite.keyboard.press("ArrowLeft");
  await schrittFertig(seite, x, 1);
  // Im Suchfeld gehören die Pfeiltasten dem Feld.
  await seite.locator("#suche").focus();
  await seite.keyboard.press("ArrowRight");
  assert.equal((await stand(seite)).schritt, 1);
});

test("Touren: letzter Schritt heißt „Fertig“, glimmt kurz, dann ist die Leiste weg", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const x = tour("organe-oberbauch");
  await seite.evaluate(() => window.__atlas.touren.starte("organe-oberbauch"));
  for (let i = 0; i < x.schritte.length - 1; i += 1) {
    await schrittFertig(seite, x, i);
    assert.match(await seite.locator("#tour-weiter").innerText(), /Weiter/);
    await seite.locator("#tour-weiter").click();
  }
  await schrittFertig(seite, x, x.schritte.length - 1);
  assert.equal((await seite.locator("#tour-weiter").innerText()).trim(), "Fertig");
  assert.equal((await ebenen(seite)).organe, true);
  await seite.locator("#tour-weiter").click();
  await weg(leiste(seite));
  assert.equal(await stand(seite), null);
});

test("Touren: Beenden räumt auf (Leiste weg, Pfeiltasten tot), die Ansicht bleibt wie sie ist", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const x = tour("rotatorenmanschette");
  await seite.evaluate(() => window.__atlas.touren.starte("rotatorenmanschette"));
  await schrittFertig(seite, x, 0);
  await seite.locator("#tour-weiter").click();
  await schrittFertig(seite, x, 1);
  const vorher = await auswahl(seite);
  await seite.locator("#tour-ende").click();
  await weg(leiste(seite));
  assert.equal(await stand(seite), null);
  await seite.keyboard.press("ArrowRight");
  assert.equal(await auswahl(seite), vorher, "nach dem Ende wählen die Pfeiltasten nichts mehr");
  assert.deepEqual(konsolenfehler, []);
});

test("Touren: ein Wechsel der Tour mitten drin beginnt von vorn; schnelles Weiter lässt keinen Schritt hängen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const a = tour("hueftgelenk");
  const b = tour("plexus-brachialis");
  await seite.evaluate(() => window.__atlas.touren.starte("hueftgelenk"));
  await seite.evaluate(() => window.__atlas.touren.weiter());
  await seite.evaluate(() => window.__atlas.touren.weiter());
  await seite.evaluate(() => window.__atlas.touren.starte("plexus-brachialis"));
  await schrittFertig(seite, b, 0);
  assert.deepEqual(await stand(seite), { id: "plexus-brachialis", schritt: 0, von: b.schritte.length });
  assert.ok(a.schritte.length > 2);
});

test("Touren: mit dem Quiz endet die Tour, und im Quiz gibt es keine Touren in der Suche", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const x = tour("pes-anserinus");
  await seite.evaluate(() => window.__atlas.touren.starte("pes-anserinus"));
  await sichtbar(leiste(seite));
  await schrittFertig(seite, x, 0);
  await raten(seite);
  await weg(leiste(seite));
  assert.equal(await stand(seite), null);
  assert.equal(await seite.evaluate(() => window.__atlas.touren.starte("pes-anserinus")), false, "im Quiz startet keine Tour");
  await raten(seite, false);
  await seite.locator("#suche").focus();
  await sichtbar(seite.locator("#vorschlaege li.gruppe", { hasText: /touren/i }));
});

test("Touren stehen auch bei den „Erklärungen“: starten, beenden oder „Fertig“ führt in die Liste zurück, die Ebenen stehen wie vorher", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(async () => {
    await window.__atlas.filme;
    window.__atlas.physiologie.oeffneListe();
  });
  const liste = seite.locator("#physiologie .physio-liste button");
  assert.equal(await seite.locator('[data-reiter="filme"]').getAttribute("aria-pressed"), "true", "zuerst die Filme");
  await seite.locator('[data-reiter="touren"]').click();
  assert.deepEqual(await liste.allInnerTexts(), TOUREN.map((x) => x.titel));
  const vorher = await ebenen(seite);
  const zns = tour("zns");
  const zurueck = async (wie) => {
    await wie();
    await sichtbar(seite.locator("#physiologie"));
    assert.deepEqual(await ebenen(seite), vorher);
    assert.equal(await auswahl(seite), null);
    assert.equal(await seite.evaluate(() => document.activeElement.dataset.film), "zns", "der Fokus steht auf ihrer Zeile");
  };
  await seite.locator('[data-film="zns"]').click();
  await schrittFertig(seite, zns, 0);
  assert.equal(await seite.locator("#physiologie").isVisible(), false);
  await zurueck(() => seite.locator("#tour-ende").click());
  await seite.locator('[data-film="zns"]').click();
  for (let i = 0; i < zns.schritte.length; i += 1) {
    await schrittFertig(seite, zns, i);
    if (i < zns.schritte.length - 1) await seite.locator("#tour-weiter").click();
  }
  await zurueck(() => seite.locator("#tour-weiter").click());
  // Löst etwas anderes die Tour ab, kommt die Liste nicht dazwischen
  await seite.locator('[data-film="zns"]').click();
  await schrittFertig(seite, zns, 0);
  await seite.evaluate(() => window.__atlas.heute.uebe("seiten"));
  await seite.waitForFunction(() => window.__atlas.touren.stand() === null);
  await seite.waitForTimeout(300);
  assert.equal(await seite.locator("#physiologie").isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});
