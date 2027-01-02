// „Hör-Runde“: Ablauf von selbst, Knöpfe, Pause, gesperrte Stimme, Lernauswahl, Aufräumen, Maße. Die Stimme des Geräts ist nachgebaut:
// `ende()` beendet den Satz. Die Aufnahmen (stimme.js) spielt der Browser echt ab, mit einem kurzen Ton statt der Sätze.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, entsperrt } from "./hilfen.mjs";
import { kennung } from "../app/js/stimme.js";
import { alleTexte } from "../scripts/stimme/texte.mjs";

const TON = await readFile(new URL("./fixtures/ton.mp3", import.meta.url));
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

/** `stimmen`: Sprachen der nachgebauten Stimmen; `gesperrt`: der Browser verlangt einen Tipp. `aufnahmen`: Paket aus Tönen für alle Texte,
 *  „weg“ heißt: im Verzeichnis, aber nicht zu laden; ohne spricht nur das Gerät. */
async function oeffne(t, { breite = 390, hoehe = 844, stimmen = ["de-DE"], uhr = false, aufnahmen = null } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { isMobile: breite < 1000, hasTouch: true, reducedMotion: "reduce" },
    vorher: async (seite) => {
      const texte = aufnahmen ? alleTexte(JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen) : [];
      const klips = texte.map((e) => kennung(e.text) + TON.length.toString(36)).join(" ");
      await seite.route("**/data/stimme.json", (r) => r.fulfill({ json: { pakete: aufnahmen ? [{ url: "stimme/test.mp3", klips }] : [] } }));
      await seite.route("**/stimme/test.mp3", (r) => (aufnahmen === "weg" ? r.abort() : r.fulfill({ contentType: "audio/mpeg", body: Buffer.concat(texte.map(() => TON)) })));
      if (uhr) await seite.clock.install();
      await seite.addInitScript((sprachen) => {
        let z = 9;
        window.__quizZufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
        window.__gesagt = [];
        window.__wach = 0;
        window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
        const stimme = Object.assign(new EventTarget(), {
          speaking: false, pending: false,
          getVoices: () => sprachen.map((lang) => ({ lang, localService: true })),
          speak(satz) {
            if (window.__stumm) return; // iPhone: Die erste Ansage außerhalb eines Tipps verschwindet ohne Meldung
            window.__gesagt.push(satz.text);
            window.__satz = satz;
            stimme.speaking = true;
            if (window.__gesperrt) { stimme.speaking = false; satz.onerror({ error: "not-allowed" }); }
          },
          cancel() { stimme.speaking = false; window.__satz?.onend?.(); }, // wie Chrome: Abbrechen meldet auch ein Ende
        });
        Object.defineProperty(window, "speechSynthesis", { value: stimme, configurable: true });
        window.ende = () => { stimme.speaking = false; window.__satz.onend(); };
        Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => (window.__wach++, { release: async () => void window.__wach-- }) } });
      }, stimmen);
    },
  });
  t.after(() => g.kontext.close());
  if (uhr) await g.seite.clock.runFor(2000);
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const starte = async (seite, wahl) => {
  await seite.evaluate((w) => void window.__atlas.hoeren.starte(w), wahl);
  await seite.locator('#karte[data-tast="hoer-spiel"]').waitFor();
  await seite.waitForFunction(() => window.__atlas.ebenenAn().muskeln && window.__atlas.viewer.objekte.has("psoas-major-r"));
};
const knopf = (seite, name) => seite.locator("#karte").getByRole("button", { name, exact: true });
const gesagt = (seite) => seite.evaluate(() => window.__gesagt);
const stand = (seite) => seite.locator("#karte .tast-runde").innerText();
const frage = (seite) => seite.evaluate(() => { const f = window.__atlas.hoeren.runde().frage(); return { frage: f.frage, antwort: f.antwort, karte: f.karte, id: f.struktur.id }; });
/** Antworten, die heute für das Tagesziel zählen. */
const antworten = (seite) => seite.evaluate(() => Object.values(JSON.parse(localStorage.getItem("atlas.lernstand.v1"))?.heute?.log ?? {}).reduce((n, tag) => n + tag.a, 0));
const sauber = ({ konsolenfehler }) => assert.deepEqual(konsolenfehler, []);

