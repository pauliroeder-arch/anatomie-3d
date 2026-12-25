// Mündliche Prüfung: Ein Fall eröffnet, und „Wo tasten Sie …?“ wird auf der Haut beantwortet.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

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

/** `zufall` 0.99: kein Gelenk eröffnet, also der letzte passende Fall. */
async function oeffne(t, { breite = 390, hoehe = 844 } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, reducedMotion: "reduce" },
    vorher: (seite) => seite.addInitScript(() => (window.__quizZufall = () => 0.99)),
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.waitForFunction(() => window.__atlas.pruefung && window.__atlas.faelle?.liste().length && window.__atlas.tasten?.liste().length);
  return g;
}
const sauber = ({ konsolenfehler, fremde }) => {
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
};
async function starte(seite, { dauer = 15, kapitel = null, zuZweit = false } = {}) {
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("#pruefung.da").waitFor();
  if (zuZweit) await seite.getByRole("button", { name: "Zu zweit" }).click();
  if (kapitel) {
    await seite.locator("[data-thema=kapitel]").click();
    await seite.locator("#pruefung-kapitel").selectOption({ label: kapitel });
  }
  await seite.locator(`[data-dauer="${dauer}"]`).click();
  await seite.locator("#pruefung-start").click();
  await seite.locator("#pruefung-frage").waitFor();
}
const jetzt = (seite) => seite.evaluate(() => {
  const a = window.__atlas.pruefung.aktuell();
  return a && { id: a.schritt.id, art: a.schritt.art, struktur: a.struktur.id, typ: a.struktur.typ };
});
/** Eine Frage weiter, ohne sie zu beantworten. */
async function ueberspringe(seite) {
  if (await seite.locator("#pruefung-weiss-nicht").count()) {
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").click();
  } else {
    if (await seite.locator("#pruefung-aufdecken").count()) await seite.locator("#pruefung-aufdecken").click();
    await seite.locator("[data-urteil=sass]").click();
  }
}
async function bisTasten(seite) {
  for (let i = 0; i < 25; i++) {
    if ((await jetzt(seite))?.art === "tasten") return;
    await ueberspringe(seite);
  }
  assert.fail("keine Tastfrage im Gespräch");
}
const haut = (seite) => seite.evaluate(() => ({ an: window.__atlas.tasten.hautAn(), sichtbar: Boolean(window.__atlas.tasten.haut()?.sichtbar()), deckkraft: window.__atlas.tasten.haut()?.deckkraftWert() ?? null, marker: window.__atlas.tasten.haut()?.markerSichtbar().length ?? 0 }));
/** Dreht zur gesuchten Stelle (der Sitzbeinhöcker liegt hinten) und tippt darauf, um `daneben` Meter nach unten versetzt. */
async function tippe(seite, daneben = 0) {
  await seite.waitForFunction(() => window.__atlas.tasten.haut()?.sichtbar());
  await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const { haut, anker } = window.__atlas.pruefung.aktuell().schritt.eintrag;
    const mitte = new v.steuerung.target.constructor(...haut[0]);
    v.fliegeZuAus({ mitte, radius: 0.16 }, haut[0].map((w, i) => w - anker[0][i]));
  });
  await seite.waitForTimeout(400);
  const p = await seite.evaluate((d) => {
    const v = window.__atlas.viewer;
    const [x, y, z] = window.__atlas.pruefung.aktuell().schritt.eintrag.haut[0];
    const o = v.bildschirmPosition(new v.steuerung.target.constructor(x, y - d, z));
    return { x: o.x, y: o.y };
  }, daneben);
  await seite.touchscreen.tap(p.x, p.y);
}

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE", 320, 568], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Fall (${name}): Text und Knöpfe passen ins Blatt, nach der Antwort Erklärung mit Quelle, dann weiter zur selben Struktur`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await starte(seite);
    const a = await jetzt(seite);
    assert.equal(a.id, "fall", "der Fall eröffnet");
    assert.ok((await seite.locator("#pruefung-fall").innerText()).length > 100);
    assert.match(await seite.locator("#pruefung-frage").innerText(), /Zeigen Sie /);
    const passt = async (sel) => {
      const k = await seite.locator(sel).boundingBox();
      const b = await seite.locator("#pruefung").boundingBox();
      assert.ok(k.height >= 44 && k.y >= b.y && k.y + k.height <= Math.min(b.y + b.height, hoehe) && k.x + k.width <= breite, `${sel}: ${JSON.stringify({ k, b })}`);
    };
    await passt("#pruefung-weiss-nicht");
    const inhalt = seite.locator("#pruefung-inhalt");
    assert.ok((await inhalt.evaluate((k) => k.scrollWidth - k.clientWidth)) <= 0, "nichts ragt seitlich heraus");
    await seite.locator("#pruefung-weiss-nicht").click();
    await seite.locator("#pruefung-weiter").waitFor();
    await passt("#pruefung-weiter");
    assert.equal(await seite.locator("#pruefung-weiss-nicht").count(), 0, "nach der Antwort ist der Knopf weg");
    assert.equal(await seite.locator("#pruefung-fall").count(), 0);
    assert.equal(await seite.locator("#pruefung-rueck .pruef-zeile.weitere").count(), 1);
    assert.ok((await seite.locator("#pruefung-rueck .pruef-quelle").count()) >= 1);
    assert.equal(await inhalt.evaluate((k) => k.scrollTop), 0, "die Rückmeldung beginnt oben");
    await seite.locator("#pruefung-weiter").click();
    const b = await jetzt(seite);
    assert.equal(b.struktur, a.struktur);
    assert.ok(!["klinik", "engstelle", "zeigen", "erkennen"].includes(b.id), b.id);
    sauber(g);
  });
}

