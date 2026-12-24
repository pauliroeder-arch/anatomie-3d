// Physiologie-Lektion „Patellarsehnenreflex“ (Entwurf hinter `?physio`): Einstieg, Schritte am Modell, Schema, Übung,
// Schließen mit allem wie vorher, Drehen des Geräts, Tastatur, „Bewegung reduzieren“.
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

async function oeffne(t, { breite = 375, hoehe = 667, still = true, physio = true } = {}) {
  const anfragen = [];
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, kontext: { hasTouch: true, ...(still && { reducedMotion: "reduce" }) },
    vorher: async (seite) => {
      seite.on("request", (r) => anfragen.push(r.url()));
      if (physio) await seite.addInitScript(() => location.search || history.replaceState(null, "", "?physio"));
    },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit);
  return { ...g, anfragen };
}
const geladen = (seite) => seite.waitForFunction(() => document.querySelector(".physio-lade").textContent === "", null, { timeout: 60_000 });
const starte = async (seite) => {
  await seite.evaluate(() => window.__atlas.physiologie.oeffne());
  await geladen(seite);
};
const gehe = async (seite, ort) => {
  await seite.evaluate((o) => window.__atlas.physiologie.gehe(o), ort);
  await geladen(seite);
};
const stand = (seite) => seite.evaluate(() => window.__atlas.physiologie.stand());
/** Was zu sehen ist: Ebenen, sichtbare Knoten, Kamera, Region, Auswahl, Weggenommenes. */
const ansicht = (seite) =>
  seite.evaluate(() => {
    const a = window.__atlas;
    const runde = (l) => l.map((x) => Math.round(x * 1000) / 1000);
    const k = a.viewer.kameraZustand();
    return {
      ebenen: a.ebenenAn(), region: a.region(), auswahl: a.auswahl(), weg: a.weggenommen(), kamera: [runde(k.position), runde(k.ziel)],
      sichtbar: [...a.viewer.objekte].filter(([, n]) => n.visible && a.ebenenAn()[n.userData.ebene]).map(([id]) => id).sort(),
      versatz: a.viewer.kamera.view?.enabled ? [a.viewer.kamera.view.offsetX, a.viewer.kamera.view.offsetY] : null,
    };
  });

test("Ohne ?physio: kein Eintrag, nichts wird geladen", async (t) => {
  const { seite, anfragen } = await oeffne(t, { physio: false });
  assert.equal(await seite.evaluate(() => window.__atlas.physiologie), undefined);
  await seite.locator("#heute-chip").click();
  await seite.locator("#heute-inhalt .heute-zeile").first().waitFor();
  assert.equal(await seite.locator(".physio-zeile").count(), 0);
  assert.deepEqual(anfragen.filter((a) => a.includes("physiologie")), []);
});

test("Vom Heute-Blatt durch alle Schritte bis zur Übung, ohne Wertung im Lernstand", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const lernstand = () => seite.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.includes("willkommen")).sort()));
  const vorher = await lernstand();
  await seite.locator("#heute-chip").click();
  const eintrag = seite.getByRole("button", { name: "Physiologie: Patellarsehnenreflex" });
  await eintrag.click();
  const blatt = seite.getByRole("dialog", { name: "Lektion Patellarsehnenreflex" });
  await blatt.waitFor();
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await geladen(seite);
  assert.equal(await seite.evaluate(() => document.activeElement.id), "physio-titel");
  const titel = [];
  const hoehen = new Set();
  for (let i = 0; i < 8; i++) {
    await geladen(seite);
    titel.push(await seite.locator("#physio-titel").textContent());
    assert.equal(await seite.locator(".physio-zahl").textContent(), `${i + 1} von 8`);
    hoehen.add(Math.round((await seite.locator("#physio-weiter").boundingBox()).y));
    const daten = await seite.evaluate((i) => {
      const a = window.__atlas;
      const s = a.physiologie.liste()[0].schritte[i];
      const sicht = [...a.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id).sort();
      return { sicht, soll: s.zeigen.filter((id) => a.viewer.objekte.has(id)).sort(), alle: s.zeigen.length };
    }, i);
    assert.deepEqual(daten.sicht, daten.soll, `Schritt ${i + 1}: nur seine Strukturen`);
    assert.equal(daten.soll.length, daten.alle, `Schritt ${i + 1}: alles hat eine Form`);
    await seite.locator("#physio-weiter").click();
  }
  assert.deepEqual([titel[0], titel[7], new Set(titel).size], ["Der Reiz", "Was der Reflex verrät", 8]);
  assert.equal(hoehen.size, 1, "„Weiter“ bleibt an derselben Stelle");
  // Übung
  assert.equal(await seite.locator("#physio-titel").textContent(), "Bring den Reflexbogen in Ordnung");
  const meldung = seite.locator(".physio-meldung");
  await blatt.getByRole("button", { name: "Motoneuron" }).click();
  assert.equal(await meldung.textContent(), "Davor kommt noch eine andere Station.");
  for (const name of ["Muskelspindel", "Hinterwurzel", "Motoneuron", "N. femoralis zum Muskel", "Quadriceps zieht sich zusammen"]) await blatt.getByRole("button", { name }).click();
  assert.equal(await meldung.textContent(), "Der Reflexbogen steht.");
  await blatt.getByRole("button", { name: "Von vorn" }).click();
  assert.equal((await stand(seite)).ort, 0);
  await blatt.getByRole("button", { name: "Lektion schließen" }).click();
  await blatt.waitFor({ state: "hidden" });
  assert.equal(await lernstand(), vorher, "keine Wertung");
  assert.deepEqual(konsolenfehler, []);
});

