// Zurück-Geste (iOS-Wischen, Android-Taste, Browser-Zurück): sie schließt zuerst die oberste offene Ebene und verlässt die
// App erst, wenn keine Ebene mehr offen ist. Geprüft auf dem iPhone 15 (Entwicklungsfassung), in der Web-Ausgabe unter
// /lernatlas/ und in der Einzeldatei im eingebetteten Fenster (Claude-Artifact).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";
import { baueWeb } from "../scripts/web.mjs";
import { baueEinzeldatei } from "../scripts/einzeldatei.mjs";
import { MODELLE } from "../app/js/modell.js";

const IPHONE_15 = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let ordner;
let dev;
let web;
let artifact;
let browser;
before(async () => {
  ordner = await mkdtemp(join(tmpdir(), "zurueck-geste-"));
  dev = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  await baueWeb(pathToFileURL(join(ordner, "dist-web") + "/"));
  web = await starteServer(join(ordner, "dist-web"), { praefix: "/lernatlas/" });
  await writeFile(join(ordner, "index.html"), await baueEinzeldatei());
  const assets = JSON.parse(await readFile(new URL("../scripts/modell-assets.json", import.meta.url), "utf8"));
  const blobs = Object.fromEntries(
    Object.entries(MODELLE).map(([name, pfad]) => [assets[name].url, fileURLToPath(new URL(`../app/${pfad}`, import.meta.url))]),
  );
  artifact = await starteServer(ordner, { nurSeite: true, blobs });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await dev?.stop();
  await web?.stop();
  await artifact?.stop();
  await rm(ordner, { recursive: true, force: true });
});

async function oeffne(t, adresse, optionen = IPHONE_15) {
  const g = await oeffneApp(browser, adresse, optionen);
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const offene = (seite) => seite.evaluate(() => window.__atlas.rueckweg.offene());
const sichtbar = (loc) => loc.waitFor({ state: "visible", timeout: 8000 });
const weg = (loc) => loc.waitFor({ state: "hidden", timeout: 8000 });
/** Zurück-Geste; wartet, bis der Stapel zur Ruhe kommt (ein eigenes `go` ist durch). */
async function zurueck(seite) {
  await seite.goBack();
  await seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());
  await seite.waitForTimeout(60);
}
const imApp = (seite, adresse) => seite.url().startsWith(adresse) && seite.evaluate(() => Boolean(window.__atlas));

/** Je Ebene: öffnen (mit echtem Tipp), Zurück schließt genau sie, die App bleibt. */
async function pruefeEbenen(t, adresse) {
  const { seite, konsolenfehler } = await oeffne(t, adresse);
  const tippe = (sel) => seite.locator(sel).tap({ timeout: 8000 });

  // Karte: Suche → Karte; Zurück schließt die Karte
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  await sichtbar(seite.locator("#karte"));
  assert.deepEqual(await offene(seite), ["karte"]);
  await zurueck(seite);
  await weg(seite.locator("#karte"));
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "Auswahl aufgehoben");
  assert.equal(await imApp(seite, adresse), true, "nach der Karte noch in der App");

  // Ebenen-Blatt (Durchsicht)
  await tippe("#ebenen-knopf");
  await sichtbar(seite.locator("#ebenen-blatt"));
  assert.deepEqual(await offene(seite), ["ebenenblatt"]);
  await zurueck(seite);
  await weg(seite.locator("#ebenen-blatt"));
  assert.equal(await imApp(seite, adresse), true);

  // Heute-Blatt
  await tippe("#heute-chip");
  await sichtbar(seite.locator("#heute"));
  assert.deepEqual(await offene(seite), ["heute"]);
  await zurueck(seite);
  await weg(seite.locator("#heute"));
  assert.equal(await imApp(seite, adresse), true);

  // Info-Dialog, darin Willkommen: zwei Ebenen, zwei Zurück
  await tippe("#quellen-knopf");
  await sichtbar(seite.locator("#quellen"));
  assert.deepEqual(await offene(seite), ["quellen"]);
  await zurueck(seite);
  await weg(seite.locator("#quellen"));
  await tippe("#quellen-knopf");
  await tippe("#willkommen-nochmal");
  await sichtbar(seite.locator("#willkommen"));
  assert.deepEqual(await offene(seite), ["willkommen"], "Willkommen löst den Info-Dialog ab");
  await zurueck(seite);
  await weg(seite.locator("#willkommen"));
  assert.equal(await imApp(seite, adresse), true);

  // Fokus-Dialog (Quiz-Leiste)
  await tippe(".quiz-schalter");
  await sichtbar(seite.locator("#quiz-fokus"));
  await tippe("#quiz-fokus");
  await sichtbar(seite.locator("#fokus-dialog"));
  assert.deepEqual(await offene(seite), ["fokus-dialog"]);
  await zurueck(seite);
  await weg(seite.locator("#fokus-dialog"));
  assert.equal(await seite.locator("#quizleiste").isVisible(), true, "das Quiz bleibt, nur der Dialog ging zu");
  await tippe(".quiz-schalter"); // Quiz wieder aus
  await weg(seite.locator("#quizleiste"));

  // Lähmungsbild (Nerv mit Engstelle): Lähmungsbild-Leiste ist eine Ebene, Zurück beendet sie und zeigt die Karte wieder
  await seite.evaluate(() => window.__atlas.waehle("n-radialis-r", { fliegen: false }));
  await sichtbar(seite.locator("#karte .engstellen-liste"));
  await seite.locator("#karte .engstellen-liste li", { hasText: "Sulcus nervi radialis" }).locator("text=Lähmungsbild zeigen").tap();
  await sichtbar(seite.locator(".laehmung-leiste"));
  assert.deepEqual(await offene(seite), ["laehmung"]);
  await zurueck(seite);
  await weg(seite.locator(".laehmung-leiste"));
  await sichtbar(seite.locator("#karte"));
  assert.deepEqual(await offene(seite), ["karte"], "die Karte ist wieder da");
  assert.equal(await imApp(seite, adresse), true);

  // Stapel: Karte, darüber der Info-Dialog: Zurück schließt erst den Dialog, dann die Karte
  await tippe("#quellen-knopf");
  await sichtbar(seite.locator("#quellen"));
  assert.deepEqual(await offene(seite), ["karte", "quellen"]);
  await zurueck(seite);
  await weg(seite.locator("#quellen"));
  assert.deepEqual(await offene(seite), ["karte"]);
  await zurueck(seite);
  await weg(seite.locator("#karte"));
  assert.deepEqual(await offene(seite), []);

  // Escape wirkt wie Zurück: oberste Ebene zuerst, und der Verlauf bleibt stimmig (kein hängender Eintrag)
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  await sichtbar(seite.locator("#karte"));
  await seite.keyboard.press("Escape");
  await weg(seite.locator("#karte"));
  await seite.waitForFunction(() => window.__atlas.rueckweg.offene().length === 0);
  const tiefe = await seite.evaluate(() => history.state?.lernatlasTiefe ?? 0);
  await seite.waitForFunction(() => (history.state?.lernatlasTiefe ?? 0) === 0);
  assert.equal(await seite.evaluate(() => history.state?.lernatlasTiefe ?? 0), 0, `Tiefe nach Escape: ${tiefe}`);

  // Ganz unten verlässt die Zurück-Geste die App (zurück zur Seite davor)
  await seite.goBack();
  assert.equal(await seite.url(), "about:blank", "ohne offene Ebene verlässt die Zurück-Geste die App");
  assert.deepEqual(konsolenfehler, []);
}