test("Läuft von selbst: Frage, 8 Sekunden Zeit, Antwort mit Muskel im Modell, nächste Frage", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { uhr: true });
  const { seite } = g;
  await starte(seite);
  const f = await frage(seite);
  assert.deepEqual(await gesagt(seite), [f.frage]);
  assert.equal(await seite.evaluate(() => window.__wach), 1, "der Bildschirm bleibt an");
  assert.equal(await seite.locator(".hoer-antwort").isVisible(), false);
  assert.equal(await seite.locator(".koerperwahl").count(), 0);
  await seite.clock.runFor(20_000);
  assert.equal((await gesagt(seite)).length, 1, "solange gesprochen wird, läuft keine Zeit");
  await seite.evaluate(() => window.ende());
  assert.equal(await seite.locator(".hoer-lage").innerText(), "Antworte laut.");
  await seite.clock.runFor(7_500);
  assert.equal((await gesagt(seite)).length, 1);
  await seite.clock.runFor(1_000);
  assert.deepEqual(await gesagt(seite), [f.frage, f.antwort]);
  assert.equal(await seite.locator(".hoer-antwort").innerText(), f.karte);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), f.id);
  await seite.evaluate(() => window.ende());
  await seite.clock.runFor(4_500);
  assert.equal(await stand(seite), "Frage 2 von 10");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.equal((await gesagt(seite)).length, 3);
  assert.equal(await seite.evaluate(() => window.__atlas.hoeren.runde().stand().bewertet), 0, "ohne Tipp zählt nichts");
  sauber(g);
});

test("Meldet die Stimme kein Ende, geht es trotzdem weiter", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { uhr: true });
  await starte(seite);
  await seite.evaluate(() => (window.speechSynthesis.speaking = false));
  await seite.clock.runFor(2_500);
  assert.equal(await seite.locator(".hoer-lage").innerText(), "Antworte laut.");
});

test("Knöpfe: Antwort hören, Saß, Nochmal, Pause und Weiter; am Ende das Ergebnis und eine neue Runde", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite);
  const erste = await frage(seite);
  await knopf(seite, "Antwort hören").click();
  assert.equal((await gesagt(seite)).at(-1), erste.antwort);
  await knopf(seite, "Pause").click();
  assert.equal(await seite.evaluate(() => window.speechSynthesis.speaking), false);
  await entsperrt(seite);
  assert.ok(await knopf(seite, "Weiter").evaluate((k) => k === document.activeElement), "der Fokus bleibt in der Knopfreihe");
  await knopf(seite, "Weiter").click();
  assert.equal((await gesagt(seite)).at(-1), erste.antwort, "die Antwort kommt noch einmal");
  await knopf(seite, "Nochmal").click();
  assert.equal(await stand(seite), "Frage 2 von 11");
  await knopf(seite, "Pause").click();
  await knopf(seite, "Weiter").click();
  assert.equal((await gesagt(seite)).at(-1), (await frage(seite)).frage);
  for (let i = 0; i < 9; i++) {
    await knopf(seite, "Antwort hören").click();
    await knopf(seite, "Saß").click();
  }
  assert.deepEqual(await frage(seite), erste);
  await knopf(seite, "Antwort hören").click();
  await knopf(seite, "Saß").click();
  await seite.locator('#karte[data-tast="hoer-ende"]').waitFor();
  assert.match(await seite.locator("#karte").innerText(), /9 von 10 saßen/);
  assert.equal((await gesagt(seite)).at(-1), "Runde fertig. 9 von 10 saßen.");
  assert.equal(await antworten(seite), 10, "jede Frage zählt einmal für heute");
  await knopf(seite, "Weitere 10").click();
  await seite.locator('#karte[data-tast="hoer-spiel"]').waitFor();
  assert.equal(await stand(seite), "Frage 1 von 10");
  assert.notEqual((await frage(seite)).id, erste.id);
  sauber(g);
});

test("Hängt eine Ansage, wird sie abgebrochen, bevor es weitergeht", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { uhr: true });
  await starte(seite);
  await seite.clock.runFor(35_000); // die Uhr läuft nebenbei echt weiter: Luft lassen
  assert.equal(await seite.evaluate(() => window.speechSynthesis.speaking), true);
  await seite.clock.runFor(11_000);
  assert.equal(await seite.evaluate(() => window.speechSynthesis.speaking), false, "sonst reihte sich die nächste Ansage dahinter ein");
  assert.equal(await seite.locator(".hoer-lage").innerText(), "Antworte laut.");
  assert.equal((await gesagt(seite)).length, 1);
});

