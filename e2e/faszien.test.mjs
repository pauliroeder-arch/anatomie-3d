// Faszien und Septen: Schalter im Blatt „Durchsicht“ (aus), Laden erst bei Bedarf, Tippen, Karte, Suche, Direktlink, Übungen ohne Faszien.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche, oeffneEbenenBlatt } from "./hilfen.mjs";

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server, browser, geraet, seite;
let ausfall = false; // der Server liefert faszien.glb nicht
const anfragen = [];
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), {
    eingriff: (pfad, antwort) => {
      anfragen.push(pfad);
      if (pfad !== "/models/faszien.glb" || !ausfall) return false;
      antwort.writeHead(503).end();
      return true;
    },
  });
  browser = await chromium.launch();
  geraet = await oeffneApp(browser, server.url, HANDY);
  seite = geraet.seite;
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
});
after(async () => { await browser?.close(); await server?.stop(); });

const wirdZuSehen = (soll, s = seite) =>
  s.waitForFunction((soll) => Boolean(window.__atlas.faszien.netz()?.gruppe.visible) === soll, soll, { timeout: 10_000 });
const auswahl = (s = seite) => s.evaluate(() => window.__atlas.auswahl());
/** Freier Punkt im Bild, an dem diese Faszie vorn liegt. */
const punktAuf = (id, s = seite) => s.evaluate((id) => {
  const { viewer, faszien } = window.__atlas;
  const r = viewer.renderer.domElement.getBoundingClientRect();
  for (let y = r.top + 80; y < r.bottom - 120; y += 5)
    for (let x = r.left + r.width * 0.15; x < r.left + r.width * 0.85; x += 4) {
      const t = faszien.netz().trefferBei(x, y);
      if (t?.id !== id || !document.elementFromPoint(x, y)?.closest("#ansicht")) continue;
      const k = viewer.strahl(x, y)[0];
      if (!k || t.abstand < k.abstand) return { x, y };
    }
  return null;
}, id);

test("Knopf „Faszien“ über den Muskeln, aus; Schalter in deren Blatt; Suchdaten da, Modell nicht geladen", async () => {
  assert.equal(await seite.locator("#faszien-chip").isVisible(), false, "ohne Muskeln kein Knopf");
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  assert.equal(await seite.locator("#faszien-chip").getAttribute("aria-pressed"), "false");
  assert.equal((await seite.locator("#faszien-chip").innerText()).trim(), "Faszien");
  await oeffneEbenenBlatt(seite, "muskeln");
  assert.equal(await seite.locator("#faszien-an").isVisible(), true);
  assert.equal(await seite.locator("#faszien-an").isChecked(), false);
  assert.equal((await seite.locator(".blatt-faszien label").innerText()).trim(), "Faszien");
  await seite.keyboard.press("Escape");
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Oberschenkelfaszie");
  assert.match(await seite.locator("#vorschlaege [role=option]").first().innerText(), /Fascia lata/);
  await seite.locator("#suche").fill("");
  assert.equal(anfragen.filter((p) => p.endsWith("faszien.glb")).length, 0, "das Modell lädt erst bei Bedarf");
});

test("Ladefehler: Schalter wieder aus, Hinweis; der nächste Versuch gelingt", async () => {
  ausfall = true;
  await seite.evaluate(() => document.getElementById("faszien-an").click());
  await seite.waitForFunction(() => /Faszien konnten nicht geladen werden/.test(document.getElementById("hinweis").textContent));
  assert.equal(await seite.locator("#faszien-an").isChecked(), false);
  assert.equal(geraet.konsolenfehler.length, 2, "nur der nachgestellte Ausfall: Netz und Meldung der App");
  geraet.konsolenfehler.length = 0;
  ausfall = false;
  await seite.locator("#faszien-chip").tap();
  await seite.waitForFunction(() => window.__atlas.faszien.netz());
  await wirdZuSehen(true);
  assert.equal(await seite.locator("#faszien-an").isChecked(), true);
  assert.equal(await seite.locator("#faszien-chip").getAttribute("aria-pressed"), "true");
});

