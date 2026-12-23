// Karte: Lautsprecher am lateinischen Namen (Sprachausgabe des Browsers) und Direktlinks …/#s=<id>.
// Der Test-Browser hat keine Stimmen; `mitStimme` baut eine deutsche nach und merkt sich, was gesprochen würde.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

const IPHONE_SE = { breite: 375, hoehe: 667, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server;
let browser;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

const mitStimme = (seite) =>
  seite.addInitScript(() => {
    window.__gesprochen = [];
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
    const synthese = new EventTarget();
    Object.assign(synthese, {
      stimmen: [{ lang: "de-DE", name: "Anna", localService: true }],
      getVoices: () => synthese.stimmen,
      speak: (u) => window.__gesprochen.push((window.__ansage = u).text),
      cancel: () => window.__gesprochen.push("STOPP"),
    });
    Object.defineProperty(window, "speechSynthesis", { value: synthese, configurable: true });
  });
/** `hash`: Adresse mit Direktlink; `optionen.vorher` läuft zusätzlich vor dem Laden. */
async function oeffne(t, hash = "", optionen = {}) {
  const g = await oeffneApp(browser, server.url, { ...IPHONE_SE, ...optionen, vorher: (s) => optionen.vorher?.(s) });
  t.after(() => g.kontext.close());
  if (hash) {
    await g.seite.goto("about:blank");
    await g.seite.goto(server.url + hash);
  }
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const titel = (seite) => seite.locator("#karte h2").textContent();
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());
const waehle = (seite, id) => seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: false }), id);
const ruhig = (seite) => seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());

test("Aussprache: spricht ausgeschrieben, zweites Tippen stoppt, Kartenwechsel und Schließen stoppen", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, "", { vorher: mitStimme });
  await waehle(seite, "psoas-major-r");
  const knopf = seite.locator("#karte .aussprache-knopf");
  await knopf.waitFor({ state: "visible" });
  assert.equal(await titel(seite), "M. psoas major");
  const flaeche = await knopf.boundingBox();
  assert.ok(flaeche.width >= 44 && flaeche.height >= 44, `Tippfläche ${flaeche.width}×${flaeche.height}`);
  assert.equal(await knopf.getAttribute("aria-label"), "Aussprache anhören");
  const gesprochen = () => seite.evaluate(() => window.__gesprochen);
  await knopf.tap();
  assert.deepEqual(await gesprochen(), ["Musculus psoas major"]);
  assert.equal(await knopf.getAttribute("aria-label"), "Aussprache stoppen");
  await knopf.tap();
  assert.deepEqual(await gesprochen(), ["Musculus psoas major", "STOPP"]);
  await knopf.tap();
  await seite.evaluate(() => window.__ansage.onend());
  assert.equal(await knopf.getAttribute("aria-label"), "Aussprache anhören", "nach dem Ende wieder bereit");
  await knopf.tap();
  await waehle(seite, "femur-r");
  assert.equal((await gesprochen()).at(-1), "STOPP");
  await knopf.tap();
  assert.equal((await gesprochen()).at(-1), "Femur");
  await waehle(seite, null);
  assert.equal((await gesprochen()).at(-1), "STOPP");
  // Im Quiz: kein Lautsprecher und kein Link, auch nicht in einer Karte des Quiz.
  await seite.waitForFunction(() => !document.getElementById("quiz-an").disabled);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.evaluate(() => window.__atlas.quiz.starteRunde());
  await seite.locator('#karte[data-quiz="frage"]').waitFor({ state: "visible" });
  assert.equal(await seite.locator(".aussprache-knopf, .karte-link").count(), 0);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { quiz: true }));
  assert.equal(await seite.locator(".aussprache-knopf, .karte-link").count(), 0);
  assert.deepEqual(konsolenfehler, []);
});