test("Ist die App nicht zu sehen, hält die Runde an und wartet auf „Weiter“", { timeout: 60_000 }, async (t) => {
  const g = await oeffne(t, { uhr: true });
  const { seite } = g;
  await starte(seite);
  const f = await frage(seite);
  const sichtbar = (wert) => seite.evaluate((w) => {
    Object.defineProperty(document, "visibilityState", { value: w, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, wert);
  await sichtbar("hidden");
  await seite.clock.runFor(120_000);
  await sichtbar("visible");
  assert.equal(await seite.locator(".hoer-lage").innerText(), "Angehalten, weil die App nicht zu sehen war.");
  assert.equal(await stand(seite), "Frage 1 von 10");
  assert.deepEqual(await gesagt(seite), [f.frage]);
  await knopf(seite, "Weiter").click();
  assert.deepEqual(await gesagt(seite), [f.frage, f.frage]);
  sauber(g);
});

test("Verlangt das Gerät einen Tipp, wartet die Runde mit einem Hinweis", { timeout: 60_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => (window.__gesperrt = true));
  await starte(seite);
  assert.match(await seite.locator(".hoer-lage").innerText(), /Tippe auf „Weiter“/);
  await seite.evaluate(() => (window.__gesperrt = false));
  await knopf(seite, "Weiter").click();
  assert.equal((await gesagt(seite)).at(-1), (await frage(seite)).frage);
  assert.equal(await seite.locator(".hoer-lage").innerText(), "");
  sauber(g);
});

test("Mit Aufnahmen: Die App spielt sie ab und geht von selbst weiter, auch ohne deutsche Stimme auf dem Gerät", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t, { stimmen: ["en-US"], aufnahmen: "da" });
  const { seite } = g;
  await seite.evaluate(() => {
    window.__blobs = [];
    const alt = URL.createObjectURL;
    URL.createObjectURL = (b) => (b.type === "audio/mpeg" && window.__blobs.push(b.size), alt.call(URL, b));
  });
  await seite.evaluate(() => window.__atlas.heute.oeffne());
  await seite.locator(".hoer-zeile").click();
  await seite.locator(".hoer-lage", { hasText: "Antworte laut." }).waitFor();
  assert.deepEqual(await seite.evaluate(() => window.__blobs), [TON.length], "genau das Stück aus dem Paket");
  await knopf(seite, "Antwort hören").click();
  await seite.waitForFunction(() => window.__blobs.length === 2);
  await seite.waitForFunction(() => document.querySelector("#karte .tast-runde")?.textContent === "Frage 2 von 10", null, { timeout: 15_000 });
  await knopf(seite, "Pause").click();
  const n = await seite.evaluate(() => window.__blobs.length);
  await seite.waitForTimeout(700);
  assert.equal(await seite.locator(".hoer-lage").innerText(), "");
  await knopf(seite, "Weiter").click();
  await seite.waitForFunction((m) => window.__blobs.length === m + 1, n);
  assert.deepEqual(await gesagt(seite), [], "das Gerät spricht nicht");
  sauber(g);
});

test("Lädt die Aufnahme nicht, liest die Stimme des Geräts; ohne sie sagt die Karte, woran es liegt", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { aufnahmen: "weg" });
  await starte(seite);
  await seite.waitForFunction(() => window.__gesagt.length === 1);
  assert.deepEqual(await gesagt(seite), [(await frage(seite)).frage]);
  await knopf(seite, "Antwort hören").click();
  assert.equal((await gesagt(seite)).length, 2, "nach dem Ausfall ohne Umweg");
  const stumm = await oeffne(t, { aufnahmen: "weg" });
  await stumm.seite.evaluate(() => (window.__stumm = true));
  await starte(stumm.seite);
  await stumm.seite.locator(".hoer-lage", { hasText: "Tippe auf „Weiter“, dann liest die Stimme deines Geräts vor." }).waitFor();
  assert.equal(await stand(stumm.seite), "Frage 1 von 10", "läuft nicht stumm weiter");
  await stumm.seite.evaluate(() => (window.__stumm = false));
  await knopf(stumm.seite, "Weiter").click();
  assert.deepEqual(await gesagt(stumm.seite), [(await frage(stumm.seite)).frage]);
  const ohne = await oeffne(t, { stimmen: ["en-US"], aufnahmen: "weg" });
  await starte(ohne.seite);
  await ohne.seite.locator(".hoer-lage", { hasText: "Die Aufnahme lädt nicht. Prüfe dein Netz." }).waitFor();
  assert.ok(await knopf(ohne.seite, "Weiter").isVisible());
});

test("Ohne Aufnahmen gibt es die Kachel nur mit deutscher Stimme; die Lernauswahl gilt", { timeout: 120_000 }, async (t) => {
  const ohne = await oeffne(t, { stimmen: ["en-US"] });
  await ohne.seite.evaluate(() => window.__atlas.heute.oeffne());
  await ohne.seite.locator(".pruefung-zeile").waitFor();
  assert.equal(await ohne.seite.locator(".hoer-zeile").count(), 0);
  assert.equal(await ohne.seite.evaluate(() => window.__atlas.hoeren.starte()), false);

  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.heute.oeffne());
  await seite.locator(".hoer-zeile").click();
  await seite.locator('#karte[data-tast="hoer-spiel"]').waitFor();
  assert.equal((await gesagt(seite)).length, 1, "die erste Frage kommt sofort");
  const nurEiner = await seite.evaluate(() => window.__atlas.hoeren.vorrat().filter((e) => e.struktur.id === "psoas-major-r" || e.struktur.id === "psoas-major-l").map((e) => e.schluessel));
  await starte(seite, { aus: nurEiner });
  assert.equal(await stand(seite), `Frage 1 von ${nurEiner.length}`);
  assert.match((await frage(seite)).frage, /psoas major/);
  sauber(g);
});