test("Beide Seiten: ein Tipp auf die Fascia lata öffnet ihre Karte mit Quellen; ihr Septum ist ein Sprung weiter", async () => {
  for (const id of ["fascia-lata-l", "fascia-lata-r"]) {
    await seite.evaluate(() => window.__atlas.waehle(null));
    const ort = await punktAuf(id);
    assert.ok(ort, `${id} liegt irgendwo frei`);
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.waitForFunction((id) => window.__atlas.auswahl() === id, id);
  }
  assert.equal(await seite.locator("#karte h2").textContent(), "Fascia lata");
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Faszie");
  assert.ok((await seite.locator('#karte a[href^="https://flexikon.doccheck.com/"]').count()) > 0);
  await seite.evaluate(() => { for (const k of document.querySelectorAll("#karte .mehr-knopf")) k.click(); });
  await seite.locator('#karte .eintrag[data-typ="faszie"]', { hasText: "femoris laterale" }).first().click();
  assert.equal(await auswahl(), "septum-intermusculare-femoris-laterale-r");
  assert.equal(await seite.locator("#karte").getAttribute("data-art"), "Muskelseptum");
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.faszien.auswahl()), null, "ein Knochen löst die Faszie ab");
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Gefäße und Faszien zusammen: Auswahl wechselt, beide bleiben zu sehen; jeder Schalter gilt nur für sich", async () => {
  await seite.evaluate(() => window.__atlas.gefaesse.setze(true));
  await seite.evaluate(() => window.__atlas.waehle("fascia-cruris-r"));
  await seite.evaluate(() => window.__atlas.waehle("a-femoralis-r"));
  assert.equal(await auswahl(), "a-femoralis-r");
  assert.equal(await seite.evaluate(() => window.__atlas.faszien.auswahl()), null);
  await seite.evaluate(() => window.__atlas.waehle("fascia-cruris-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.gefaesse.auswahl()), null);
  assert.equal(await seite.locator("#karte h2").textContent(), "Fascia cruris");
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz().gruppe.visible && window.__atlas.faszien.netz().gruppe.visible);
  await seite.evaluate(() => { window.__atlas.waehle(null); return window.__atlas.gefaesse.setze(false); });
  await seite.waitForFunction(() => !window.__atlas.gefaesse.netz().gruppe.visible && window.__atlas.faszien.netz().gruppe.visible);
});

test("Regionsfilter: nur die Faszien der Region; ein Treffer von außerhalb holt „Alle“ zurück", async () => {
  const dreiecke = () => seite.evaluate(() => window.__atlas.faszien.netz().gruppe.children[0].geometry.index.count / 3);
  const alle = await dreiecke();
  await seite.evaluate(() => { window.__atlas.waehle("fascia-brachii-r"); window.__atlas.setzeRegion("untere"); });
  assert.equal(await auswahl(), null);
  const bein = await dreiecke();
  assert.ok(bein > 0 && bein < alle);
  await seite.evaluate(() => window.__atlas.waehle("fascia-brachii-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await dreiecke(), alle);
  await seite.evaluate(() => window.__atlas.waehle(null));
});

test("Isolieren, „Nur diese Ebene“, Quiz und mündliche Prüfung: Faszien weg und nicht in der Suche, danach wieder da", async () => {
  const sucht = () => seite.evaluate(() => {
    const feld = document.getElementById("suche");
    feld.focus(); feld.value = "Fascia cruris"; feld.dispatchEvent(new Event("input", { bubbles: true }));
    const texte = [...document.querySelectorAll("#vorschlaege [role=option]")].map((o) => o.textContent);
    feld.value = ""; feld.dispatchEvent(new Event("input", { bubbles: true })); feld.blur();
    return texte.some((x) => /Fascia cruris/.test(x));
  });
  assert.equal(await sucht(), true);
  await seite.evaluate(async () => { window.__atlas.waehle("femur-r"); await window.__atlas.isoliere(); });
  await wirdZuSehen(false);
  await seite.evaluate(() => window.__atlas.allesZeigen());
  await wirdZuSehen(true);
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await seite.waitForFunction(() => window.__atlas.quiz.an());
  await wirdZuSehen(false);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("fascia-lata-r")), false);
  assert.equal(await sucht(), false);
  await seite.evaluate(() => window.__atlas.setzeQuiz(true));
  await wirdZuSehen(true);
  await seite.evaluate(() => window.__atlas.pruefung.oeffne());
  await seite.locator("#pruefung-start").click();
  await seite.waitForFunction(() => window.__atlas.pruefung.laeuft());
  await wirdZuSehen(false);
  assert.equal(await sucht(), false);
  assert.equal(await seite.evaluate(() => window.__atlas.waehle("fascia-lata-r")), false);
  await seite.evaluate(() => window.__atlas.pruefung.schliesse());
  await wirdZuSehen(true);
  await seite.evaluate(async () => { window.__atlas.waehle(null); for (const [e, an] of Object.entries(window.__atlas.ebenenAn())) if (an && e !== "knochen") await window.__atlas.zeigeEbene(e, false); });
  assert.equal(await seite.locator("#faszien-an").isChecked(), false);
  await wirdZuSehen(false);
  assert.deepEqual(geraet.konsolenfehler, []);
});

test("Direktlink auf ein Septum öffnet Karte und Ebene; quer passt das Blatt mit allen Schaltern", { timeout: 120_000 }, async (t) => {
  const g = await oeffneApp(browser, server.url, { ...HANDY, breite: 852, hoehe: 393 });
  t.after(() => g.kontext.close());
  const s = g.seite;
  await s.goto("about:blank");
  await s.goto(`${server.url}#s=septum-intermusculare-cruris-anterius-l`);
  await s.evaluate(() => window.__atlas.bereit.then(() => true));
  assert.equal(await s.locator("#karte h2").textContent(), "Septum intermusculare cruris anterius");
  await wirdZuSehen(true, s);
  assert.equal(await s.locator("#faszien-an").isChecked(), true);
  await s.evaluate(() => window.__atlas.waehle(null));
  await s.locator("#faszien-chip").tap(); // auch ohne Muskeln zu sehen: Was an ist, lässt sich ausschalten
  await wirdZuSehen(false, s);
  assert.deepEqual(g.konsolenfehler, []);
});
