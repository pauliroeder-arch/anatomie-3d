// Mit der Gelenkkapsel verwachsene Bänder: violett, solange die Kapseln zu sehen sind; Verweise auf den Karten; Legende.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneEbenenBlatt } from "./hilfen.mjs";
import { KAPSELBAND } from "../app/js/kapselband.js";

const BAND = 0xd9d5cb;
let server, browser, geraet, seite;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, {
    breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" },
    vorher: (s) => s.addInitScript(() => (localStorage.setItem("atlas.gesten.gesehen", "1"), localStorage.setItem("atlas.gesten.gedreht", "1"))),
  });
  seite = geraet.seite;
  await seite.evaluate(async () => { await window.__atlas.bereit; await window.__atlas.zeigeEbene("baender", true); });
  await seite.waitForFunction(() => window.__atlas.quiz && window.__atlas.faelle && window.__atlas.pruefung);
});
after(async () => { await browser?.close(); await server?.stop(); });

const farbe = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).material.color.getHex(), id);
const huellen = (an) => seite.evaluate((an) => window.__atlas.zeigeHuellen(an), an);
const INNENBAND = "lig-collaterale-tibiale-r";

test("Schalter aus: alle Bänder in der Bandfarbe; an: nur die verwachsenen violett", async () => {
  assert.equal(await farbe(INNENBAND), BAND);
  await huellen(true);
  assert.equal(await farbe(INNENBAND), KAPSELBAND);
  assert.equal(await farbe("lig-iliofemorale-l"), KAPSELBAND);
  assert.equal(await farbe("lig-deltoideum-r"), KAPSELBAND, "auch ohne Kapsel im Modell");
  for (const id of ["lig-collaterale-fibulare-r", "lig-cruciatum-anterius-r"]) assert.equal(await farbe(id), BAND, id);
  await huellen(false);
  assert.equal(await farbe(INNENBAND), BAND);
});

test("Kapsel gewählt bei ausgeschaltetem Schalter: ihre Bänder sind violett und bleiben deutlich, andere nicht", async () => {
  await seite.evaluate(() => window.__atlas.waehle("capsula-genus-r", { fliegen: false }));
  assert.equal(await farbe(INNENBAND), KAPSELBAND);
  assert.equal(await farbe("lig-iliofemorale-r"), BAND);
  const deckkraft = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).material.opacity, id);
  assert.equal(await deckkraft(INNENBAND), 1);
  assert.ok((await deckkraft("lig-collaterale-fibulare-r")) < 0.5);
  await seite.evaluate(() => window.__atlas.waehle(null));
  assert.equal(await farbe(INNENBAND), BAND);
});

test("Auswahlfarbe geht vor", async () => {
  await huellen(true);
  await seite.evaluate((id) => window.__atlas.waehle(id, { fliegen: false, glimm: true }), INNENBAND);
  assert.equal(await farbe(INNENBAND), BAND);
  await seite.evaluate(() => window.__atlas.waehle(null));
  assert.equal(await farbe(INNENBAND), KAPSELBAND);
});

test("In Quiz, Prüfung, Fall und beim Zeigen ruht die Farbe und kommt danach wieder", async () => {
  await huellen(true);
  const uebungen = {
    Quiz: [() => seite.evaluate(() => window.__atlas.quiz.setzeAn(true)), () => seite.evaluate(() => window.__atlas.quiz.setzeAn(false))],
    Zeigen: [() => seite.evaluate(() => window.__atlas.huellenRuhen("zeigen", true)), () => seite.evaluate(() => window.__atlas.huellenRuhen("zeigen", false))],
    Prüfung: [async () => {
      await seite.evaluate(() => window.__atlas.pruefung.oeffne({ fokus: "femur-r" }));
      await seite.locator("#pruefung-start").click();
      await seite.locator("#pruefung-frage").waitFor();
    }, () => seite.evaluate(() => window.__atlas.pruefung.schliesse())],
    Fall: [async () => {
      await seite.evaluate(() => window.__atlas.faelle.oeffne({ direkt: true }));
      await seite.locator("#faelle[data-phase=frage]").waitFor();
    }, () => seite.evaluate(() => window.__atlas.faelle.schliesse())],
  };
  for (const [name, [auf, zu]] of Object.entries(uebungen)) {
    assert.equal(await farbe(INNENBAND), KAPSELBAND, `vor ${name}`);
    await auf();
    assert.equal(await farbe(INNENBAND), BAND, `in ${name}`);
    await zu();
    await seite.waitForFunction(() => window.__atlas.ebenenAn().baender);
    assert.equal(await farbe(INNENBAND), KAPSELBAND, `nach ${name}`);
  }
  await huellen(false);
});

test("Karten: vom Innenband zur Kapsel und von dort zurück zu ihren Bändern", async () => {
  await seite.evaluate((id) => window.__atlas.waehle(id), INNENBAND);
  const karte = seite.locator("#karte");
  await karte.waitFor();
  assert.match(await karte.innerText(), /Kapsel:?\s*hinten fest mit der Kapsel und dem Innenmeniskus verwachsen/);
  await karte.getByRole("button", { name: /Capsula articularis \(Art\. genus\)/ }).click();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "capsula-genus-r");
  assert.match(await karte.innerText(), /Verstärkt durch/i);
  await karte.getByRole("button", { name: /Lig\. collaterale tibiale/ }).click();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), INNENBAND);
  await seite.evaluate(() => { window.__atlas.schliesseKarte?.(); window.__atlas.waehle(null); });
});

test("Legende nur bei eingeschaltetem Schalter, ganz im Bild und frei: iPhone und iPad, hoch und quer", async () => {
  const pille = seite.locator(".dock-leiste > .kapsel-legende");
  const blatt = seite.locator(".blatt-huellen .kapsel-legende");
  for (const [width, height] of [[390, 844], [320, 568], [844, 390], [820, 1180], [1180, 820]]) {
    await seite.setViewportSize({ width, height });
    await huellen(false);
    assert.equal(await pille.isVisible(), false);
    await huellen(true);
    await pille.waitFor({ state: "visible" });
    const p = await pille.boundingBox();
    const c = await seite.locator("#huellen-chip").boundingBox();
    const maße = JSON.stringify({ width, height, p, c });
    assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.width <= width && p.y + p.height <= height, maße);
    assert.ok(p.x >= c.x + c.width || p.y >= c.y + c.height || p.y + p.height <= c.y, `neben dem Chip: ${maße}`);
    const hilfe = (an) => seite.evaluate((an) => { const g = document.getElementById("gesten"); g.hidden = !an; g.classList.toggle("da", an); }, an);
    await hilfe(true);
    const g = await seite.locator("#gesten").boundingBox();
    const ueberdeckt = p.x < g.x + g.width && g.x < p.x + p.width && p.y < g.y + g.height && g.y < p.y + p.height;
    assert.ok(!ueberdeckt || !(await pille.isVisible()), `Bedienhilfe und Legende übereinander: ${maße} ${JSON.stringify(g)}`);
    await hilfe(false);
    await oeffneEbenenBlatt(seite, "baender");
    await blatt.waitFor({ state: "visible" });
    assert.equal(await blatt.innerText().then((t) => t.replace(/\s+/g, " ").trim()), "Kapsel Kapselbänder übrige Bänder");
    assert.equal(await pille.isVisible(), false, "bei offenem Blatt steht sie dort");
    await huellen(false);
    assert.equal(await blatt.isVisible(), false);
    await seite.keyboard.press("Escape");
    await seite.locator("#ebenen-blatt").waitFor({ state: "hidden" });
  }
  assert.deepEqual(geraet.konsolenfehler, []);
});