test("Schließen mitten in der Lektion und Zurück-Geste: Ansicht wie vorher", async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(async () => {
    const a = window.__atlas;
    await a.zeigeEbene("nerven", true);
    a.setzeRegion("untere");
    a.viewer.nimmWeg("tibia-l");
    a.waehle("femur-r", { fliegen: false });
    await a.isoliere();
    a.viewer.setzeKameraZustand({ position: [0.4, 0.9, 1.1], ziel: [-0.05, 0.6, 0] });
  });
  await seite.waitForTimeout(400);
  const vorher = await ansicht(seite);
  await starte(seite);
  await gehe(seite, 6);
  assert.notDeepEqual((await ansicht(seite)).sichtbar, vorher.sichtbar);
  await seite.locator("#physio-zu").click();
  await seite.waitForTimeout(400);
  assert.deepEqual(await ansicht(seite), vorher);
  assert.equal(await seite.locator("#karte").isVisible(), true, "Karte der Auswahl ist wieder da");
  // Zurück-Geste
  await starte(seite);
  await seite.locator("#physio-weiter").click();
  await seite.goBack();
  await seite.locator("#physiologie").waitFor({ state: "hidden" });
  await seite.waitForTimeout(400);
  assert.deepEqual(await ansicht(seite), vorher);
  assert.match(seite.url(), /\?physio/, "die App bleibt offen");
});

/** Beschriftungen des Schemas: Überschneidungen, abgeschnittene und zu kleine Schrift. */
const pruefeNamen = (seite) =>
  seite.evaluate(() => {
    const feld = document.querySelector(".physio-bild").getBoundingClientRect();
    const texte = [...document.querySelectorAll(".ps text")].map((t) => ({ name: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a }));
    const fehler = [];
    for (const { name, r, px } of texte) {
      if (r.left < feld.left - 0.5 || r.right > feld.right + 0.5 || r.top < feld.top - 2 || r.bottom > feld.bottom + 2) fehler.push(`${name} ragt hinaus`);
      if (px < 11) fehler.push(`${name}: ${px} px`);
    }
    for (const [i, a] of texte.entries()) for (const b of texte.slice(i + 1)) if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) fehler.push(`${a.name} über ${b.name}`);
    return { fehler, anzahl: texte.length };
  });
/** Blatt und Knöpfe ganz im Bild, daneben oder darüber ein freier Teil, in dessen Mitte die Kamera zielt. */
const pruefeLage = (seite) =>
  seite.evaluate(() => {
    const b = document.getElementById("physiologie").getBoundingClientRect();
    const fehler = [];
    for (const k of document.querySelectorAll("#physiologie .physio-fuss button:not([hidden]), #physio-zu")) {
      const r = k.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) fehler.push(`${k.textContent || k.ariaLabel}: ${r.width}×${r.height}`);
      if (r.left < b.left || r.right > b.right || r.bottom > innerHeight || r.right > innerWidth) fehler.push(`${k.textContent || k.ariaLabel} ragt hinaus`);
    }
    const rumpf = document.querySelector(".physio-rumpf");
    if (rumpf.scrollHeight > rumpf.clientHeight + 1) fehler.push(`Inhalt muss gescrollt werden (${rumpf.scrollHeight} statt ${rumpf.clientHeight})`);
    const s = window.__atlas.viewer.steuerung.target;
    const p = window.__atlas.viewer.bildschirmPosition(s);
    if (p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom) fehler.push(`Modell hinter dem Blatt (${p.x}, ${p.y})`);
    const frei = Math.max(b.top * innerWidth, (innerWidth - b.right) * innerHeight, b.left * innerHeight) / (innerWidth * innerHeight);
    if (frei < 0.27) fehler.push(`nur ${Math.round(frei * 100)} % frei`);
    return fehler;
  });