test("Beim Schließen ist alles wie vorher und still; Suche, Quiz und andere Übungen beenden die Runde", { timeout: 120_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.zeigeEbene("nerven", true));
  const zustand = () => seite.evaluate(() => ({ ebenen: window.__atlas.ebenenAn(), weg: window.__atlas.weggenommen(), blick: JSON.parse(JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Number(w.toFixed(9)) : w))), auswahl: window.__atlas.auswahl(), tipp: window.__atlas.tippZiel() === null }));
  const vorher = await zustand();
  await starte(seite);
  await knopf(seite, "Antwort hören").click();
  await seite.touchscreen.tap(150, 300); // in der Tasche
  assert.ok(await seite.evaluate(() => window.__atlas.hoeren.aktiv()));
  await seite.locator("#karte .schliessen").click();
  await seite.waitForFunction((e) => JSON.stringify(window.__atlas.ebenenAn()) === e, JSON.stringify(vorher.ebenen));
  assert.deepEqual(await zustand(), vorher);
  assert.deepEqual(await seite.evaluate(() => [window.speechSynthesis.speaking, window.__wach]), [false, 0]);
  for (const [was, tue] of [
    ["Auswahl", () => window.__atlas.waehle("femur-r")],
    ["Bewegungskette", () => window.__atlas.kette.starte()],
    ["Wer bin ich?", () => window.__atlas.werbinich.starte()],
    ["Rechts oder links?", () => window.__atlas.seitenuebung.starte()],
    ["Einsetzen", () => window.__atlas.wurzel.starte()],
    ["Puzzle", () => window.__atlas.puzzle.oeffne()],
    ["Prüfung", () => void window.__atlas.pruefung.oeffne()],
    ["Quiz", () => window.__atlas.setzeQuiz(true)],
  ]) {
    await seite.evaluate(() => { window.__atlas.setzeQuiz(false); window.__atlas.pruefung.schliesse?.({ fokus: false }); });
    await starte(seite);
    for (const andere of ["kette", "werbinich", "seitenuebung", "wurzel", "puzzle"]) assert.equal(await seite.evaluate((n) => window.__atlas[n].aktiv(), andere), false, `${andere} endet vor der Hör-Runde`);
    const n = (await gesagt(seite)).length;
    await seite.evaluate(tue);
    await seite.waitForFunction(() => !window.__atlas.hoeren.aktiv(), null, { timeout: 5000 });
    assert.equal(await seite.locator('#karte[data-tast^="hoer"]').count(), 0, was);
    assert.equal((await gesagt(seite)).length, n, `${was}: es spricht niemand weiter`);
  }
  sauber(g);
});

for (const [geraet, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone quer", 844, 390], ["iPhone SE quer", 568, 320], ["iPad", 820, 1180], ["iPad quer", 1180, 820]]) {
  test(`Auch bei der längsten Antwort sind alle Knöpfe im Bild und groß: ${geraet}`, { timeout: 60_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    const lang = await seite.evaluate(() => window.__atlas.hoeren.vorrat().sort((a, b) => b.karte.length + b.frage.length - a.karte.length - a.frage.length)[0].schluessel);
    await starte(seite, { aus: [lang] });
    const pruefe = async (namen) => {
      for (const name of namen) {
        const k = await knopf(seite, name).boundingBox();
        assert.ok(await knopf(seite, name).evaluate((e) => e.scrollWidth <= e.clientWidth), `${name}: Text passt in den Knopf`);
        assert.ok(k.height >= 44 && k.width >= 44 && k.y >= 0 && k.y + k.height <= hoehe && k.x >= 0 && k.x + k.width <= breite, `${name}: ${JSON.stringify(k)}`);
      }
      const r = await seite.locator(".hoer-rolle").evaluate((e) => ({ da: e.clientHeight, ganz: e.scrollHeight }));
      assert.ok(r.da >= Math.min(r.ganz, 60), `Text: ${JSON.stringify(r)}`);
    };
    await pruefe(["Antwort hören", "Pause"]);
    await knopf(seite, "Antwort hören").click();
    await pruefe(["Saß", "Nochmal", "Pause"]);
    sauber(g);
  });
}