test("Aussprache: ohne Stimme kein Knopf; kommt die Stimme später, erscheint er in der offenen Karte", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, "", {
    vorher: async (s) => {
      await mitStimme(s);
      await s.addInitScript(() => (window.speechSynthesis.stimmen = [{ lang: "en-US", localService: true }]));
    },
  });
  await waehle(seite, "femur-r");
  const knopf = seite.locator("#karte .aussprache-knopf");
  assert.equal(await knopf.isVisible(), false);
  await seite.evaluate(() => {
    window.speechSynthesis.stimmen = [{ lang: "de-DE", localService: true }];
    window.speechSynthesis.dispatchEvent(new Event("voiceschanged"));
  });
  await knopf.waitFor({ state: "visible" });
});

test("Direktlink: öffnet Struktur und Ebene, räumt die Adresse auf; Zurück schließt die Karte, die App bleibt", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, "#s=psoas-major-r");
  await seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await titel(seite), "M. psoas major");
  await seite.waitForFunction(() => window.__atlas.ebenenAn().muskeln && window.__atlas.viewer.objekte.has("psoas-major-r"));
  assert.equal(seite.url(), server.url);
  await ruhig(seite);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), ["karte"]);
  await seite.goBack();
  await seite.locator("#karte").waitFor({ state: "hidden" });
  await ruhig(seite);
  assert.equal(seite.url(), server.url, "noch in der App");
  assert.equal(await auswahl(seite), null);
  // Neuer Link im offenen Fenster, während eine andere Karte offen ist
  await waehle(seite, "femur-r");
  await ruhig(seite);
  await seite.evaluate(() => (location.hash = "#s=tibia-r"));
  await seite.waitForFunction(() => window.__atlas.auswahl() === "tibia-r");
  await ruhig(seite);
  assert.equal(await titel(seite), "Tibia");
  await seite.goBack();
  await seite.waitForFunction(() => window.__atlas.auswahl() === null);
  await ruhig(seite);
  assert.deepEqual(await seite.evaluate(() => window.__atlas.rueckweg.offene()), []);
  // Neuladen holt die verlassene Struktur nicht zurück.
  await seite.reload();
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal(await auswahl(seite), null);
  // Im Quiz öffnet ein Link nichts.
  await seite.waitForFunction(() => !document.getElementById("quiz-an").disabled);
  await seite.evaluate(() => document.getElementById("quiz-an").click());
  await seite.evaluate(() => (location.hash = "#s=femur-r"));
  await seite.waitForTimeout(300);
  assert.equal(await auswahl(seite), null);
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink: Unbekanntes und Fehlerhaftes wird still übergangen, nichts davon steht in der Seite", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, "#s=gibt-es-nicht");
  assert.equal(await auswahl(seite), null);
  assert.equal(await seite.locator("#hinweis").isVisible(), false);
  for (const hash of ["#s=<img src=x onerror=window.__boese=1>", "#s=%3Cscript%3E", "#s=%", "#s=__proto__", "#tour-knie"]) {
    await seite.evaluate((h) => (location.hash = h), hash);
    await seite.waitForTimeout(50);
    assert.equal(await auswahl(seite), null, hash);
  }
  assert.equal(await seite.evaluate(() => window.__boese), undefined);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink: beim ersten Besuch schiebt sich kein Willkommen vor die Karte", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, "#s=femur-r", { willkommen: { willkommenNach: 50 }, vorher: (s) => s.addInitScript(() => localStorage.clear()) });
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(400);
  assert.equal(await seite.evaluate(() => document.getElementById("willkommen").open), false);
  // Gegenprobe: ohne Link kommt es.
  await seite.goto("about:blank");
  await seite.goto(server.url);
  await seite.locator("#willkommen[open]").waitFor({ state: "visible" });
});

test("Direktlink ins Leere: beim ersten Besuch kommt das Willkommen trotzdem", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, "#s=gibtsnicht", { willkommen: { willkommenNach: 50 }, vorher: (s) => s.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem("atlas.gesten.gesehen", "1");
  }) });
  await seite.locator("#willkommen[open]").waitFor({ state: "visible", timeout: 5000 });
});