test("Alle Größen: Beschriftungen frei, Knöpfe erreichbar, Modell neben oder über dem Blatt; Drehen passt neu ein", async (t) => {
  const { seite } = await oeffne(t, { breite: 320, hoehe: 568 });
  await starte(seite);
  for (const [width, height] of [[320, 568], [375, 667], [667, 375], [393, 852], [852, 393], [820, 1180], [1180, 820]]) {
    await seite.setViewportSize({ width, height }); // die Lektion ist dabei offen, wie beim Drehen des Geräts
    await seite.waitForTimeout(350);
    for (let i = 0; i < 9; i++) {
      await gehe(seite, i);
      const wo = `${width}×${height}, Schritt ${i + 1}`;
      if (i < 8) {
        const { fehler, anzahl } = await pruefeNamen(seite);
        assert.ok(anzahl > 0, wo);
        assert.deepEqual(fehler, [], wo);
      }
      assert.deepEqual(await pruefeLage(seite), [], wo);
    }
  }
});

test("Tastatur: Pfeile, Escape, Quellen; Tasten der App ruhen", async (t) => {
  const { seite } = await oeffne(t, { breite: 1180, hoehe: 820 });
  await starte(seite);
  await seite.keyboard.press("ArrowRight");
  await seite.keyboard.press("ArrowRight");
  await seite.keyboard.press("ArrowLeft");
  assert.equal((await stand(seite)).ort, 1);
  await geladen(seite);
  const ebenen = await seite.evaluate(() => window.__atlas.ebenenAn());
  await seite.keyboard.press("4");
  assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), ebenen, "Ebenen-Taste wirkt nicht");
  const blatt = seite.locator("#physiologie");
  await blatt.getByRole("button", { name: "Quellen zu diesem Schritt" }).press("Enter");
  assert.deepEqual(await blatt.getByRole("link").evaluateAll((l) => l.map((a) => a.textContent)), ["Wikipedia: Muskelspindel", "Wikipedia: Patellarsehnenreflex"]);
  await seite.keyboard.press("Escape");
  assert.equal(await blatt.getByRole("link").count(), 0, "Escape schließt zuerst die Quellen");
  assert.equal((await stand(seite)).ort, 1);
  assert.match(await blatt.getByRole("img").getAttribute("aria-label"), /^Schema/);
  for (const name of ["Zurück", "Schritt noch einmal zeigen", "Von selbst weiterlaufen", "Weiter", "Lektion schließen"]) assert.equal(await blatt.getByRole("button", { name, exact: true }).count(), 1, name);
  await seite.keyboard.press("Escape");
  assert.equal(await stand(seite), null);
});

test("Bewegung: das Signal läuft und kommt an; Selbstlauf an und aus; Tippen ins Modell wählt nichts", async (t) => {
  const { seite } = await oeffne(t, { still: false });
  await starte(seite);
  await gehe(seite, 3);
  const synapse = () => seite.evaluate(() => Number(document.querySelector('[data-n="synapse"]').getAttribute("r")));
  assert.ok((await synapse()) < 17, "läuft erst los");
  await seite.waitForFunction(() => document.querySelector('[data-n="synapse"]').getAttribute("r") === "17", null, { timeout: 15_000 });
  const knopf = seite.locator("#physiologie").getByRole("button", { name: "Von selbst weiterlaufen" });
  await knopf.click();
  assert.equal((await stand(seite)).selbst, true);
  await seite.locator("#physiologie").getByRole("button", { name: "Selbstlauf anhalten" }).click();
  assert.equal((await stand(seite)).selbst, false);
  const vorher = await seite.evaluate(() => window.__atlas.weggenommen().length);
  await seite.mouse.dblclick(187, 120);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.equal(await seite.evaluate(() => window.__atlas.weggenommen().length), vorher);
  assert.equal((await stand(seite)).ort, 3);
});

test("Bewegung reduzieren: das Endbild steht sofort", async (t) => {
  const { seite } = await oeffne(t);
  await starte(seite);
  const winkel = await seite.evaluate(() => {
    window.__atlas.physiologie.gehe(5);
    return document.querySelector('[data-n="unter"]').getAttribute("transform");
  });
  assert.match(winkel, /^rotate\(-30 /);
});
