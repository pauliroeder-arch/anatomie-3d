// Fehler in Quiz und Übungen aus der Bugsuche vom 1.1.2027: verlorene Antworten, mitbeantwortete Fragen. Je Fund ein Test.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, entsperrt } from "./hilfen.mjs";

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

const ZEIT = { timeout: 120_000 };
async function oeffne(t, zufall = 0.99) {
  const { seite, kontext } = await oeffneApp(browser, server.url, {
    breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript((z) => { window.__quizZufall = () => z; }, zufall),
  });
  t.after(() => kontext.close());
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return seite;
}
const lernstand = (seite) => seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}"));
const antworten = (stand) => Object.values(stand.heute?.log ?? {}).reduce((n, e) => n + e.a, 0);

async function starteGespraech(seite, { zuZweit = false } = {}) {
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("#pruefung.da").waitFor();
  await seite.locator("[data-thema=kapitel]").click();
  await seite.locator("#pruefung-kapitel").selectOption({ label: "Muskeln: Hüft- und Gesäßmuskeln" });
  if (zuZweit) {
    await seite.locator('[data-zweit=ja]').click();
  }
  await seite.locator('[data-dauer="5"]').click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
}
async function weissNicht(seite, n) {
  for (let i = 0; i < n; i++) {
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").click();
  }
}
const phase = (seite) => seite.locator("#pruefung").getAttribute("data-phase");

for (const [weg, tu] of [["Escape", (s) => s.keyboard.press("Escape")], ["Zurück", (s) => s.goBack()]]) {
  test(`Mündliche Prüfung: ${weg} führt zur Übersicht wie „Beenden“, erst danach geht das Blatt zu`, ZEIT, async (t) => {
    const seite = await oeffne(t);
    await starteGespraech(seite);
    await weissNicht(seite, 6);
    await tu(seite);
    await seite.locator('#pruefung[data-phase="ende"]').waitFor();
    const stand = await lernstand(seite);
    assert.ok(antworten(stand) >= 1, "das Besprochene zählt");
    assert.ok(Object.keys(stand.karten).some((k) => k.startsWith("muskel:")));
    await seite.waitForFunction(() => window.__atlas.rueckweg.ruhig());
    await tu(seite);
    await seite.waitForFunction(() => !window.__atlas.pruefung.offen());
    assert.equal(antworten(await lernstand(seite)), antworten(stand), "nichts zählt doppelt");
    assert.equal(new URL(seite.url()).origin, new URL(server.url).origin, "die App ist noch da");
  });
}

test("Mündliche Prüfung: Neuladen oder eine andere Übung mittendrin verliert nichts", ZEIT, async (t) => {
  const seite = await oeffne(t);
  await starteGespraech(seite);
  await weissNicht(seite, 2);
  await seite.reload();
  await seite.waitForFunction(() => window.__atlas?.bereit);
  const nachNeuladen = await lernstand(seite);
  assert.equal(antworten(nachNeuladen), 1, "das angefangene Thema zählt");
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await starteGespraech(seite);
  await weissNicht(seite, 2);
  await seite.evaluate(() => window.__atlas.kennmuskeln.starte());
  await seite.waitForFunction(() => !window.__atlas.pruefung.offen());
  assert.equal(antworten(await lernstand(seite)), 2);
});

test("Mündliche Prüfung: Ganz sicher Gewusstes gilt im Kapitel als sicher", ZEIT, async (t) => {
  const seite = await oeffne(t);
  await starteGespraech(seite, { zuZweit: true });
  for (let i = 0; i < 40 && (await phase(seite)) === "gespraech"; i++) await seite.locator('[data-urteil="sass"]').click();
  await seite.locator('#pruefung[data-phase="ende"]').waitFor();
  const { geschafft, karten } = await lernstand(seite);
  const muskeln = Object.keys(karten).filter((k) => k.startsWith("muskel:"));
  assert.ok(muskeln.length >= 1);
  assert.deepEqual(muskeln.filter((k) => !geschafft.includes(k)), [], "Ursprung, Ansatz und Nerv saßen");
});