test("Zurück-Geste auf dem iPhone 15: je Ebene schließt sie genau die oberste, erst ganz unten geht es aus der App", { timeout: 240_000 }, async (t) => {
  await pruefeEbenen(t, dev.url);
});

test("Zurück-Geste in der Web-Ausgabe unter /lernatlas/", { timeout: 240_000 }, async (t) => {
  await pruefeEbenen(t, web.url);
});

test("Zurück-Geste: Neuöffnen im selben Augenblick (Karte weicht Blatt) lässt keinen Verlaufseintrag hängen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, dev.url);
  const laenge0 = await seite.evaluate(() => history.length);
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  await sichtbar(seite.locator("#karte"));
  await seite.locator("#ebenen-knopf").tap(); // das Blatt löst die Karte ab
  await sichtbar(seite.locator("#ebenen-blatt"));
  await seite.waitForTimeout(150);
  assert.deepEqual(await offene(seite), ["ebenenblatt"]);
  assert.equal(await seite.evaluate(() => history.length), laenge0 + 1, "genau ein Eintrag für die offene Ebene");
  await zurueck(seite);
  await weg(seite.locator("#ebenen-blatt"));
  assert.equal(await seite.evaluate(() => history.state?.lernatlasTiefe ?? 0), 0);
});

test("Zurück-Geste im Claude-Artifact (Einzeldatei im sandboxed iframe ohne eigene Herkunft): kein Fehler, Ebenen gehen weiter zu", { timeout: 180_000 }, async (t) => {
  const g = await oeffneApp(browser, "about:blank#", { ...IPHONE_15 });
  t.after(() => g.kontext.close());
  const fehler = [];
  g.seite.on("pageerror", (f) => fehler.push(String(f)));
  g.seite.on("console", (m) => m.type() === "error" && fehler.push(m.text()));
  await g.kontext.route(`${artifact.url}**`, (route) => route.continue());
  await g.seite.setContent(`<iframe id="a" src="${artifact.url}" sandbox="allow-scripts allow-modals" style="width:393px;height:852px;border:0"></iframe>`);
  const rahmen = await (async () => {
    for (let i = 0; i < 100; i++) {
      const f = g.seite.frames().find((x) => x.url().startsWith(artifact.url));
      if (f) return f;
      await g.seite.waitForTimeout(100);
    }
    throw new Error("Rahmen fehlt");
  })();
  await rahmen.evaluate(() => window.__atlas.bereit.then(() => true));
  await oeffneSuche(rahmen);
  await rahmen.locator("#suche").fill("Femur");
  await rahmen.locator("#suche").press("Enter");
  await rahmen.locator("#karte").waitFor({ state: "visible" });
  assert.deepEqual(await rahmen.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"]);
  await g.seite.keyboard.press("Escape");
  await rahmen.locator("#karte").waitFor({ state: "hidden" });
  assert.deepEqual(fehler.filter((f) => /history|SecurityError|pushState|Verlauf/i.test(f)), [], "kein Verlaufsfehler im eingebetteten Fenster");
});
