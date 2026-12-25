// Haut + Tasten (P11): Schalter im Ebenen-Blatt, Marker, Tast-Übung richtig und daneben, Zurück-Geste; auf vier Geräten.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneEbenenBlatt } from "./hilfen.mjs";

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

const GERAETE = {
  "iPhone 15 hoch": [393, 852],
  "iPhone 15 quer": [852, 393],
  iPad: [820, 1180],
  "iPhone SE": [375, 667],
};

async function oeffne(t, [breite, hoehe]) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const zustand = (seite) => seite.evaluate(() => ({ an: window.__atlas.tasten.hautAn(), aktiv: window.__atlas.tasten.aktiv() }));
const markerZahl = (seite) => seite.evaluate(() => window.__atlas.tasten.haut()?.markerSichtbar().length ?? 0);
/** Fensterposition eines Weltpunkts. */
const aufSchirm = (seite, punkt) =>
  seite.evaluate((p) => {
    const v = window.__atlas.viewer;
    return v.bildschirmPosition(new v.kamera.position.constructor(...p));
  }, punkt);

async function schalteHaut(seite) {
  await oeffneEbenenBlatt(seite, "muskeln");
  await seite.locator("#haut-an").click();
}

/** Startet die Übung zum Trochanter major und wartet auf die Frage. */
async function starte(seite) {
  await seite.evaluate(() => window.__atlas.tasten.starte({ ids: ["trochanter-major"] }));
  await seite.locator('#karte[data-tast="frage"]').waitFor({ state: "visible" });
  await seite.waitForTimeout(400);
  return seite.evaluate(() => window.__atlas.tasten.frage().haut[0]);
}

for (const [name, mass] of Object.entries(GERAETE)) {
  test(`${name}: Haut an und aus im Ebenen-Blatt, Marker sichtbar, Regler erreichbar`, { timeout: 120_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, mass);
    await schalteHaut(seite);
    await seite.waitForFunction(() => window.__atlas.tasten.haut()?.sichtbar(), null, { timeout: 60_000 });
    await seite.locator("#haut-deckkraft").fill("50");
    assert.equal(await seite.locator("#haut-wert").textContent(), "50 %");
    const blatt = await seite.locator("#ebenen-blatt").boundingBox();
    assert.ok(blatt.y >= 0 && blatt.y + blatt.height <= mass[1] + 1, "Blatt passt auf den Schirm");
    await seite.waitForTimeout(300);
    assert.ok((await markerZahl(seite)) > 5, "Marker leuchten");
    await seite.locator("#haut-an").click();
    assert.equal((await zustand(seite)).an, false);
    assert.equal(await markerZahl(seite), 0);
    assert.deepEqual(konsolenfehler, []);
  });

  test(`${name}: Tast-Übung trifft, daneben, und die Zurück-Geste beendet`, { timeout: 120_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, mass);
    const ziel = await starte(seite);
    let ort = await aufSchirm(seite, ziel);
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.locator('#karte[data-tast="ergebnis"]').waitFor();
    assert.match(await seite.locator("#karte .tast-ergebnis").innerText(), /Sehr gut[\s\S]*0,\d cm daneben/);
    assert.match(await seite.evaluate(() => document.activeElement.textContent), /^(Weiter|Fertig)$/, "mit Enter geht es weiter");
    await seite.locator("#karte [role=status]", { hasText: /^Sehr gut\. 0,\d cm daneben\.$/ }).waitFor({ state: "attached" });
    await seite.locator("#karte .tast-aktionen button", { hasText: "Nochmal" }).click();
    await seite.locator('#karte[data-tast="frage"]').waitFor();
    await seite.waitForTimeout(400);
    ort = await aufSchirm(seite, [ziel[0] + 0.02, ziel[1] - 0.09, ziel[2]]);
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.locator('#karte[data-tast="ergebnis"]').waitFor();
    assert.match(await seite.locator("#karte .tast-ergebnis").innerText(), /Noch nicht[\s\S]*cm daneben/);
    await seite.goBack();
    await seite.waitForFunction(() => !window.__atlas.tasten.aktiv());
    assert.equal((await zustand(seite)).an, false, "Haut war vorher aus");
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Karte einer tastbaren Struktur: Abschnitt „Tasten“ startet die Übung; Marker-Tipp öffnet die Karte", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, GERAETE["iPhone 15 hoch"]);
  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  const abschnitt = seite.locator("#karte .tast-karte-abschnitt");
  await abschnitt.waitFor({ state: "attached" });
  await abschnitt.locator("button", { hasText: "Tasten üben" }).dispatchEvent("click");
  await seite.locator('#karte[data-tast="frage"]').waitFor();
  await seite.locator("#karte .schliessen").click();
  assert.equal((await zustand(seite)).aktiv, false);
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  await seite.evaluate(() => window.__atlas.viewer.fliegeZuAus({ mitte: [0, 0.9, 0], radius: 0.4 }, [0, 0, 1]));
  await seite.waitForTimeout(500);
  const m = await seite.evaluate(() => window.__atlas.tasten.haut().markerSichtbar().find((x) => x.id === "spina-iliaca-anterior-superior"));
  const ort = await aufSchirm(seite, m.punkt);
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.locator("#karte .tast-karte-abschnitt").waitFor({ state: "attached" });
  assert.match(await seite.locator("#karte h2").first().innerText(), /Spina iliaca anterior superior/i);
  assert.deepEqual(konsolenfehler, []);
});