test("Direktlink mitten in der mündlichen Prüfung: die Frage bleibt frei; in der Übersicht danach öffnet er", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const link = (id) => seite.evaluate((id) => void (location.hash = `#s=${id}`), id);
  await seite.evaluate(() => window.__atlas.pruefung.oeffne({ fokus: "femur-r" }));
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
  const gefragt = await auswahl(seite); // je nach Frage zeigt die Prüfung selbst etwas
  await link("tibia-r");
  await seite.waitForTimeout(300);
  assert.equal(await auswahl(seite), gefragt);
  assert.equal(await seite.locator("#karte").isVisible(), false);
  assert.ok(await seite.locator("#pruefung-frage").isVisible());
  await seite.locator("#pruefung-beenden").click();
  await link("patella-r");
  await seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await titel(seite), "Patella");
  assert.equal(await seite.locator("#pruefung").isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Link kopieren, Teilen über das System und Ausweichen, wenn beides gesperrt ist", { timeout: 120_000 }, async (t) => {
  const kopierer = (s) =>
    s.addInitScript(() => {
      window.__kopiert = [];
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (x) => void window.__kopiert.push(x) }, configurable: true });
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true, writable: true });
    });
  const { seite } = await oeffne(t, "", { vorher: kopierer });
  const link = seite.locator("#karte .karte-link");
  await waehle(seite, "femur-r");
  assert.equal(await link.textContent(), "Link kopieren");
  const flaeche = await link.boundingBox();
  assert.ok(flaeche.height >= 44, `Tippfläche ${flaeche.height}`);
  await link.tap();
  await seite.getByText("Link kopiert.").waitFor({ state: "visible" });
  assert.deepEqual(await seite.evaluate(() => window.__kopiert), [`${server.url}#s=femur-r`]);
  // System-Teilen (Handy)
  await seite.evaluate(() => (navigator.share = async (d) => void (window.__geteilt = d)));
  await waehle(seite, "psoas-major-r");
  assert.equal(await link.textContent(), "Teilen");
  await link.tap();
  assert.deepEqual(await seite.evaluate(() => window.__geteilt), { title: "M. psoas major", url: `${server.url}#s=psoas-major-r` });
  // Beides gesperrt: der Link steht markiert zum Kopieren da
  await seite.evaluate(() => {
    navigator.share = () => Promise.reject(new DOMException("gesperrt", "NotAllowedError"));
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("gesperrt", "NotAllowedError"));
  });
  await link.tap();
  await seite.locator("#fehlerzeile").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#fehlerzeile").inputValue(), `${server.url}#s=psoas-major-r`);
});

test("Eingebettet (wie im Claude-Artifact) zeigt der Link auf die Webseite", { timeout: 120_000 }, async (t) => {
  // Selbe Umleitung für three.js wie sonst: Seite über oeffneApp, dann die App in einem Rahmen derselben Seite öffnen.
  const { seite } = await oeffne(t, "", { breite: 1180, hoehe: 820 });
  await seite.evaluate((adresse) => {
    const rahmen = document.createElement("iframe");
    rahmen.id = "rahmen";
    rahmen.src = adresse + "?rahmen";
    rahmen.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999";
    document.body.append(rahmen);
  }, server.url);
  const innen = await (await seite.waitForSelector("#rahmen")).contentFrame();
  await innen.waitForFunction(() => window.__atlas?.bereit);
  await innen.evaluate(() => window.__atlas.bereit.then(() => true));
  await innen.evaluate(() => {
    window.__kopiert = [];
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (x) => void window.__kopiert.push(x) }, configurable: true });
    window.__atlas.waehle("femur-r", { fliegen: false });
    document.querySelector("#karte .karte-link").click();
  });
  await innen.waitForFunction(() => window.__kopiert.length === 1);
  assert.deepEqual(await innen.evaluate(() => window.__kopiert), ["https://pauliroeder-arch.github.io/lernatlas/#s=femur-r"]);
});