for (const [name, breite, hoehe] of [["iPhone", 390, 844], ["iPhone SE quer", 568, 320], ["iPad quer", 1180, 820]]) {
  test(`Tasten (${name}): Tipp auf die Haut, Urteil und Orientierung, danach ist die Haut wieder aus`, { timeout: 90_000 }, async (t) => {
    const g = await oeffne(t, { breite, hoehe });
    const { seite } = g;
    await starte(seite, { kapitel: "Knochen · Becken" });
    await bisTasten(seite);
    assert.match(await seite.locator("#pruefung-frage").innerText(), /^Wo tasten Sie: /);
    const key = await seite.evaluate(() => `tasten:${window.__atlas.pruefung.aktuell().schritt.eintrag.id}`);
    await tippe(seite);
    await seite.locator("#pruefung-weiter").waitFor();
    assert.match(await seite.locator("#pruefung-rueck").innerText(), /Sehr gut: /);
    assert.equal(await seite.locator("#pruefung-rueck [data-sicher=ja]").count(), 1);
    assert.ok((await seite.locator("#pruefung-rueck .pruef-zeile.weitere").innerText()).length > 20);
    await seite.locator("#pruefung-weiter").click();
    await seite.waitForFunction(() => !window.__atlas.tasten.haut().sichtbar());
    assert.equal((await haut(seite)).an, false);
    if ((await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende") await seite.locator("#pruefung-beenden").click();
    await seite.locator("#pruefung-fertig").waitFor();
    assert.match(await seite.locator("#pruefung").innerText(), /sicher/);
    const stand = await seite.evaluate(() => JSON.parse(localStorage.getItem("atlas.lernstand.v1") ?? "{}"));
    assert.ok(stand.karten?.[key], `dieselbe Karte wie in der Tast-Übung: ${key}`);
    sauber(g);
  });
}

test("Tasten weit daneben: „Noch nicht“, nichts wird schöngeredet; „Weiß ich nicht“ zeigt die Stelle", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite, { kapitel: "Knochen · Becken" });
  await bisTasten(seite);
  await tippe(seite, 0.1);
  await seite.locator("#pruefung-weiter").waitFor();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Noch nicht \(\d+([.,]\d)? cm daneben\): /);
  assert.equal(await seite.locator("#pruefung-rueck [data-sicher=nein]").count(), 1);
  sauber(g);
});

test("Haut war schon an: Sie bleibt danach an, ihre Marker sind nur während der Frage weg; Schließen mittendrin räumt auf", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  const markerDa = () => seite.waitForFunction(() => window.__atlas.tasten.haut()?.markerSichtbar().length > 0); // erst mit dem nächsten Bild
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  await markerDa();
  const vorher = await haut(seite);
  assert.ok(vorher.an && vorher.marker > 0);
  await starte(seite, { kapitel: "Knochen · Becken" });
  await bisTasten(seite);
  await seite.waitForFunction(() => window.__atlas.tasten.haut().markerSichtbar().length === 0);
  await seite.locator("#pruefung-weiss-nicht").click();
  await seite.locator("#pruefung-weiter").waitFor();
  assert.match(await seite.locator("#pruefung-rueck").innerText(), /Hier liegt es: /);
  await seite.evaluate(() => window.__atlas.pruefung.schliesse());
  await seite.locator("#pruefung").waitFor({ state: "hidden" });
  await markerDa();
  const nachher = await haut(seite);
  assert.equal(nachher.an, true);
  assert.equal(nachher.deckkraft, vorher.deckkraft, "auch der Blick unter die Haut ist zurück");
  assert.ok(nachher.marker > 0);
  sauber(g);
});

test("Zu zweit: Der Fall ist dabei, das Tasten nicht", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite, { zuZweit: true });
  assert.equal((await jetzt(seite)).id, "fall");
  for (let i = 0; i < 40 && (await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende"; i++) {
    assert.notEqual((await jetzt(seite)).art, "tasten");
    await ueberspringe(seite);
  }
  sauber(g);
});

test("Kurze Gespräche bleiben, wie sie waren: in 5 Minuten weder Fall noch Tasten", { timeout: 90_000 }, async (t) => {
  const g = await oeffne(t);
  const { seite } = g;
  await starte(seite, { dauer: 5 });
  for (let i = 0; i < 25 && (await seite.locator("#pruefung").getAttribute("data-phase")) !== "ende"; i++) {
    const a = await jetzt(seite);
    assert.ok(a.art !== "tasten" && a.id !== "fall", JSON.stringify(a));
    await ueberspringe(seite);
  }
  sauber(g);
});