test("Heute-Blatt: „Tasten üben“ startet eine Runde", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, GERAETE["iPhone 15 hoch"]);
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute.da").waitFor();
  await seite.locator("#heute .tast-zeile").click();
  await seite.locator('#karte[data-tast="frage"]').waitFor({ timeout: 60_000 });
  assert.match(await seite.locator("#karte .tast-runde").innerText(), /Frage 1 von 5/);
  await seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht", exact: true }).waitFor();
});

for (const [name, mass] of Object.entries({ "iPhone 15 hoch": [393, 852], "iPad quer": [1180, 820] })) {
  test(`${name}: jede Pulsstelle ist in der Übung zu sehen und zu treffen, ohne Gefäßebene`, { timeout: 240_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, mass);
    const pulse = await seite.evaluate(() => window.__atlas.tasten.liste().filter((e) => e.art === "Puls").map((e) => e.id));
    assert.equal(pulse.length, 10);
    const tippe = async (id, punkt) => {
      await seite.evaluate((i) => window.__atlas.tasten.starte({ ids: [i] }), id);
      await seite.locator('#karte[data-tast="frage"]').waitFor();
      await seite.waitForTimeout(300);
      const ort = await aufSchirm(seite, punkt ?? (await seite.evaluate(() => window.__atlas.tasten.frage().haut[0])));
      await seite.touchscreen.tap(ort.x, ort.y);
      await seite.locator('#karte[data-tast="ergebnis"]').waitFor();
      return seite.locator("#karte .tast-ergebnis").innerText();
    };
    for (const id of pulse) assert.match(await tippe(id), /Sehr gut[\s\S]*0,\d cm daneben/, id);
    // Innenknöchel und A. tibialis posterior liegen 2,4 cm auseinander: Der Nachbar zählt nicht als Treffer.
    const knoechel = await seite.evaluate(() => window.__atlas.tasten.liste().find((e) => e.id === "malleolus-medialis").haut[0]);
    assert.match(await tippe("puls-a-tibialis-posterior", knoechel), /Noch nicht[\s\S]*Näher an: Malleolus medialis/);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Marker einer Pulsstelle: eigene Karte mit Quellen und Übung, auch ohne Gefäßebene; der Nachbar bleibt antippbar", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, GERAETE["iPhone 15 hoch"]);
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  const tippeMarker = async (id) => {
    await seite.evaluate(() => window.__atlas.viewer.fliegeZuAus({ mitte: [-0.06, 0.08, -0.04], radius: 0.12 }, [1, 0.3, -0.4]));
    await seite.waitForTimeout(500);
    const punkt = await seite.evaluate((i) => window.__atlas.tasten.haut().markerSichtbar().find((m) => m.id === i && m.punkt[0] < 0).punkt, id);
    const ort = await aufSchirm(seite, punkt);
    await seite.touchscreen.tap(ort.x, ort.y);
  };
  await tippeMarker("puls-a-tibialis-posterior");
  await seite.locator('#karte[data-tast="puls"]').waitFor();
  assert.match(await seite.locator("#karte h2").innerText(), /Puls der A\. tibialis posterior/);
  assert.match(await seite.locator("#karte .tast-texte").innerText(), /in der Mitte zwischen Malleolus medialis und Achillessehne/);
  assert.equal(await seite.locator("#karte .tast-quellen a").count(), 2);
  await seite.goBack();
  await seite.locator("#karte").waitFor({ state: "hidden" });
  await tippeMarker("malleolus-medialis");
  await seite.locator("#karte .tast-karte-abschnitt").waitFor({ state: "attached" });
  assert.match(await seite.locator("#karte h2").first().innerText(), /Malleolus medialis/i);
  // Die Karte des Innenknöchels kann auf dem Handy bis oben reichen und die Marker verdecken: erst schließen, wie es die Person tut.
  await seite.goBack();
  await seite.locator("#karte").waitFor({ state: "hidden" });
  await tippeMarker("puls-a-tibialis-posterior");
  await seite.locator("#karte .tast-aktionen button", { hasText: "Puls tasten üben" }).click();
  await seite.locator('#karte[data-tast="frage"]').waitFor();
  assert.deepEqual(konsolenfehler, []);
});
