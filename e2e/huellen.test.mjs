// Gelenkkapseln und Sehnenscheiden: beim Start aus, eigener Schalter im Ebenen-Blatt, gewählt immer zu sehen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

let server, browser, geraet, seite;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  seite = geraet.seite;
  await seite.evaluate(async () => { await window.__atlas.bereit; await window.__atlas.zeigeEbene("baender", true); });
});
after(async () => { await browser?.close(); await server?.stop(); });

const zuSehen = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).visible, id);

test("Beim Start sind Kapseln und Sehnenscheiden aus, Bänder und Schleimbeutel an", async () => {
  assert.equal(await zuSehen("capsula-genus-r"), false);
  assert.equal(await zuSehen("vagina-communis-flexorum-r"), false);
  assert.equal(await zuSehen("bursa-subacromialis-r"), true);
  assert.equal(await zuSehen("lig-cruciatum-anterius-r"), true);
});

test("Eine gewählte Kapsel ist zu sehen, nur sie, und verschwindet danach wieder", async () => {
  await seite.evaluate(() => window.__atlas.waehle("capsula-genus-r", { fliegen: true }));
  assert.equal(await zuSehen("capsula-genus-r"), true);
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => window.__atlas.isoliere());
  assert.equal(await zuSehen("capsula-genus-r"), true);
  await seite.evaluate(() => { window.__atlas.allesZeigen(); window.__atlas.waehle(null); });
  assert.equal(await zuSehen("capsula-genus-r"), false);
});

test("Weggenommene Kapsel bei ausgeschaltetem Schalter: „Zurück“ zeigt sie wieder (gewählt), „Alle“ nur ohne andere Auswahl", async () => {
  const nimmWeg = (id) => seite.evaluate((id) => {
    const a = window.__atlas;
    a.waehle(id, { fliegen: false });
    a.viewer.nimmWeg(id); // wie der Doppeltipp: weg, und ihre Karte schließt
    a.waehle(null);
  }, id);
  const tippe = async (knopf) => {
    await seite.locator(knopf).click();
    await seite.waitForFunction(() => window.__atlas.weggenommen().length === 0);
  };
  await nimmWeg("capsula-genus-r");
  assert.equal(await zuSehen("capsula-genus-r"), false);
  await tippe("#weg-zurueck");
  assert.equal(await zuSehen("capsula-genus-r"), true, "„Zurück“ muss zeigen, was es zurückholt");
  await nimmWeg("capsula-genus-r");
  await tippe("#weg-alle");
  assert.equal(await zuSehen("capsula-genus-r"), true);
  // Ist inzwischen etwas anderes gewählt, behält „Alle“ diese Auswahl; die Kapsel folgt wieder dem Schalter.
  await nimmWeg("capsula-genus-r");
  await seite.evaluate(() => {
    window.__atlas.waehle("lig-cruciatum-anterius-r", { fliegen: false, karte: false });
  });
  await tippe("#weg-alle");
  assert.equal(await zuSehen("capsula-genus-r"), false);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl?.() ?? null), "lig-cruciatum-anterius-r");
  await seite.evaluate(() => window.__atlas.waehle(null));
  assert.equal(await zuSehen("capsula-genus-r"), false);
});

test("Der Schalter zeigt alle Hüllen und nimmt sie wieder weg; die isolierte Bandebene folgt ihm", async () => {
  const schalte = (an) => seite.evaluate((an) => { const s = document.getElementById("huellen-an"); if (s.checked !== an) s.click(); }, an);
  await schalte(true);
  assert.equal(await zuSehen("capsula-coxae-r"), true);
  await schalte(false);
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => window.__atlas.isoliereEbene("baender"));
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  assert.equal(await zuSehen("lig-cruciatum-anterius-r"), true);
  await schalte(true);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("capsula-coxae-r").visible);
  await schalte(false);
  await seite.waitForFunction(() => !window.__atlas.viewer.objekte.get("capsula-coxae-r").visible);
  await seite.evaluate(() => window.__atlas.allesZeigen());
});

test("Bandebene isoliert, dann eine Kapsel gewählt: sie ist zu sehen", async () => {
  await seite.evaluate(async () => { await window.__atlas.isoliereEbene("baender"); window.__atlas.waehle("capsula-genus-r"); });
  assert.equal(await zuSehen("capsula-genus-r"), true);
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.allesZeigen(); });
});

