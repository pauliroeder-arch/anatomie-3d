// Weibliches Becken: Einstieg über Suche und Schalter, Wechsel zum männlichen bei gleicher Kamera, sauberes Ende.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } };
let server, browser, geraet, seite;
let ausfall = false;
const anfragen = [];
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), {
    eingriff: (pfad, antwort) => {
      anfragen.push(pfad);
      if (pfad !== "/models/weiblich.glb" || !ausfall) return false;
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

const knopf = (name) => seite.locator(".becken-wahl button", { hasText: name });
/** Kamera auf Mikrometer genau (darunter rundet der Rechner). */
const kamera = () => seite.evaluate(() => JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Math.round(w * 1e6) : w)));
/** Sichtbare Netze des Körpers und des weiblichen Beckens. */
const zuSehen = () => seite.evaluate(() => new Promise((fertig) => {
  const { viewer, weiblich } = window.__atlas;
  viewer.zeichneBald();
  requestAnimationFrame(() => requestAnimationFrame(() => fertig({
    koerper: [...viewer.objekte].filter(([, n]) => n.visible && viewer.ebenen.get(n.userData.ebene)?.visible).map(([id]) => id).sort(),
    frau: Boolean(weiblich.netz()?.gruppe.visible),
  })));
}));
const oeffne = async () => {
  await seite.evaluate(() => window.__atlas.weiblich.setze(true));
  await seite.waitForSelector(".becken-wahl");
};
const istZu = async (grund) => {
  await seite.waitForFunction(() => !window.__atlas.weiblich.aktiv(), null, { timeout: 5000 });
  assert.equal(await seite.locator(".becken-wahl").count(), 0, grund);
  const { koerper, frau } = await zuSehen();
  assert.equal(frau, false, grund);
  assert.ok(koerper.length > 100, `${grund}: der Körper ist wieder da`);
};

test("Ladefehler: Hinweis, der Körper bleibt; der nächste Versuch gelingt", async () => {
  assert.ok(!anfragen.includes("/models/weiblich.glb"), "lädt erst bei Bedarf");
  ausfall = true;
  assert.equal(await seite.evaluate(() => window.__atlas.weiblich.setze(true)), false);
  assert.match(await seite.locator("#hinweis").innerText(), /weibliche Becken konnte nicht geladen werden/);
  await istZu("Ausfall");
  assert.equal(await seite.locator("#weiblich-an").isChecked(), false);
  geraet.konsolenfehler.length = 0;
  ausfall = false;
});

test("Suche „Uterus“: Karte mit Quelle, nur das weibliche Becken ist zu sehen", async () => {
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Uterus");
  await seite.locator("#vorschlaege [role=option]").first().tap();
  await seite.waitForSelector(".becken-wahl");
  assert.match(await seite.locator("#karte").innerText(), /Uterus[\s\S]*Gebärmutter/);
  assert.deepEqual(await zuSehen(), { koerper: [], frau: true });
});

test("„Männlich“: gleiche Kamera, nur das männliche Becken; „Weiblich“ führt zurück", async () => {
  await seite.evaluate(() => window.__atlas.waehle(null));
  const vorher = await kamera();
  await knopf("Männlich").tap();
  assert.equal(await kamera(), vorher);
  assert.deepEqual(await zuSehen(), { koerper: ["os-coccygis", "os-coxae-l", "os-coxae-r", "os-sacrum"], frau: false });
  assert.equal(await knopf("Männlich").getAttribute("aria-pressed"), "true");
  await seite.evaluate(() => window.__atlas.waehle("os-sacrum", { fliegen: false }));
  assert.equal(await seite.locator(".becken-wahl").count(), 1, "ein Knochen des männlichen Beckens gehört dazu");
  await knopf("Weiblich").tap();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.deepEqual(await zuSehen(), { koerper: [], frau: true });
});

test("Antippen öffnet die Karte des Teils; das Fadenkreuz bleibt beim Becken", async () => {
  await seite.evaluate(() => window.__atlas.viewer.setzeAnsichtZurueck());
  const heim = await kamera();
  const ort = await seite.evaluate(() => {
    const { viewer, weiblich } = window.__atlas;
    const r = viewer.renderer.domElement.getBoundingClientRect();
    for (let y = r.top + 160; y < r.bottom - 160; y += 4)
      for (let x = r.left + 20; x < r.right - 20; x += 4)
        if (weiblich.netz().trefferBei(x, y)?.id === "weiblich-os-sacrum" && document.elementFromPoint(x, y)?.closest("#ansicht")) return { x, y };
    return null;
  });
  assert.ok(ort, "Kreuzbein im Bild");
  await seite.touchscreen.tap(ort.x, ort.y);
  await seite.waitForFunction(() => window.__atlas.auswahl() === "weiblich-os-sacrum");
  await seite.evaluate(() => { window.__atlas.waehle(null); window.__atlas.viewer.setzeAnsichtZurueck(); });
  assert.equal(await kamera(), heim);
});

test("✕: vorige Ansicht samt Kamera; der Schalter im Blatt ist aus", async () => {
  await seite.evaluate(() => window.__atlas.weiblich.setze(false));
  await istZu("aus");
  await seite.evaluate(() => window.__atlas.viewer.setzeAnsichtZurueck());
  const vorher = [await kamera(), (await zuSehen()).koerper];
  await oeffne();
  await seite.locator(".becken-wahl button[aria-label^='Zurück']").tap();
  await istZu("✕");
  assert.deepEqual([await kamera(), (await zuSehen()).koerper], vorher);
  assert.equal(await seite.locator("#weiblich-an").isChecked(), false);
});

test("Endet von selbst: andere Auswahl, Ebene, Region, Quiz", async () => {
  const wege = {
    "andere Auswahl": () => window.__atlas.waehle("femur-r"),
    Gefäß: () => window.__atlas.waehle("a-femoralis-r"),
    Ebene: () => document.querySelector('#ebenen [data-ebene="baender"]').click(),
    Region: () => window.__atlas.setzeRegion("untere"),
    Quiz: () => document.getElementById("quiz-an").click(),
  };
  for (const [name, weg] of Object.entries(wege)) {
    await seite.evaluate(() => { window.__atlas.setzeRegion("alle"); window.__atlas.waehle(null); });
    await oeffne();
    await seite.evaluate(weg);
    await istZu(name);
  }
  assert.deepEqual(geraet.konsolenfehler, []);
});

test("Leiste liegt frei: hochkant, klein, quer und iPad, mit und ohne Karte", async () => {
  for (const [breite, hoehe] of [[393, 852], [320, 568], [667, 375], [852, 393], [1180, 820]]) {
    const g = await oeffneApp(browser, server.url, { ...HANDY, breite, hoehe });
    await g.seite.evaluate(() => window.__atlas.bereit.then(() => window.__atlas.weiblich.setze(true)));
    for (const id of [null, "weiblich-uterus"]) {
      await g.seite.evaluate((id) => window.__atlas.waehle(id), id);
      await g.seite.waitForTimeout(300);
      const verdeckt = await g.seite.evaluate(() => [...document.querySelectorAll(".becken-wahl button")].filter((k) => {
        const r = k.getBoundingClientRect();
        return [r.left + 6, r.right - 6].some((x) => document.elementFromPoint(x, r.top + r.height / 2) !== k);
      }).map((k) => k.textContent));
      assert.deepEqual(verdeckt, [], `${breite}×${hoehe}, ${id ?? "ohne Karte"}`);
    }
    await g.seite.context().close();
  }
});