test("Wer bin ich? hat eigene Karten: Das Quiz fragt den Muskel danach trotzdem noch ganz", ZEIT, async (t) => {
  const seite = await oeffne(t);
  await seite.evaluate(() => window.__atlas.werbinich.starte());
  const ziel = await seite.evaluate(() => window.__atlas.werbinich.aktuell().struktur.id);
  await seite.evaluate((id) => window.__atlas.tippZiel()(id), ziel);
  await seite.locator('#karte[data-tast="wbi-loesung"]').waitFor();
  const { karten, geschafft } = await lernstand(seite);
  assert.deepEqual(Object.keys(karten).map((k) => k.split(":")[0]), ["werbinich"]);
  assert.deepEqual(geschafft, Object.keys(karten), "beim ersten Hinweis erkannt: sicher");
});

test("Doppeltipp auf „Weiß ich nicht“ zeigt die Lösung und überspringt sie nicht", ZEIT, async (t) => {
  const seite = await oeffne(t);
  const doppelt = async (knopf) => {
    const b = await knopf.boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await Promise.all([seite.touchscreen.tap(x, y), seite.touchscreen.tap(x, y)]); // ohne Pause dazwischen, auch wenn der Rechner lahmt
    await seite.waitForTimeout(450);
    await entsperrt(seite, "#karte");
    await entsperrt(seite, "#pruefung");
  };
  const weiss = seite.locator("#karte button", { hasText: /^Weiß ich nicht$/ });
  const art = () => seite.locator("#karte").getAttribute("data-tast");
  for (const [name, start, loesung] of [
    ["Rechts oder links?", () => window.__atlas.seitenuebung.starte(), "seiten-ergebnis"],
    ["Kennmuskeln", () => window.__atlas.kennmuskeln.starte(), "kenn-ergebnis"],
    ["Wer bin ich?", () => window.__atlas.werbinich.starte(), "wbi-loesung"],
    ["Bewegungskette, Nerv", () => window.__atlas.kette.starte(), "kette-wahl"],
    ["Ursprung und Ansatz", () => window.__atlas.ansatzuebung.starte(), "ergebnis"],
    ["Tasten", () => window.__atlas.tasten.starte(), "ergebnis"],
  ]) {
    await seite.evaluate(start);
    await weiss.waitFor();
    await entsperrt(seite);
    await doppelt(weiss);
    assert.equal(await art(), loesung, name);
  }
  await starteGespraech(seite);
  await entsperrt(seite, "#pruefung");
  const frage = await seite.locator("#pruefung-frage").innerText();
  await doppelt(seite.locator("#pruefung-weiss-nicht"));
  assert.ok(await seite.locator("#pruefung-rueck").isVisible(), "die Rückmeldung steht noch da");
  assert.equal(await seite.locator("#pruefung-frage").innerText(), frage);
  await doppelt(seite.locator("#pruefung-weiter"));
  assert.equal(await seite.locator("#pruefung-rueck").count(), 0, "die nächste Frage ist noch offen");
});

test("Bewegungen: ✕ bei der Lösung zählt die Antwort auch für den Wiederholungsplan", ZEIT, async (t) => {
  const seite = await oeffne(t, 0.3);
  await seite.evaluate(() => window.__atlas.bewegung.uebeKapitel("bewegungen|Oberes Sprunggelenk"));
  await seite.locator("#karte .bw-zaehler").waitFor();
  await seite.getByRole("button", { name: "Weiß ich nicht" }).click();
  await seite.locator(".bw-wertung").waitFor();
  await seite.locator("#karte .schliessen").click();
  const { karten, heute } = await lernstand(seite);
  assert.deepEqual(Object.values(karten ?? {}).map((k) => k.fach), [1]);
  assert.equal(antworten({ heute }), 1);
});