test("Im Quiz und beim Zeigen treten eingeschaltete Hüllen zurück und kommen danach wieder", async () => {
  await seite.evaluate(() => window.__atlas.zeigeHuellen(true));
  assert.equal(await zuSehen("capsula-genus-r"), true);
  await seite.evaluate(() => window.__atlas.quiz.setzeAn(true));
  assert.equal(await zuSehen("capsula-genus-r"), false);
  assert.equal(await seite.evaluate(() => document.getElementById("huellen-an").checked), true);
  await seite.evaluate(() => window.__atlas.quiz.setzeAn(false));
  assert.equal(await zuSehen("capsula-genus-r"), true);
  await seite.evaluate(() => { window.__atlas.huellenRuhen("a", true); window.__atlas.huellenRuhen("b", true); window.__atlas.huellenRuhen("a", false); });
  assert.equal(await zuSehen("capsula-genus-r"), false);
  await seite.evaluate(() => window.__atlas.huellenRuhen("b", false));
  assert.equal(await zuSehen("capsula-genus-r"), true);
});

test("Nach Fall, Prüfung, Tasten und Quiz stehen die Kapseln wieder wie vorher (an wie aus)", { timeout: 120_000 }, async () => {
  const stand = () => seite.evaluate(() => [window.__atlas.ebenenAn().baender, document.getElementById("huellen-an").checked]);
  const uebungen = {
    Fall: [async () => {
      await seite.evaluate(() => window.__atlas.faelle.oeffne({ direkt: true }));
      await seite.locator("#faelle[data-phase=frage]").waitFor();
      // viele Fälle schalten die Bänder selbst aus; hier unabhängig vom gezogenen Fall
      await seite.evaluate(() => window.__atlas.zeigeEbene("baender", false));
    }, () => seite.evaluate(() => window.__atlas.faelle.schliesse())],
    Prüfung: [async () => {
      await seite.evaluate(() => window.__atlas.pruefung.oeffne({ fokus: "femur-r" }));
      await seite.locator("#pruefung-start").click();
      await seite.locator("#pruefung-frage").waitFor();
      await seite.evaluate(() => window.__atlas.zeigeEbene("baender", false));
    }, () => seite.evaluate(() => window.__atlas.pruefung.schliesse())],
    Tasten: [async () => {
      await seite.evaluate(() => window.__atlas.tasten.starte());
      await seite.waitForFunction(() => !document.getElementById("karte").hidden);
    }, () => seite.evaluate(() => window.__atlas.tasten.beende())],
    Quiz: [() => seite.evaluate(() => window.__atlas.quiz.setzeAn(true)), () => seite.evaluate(() => window.__atlas.quiz.setzeAn(false))],
  };
  for (const an of [true, false]) {
    await seite.evaluate((an) => window.__atlas.zeigeHuellen(an), an);
    for (const [name, [auf, zu]] of Object.entries(uebungen)) {
      await auf();
      await zu();
      await seite.waitForFunction(() => window.__atlas.ebenenAn().baender);
      assert.deepEqual(await stand(), [true, an], `nach ${name}`);
      assert.equal(await zuSehen("capsula-genus-r"), an, `nach ${name}`);
    }
  }
  await seite.evaluate(() => window.__atlas.zeigeHuellen(true));
});

test("Bänder aus: auch der Schalter der Hüllen steht auf aus", async () => {
  await seite.evaluate(() => window.__atlas.zeigeEbene("baender", false));
  assert.equal(await seite.evaluate(() => document.getElementById("huellen-an").checked), false);
  await seite.evaluate(() => window.__atlas.zeigeEbene("baender", true));
  assert.equal(await zuSehen("capsula-genus-r"), false);
});

test("Chip „Kapseln“: nur bei eingeschalteten Bändern zu sehen, schaltet mit einem Tipp, groß genug und frei", async () => {
  await seite.evaluate(async () => { const a = window.__atlas; a.schliesseKarte?.(); a.zeigeHuellen(false); await a.zeigeEbene("baender", false); });
  const chip = seite.locator("#huellen-chip");
  await seite.locator("#karte").waitFor({ state: "hidden" });
  assert.equal(await chip.isVisible(), false);
  await seite.evaluate(() => window.__atlas.zeigeEbene("baender", true));
  await chip.waitFor({ state: "visible" });
  const k = await chip.boundingBox();
  assert.ok(k.height >= 44 && k.x >= 0 && k.x + k.width <= 390, JSON.stringify(k));
  await chip.tap();
  assert.equal(await zuSehen("capsula-coxae-r"), true);
  assert.equal(await chip.getAttribute("aria-pressed"), "true");
  assert.equal(await seite.locator("#huellen-an").isChecked(), true);
  await chip.tap();
  assert.equal(await zuSehen("capsula-coxae-r"), false);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await chip.isVisible(), false, "eine offene Karte geht vor");
});
