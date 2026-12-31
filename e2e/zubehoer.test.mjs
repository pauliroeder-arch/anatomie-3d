// Zubehör der Ebenen: Kapseln, Gefäße, Lymphknoten, Faszien und Haut als Glasknöpfe über ihrer Ebene im Dock.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneEbenenBlatt } from "./hilfen.mjs";

let server, browser;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)));
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await server?.stop(); });

const oeffne = async (t, breite, hoehe) => {
  const geraet = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: breite < 1000, hasTouch: true, reducedMotion: "reduce" } });
  t.after(() => geraet.kontext.close());
  await geraet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geraet;
};
const ebene = (seite, name, an) => seite.evaluate(([name, an]) => window.__atlas.zeigeEbene(name, an), [name, an]);
const knoepfe = (seite) => seite.locator("#zubehoer button:visible").allInnerTexts().then((liste) => liste.map((text) => text.trim()));

test("Zu sehen ist, was zur zuletzt eingeschalteten Ebene gehört, und alles, was an ist", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, 390, 844);
  assert.deepEqual(await knoepfe(seite), []);
  await ebene(seite, "nerven", true);
  assert.deepEqual(await knoepfe(seite), ["Gefäße", "Lymphe"]);
  await ebene(seite, "muskeln", true);
  assert.deepEqual(await knoepfe(seite), ["Faszien", "Haut"]);
  await ebene(seite, "muskeln", false);
  assert.deepEqual(await knoepfe(seite), ["Gefäße", "Lymphe"], "die Ebene davor ist wieder dran");
  await seite.locator("#gefaesse-chip").tap();
  await seite.waitForFunction(() => window.__atlas.gefaesse.netz());
  await ebene(seite, "nerven", false);
  assert.deepEqual(await knoepfe(seite), ["Gefäße"], "eingeschaltet bleibt es erreichbar");
  await seite.locator("#gefaesse-chip").tap();
  assert.deepEqual(await knoepfe(seite), []);
  await ebene(seite, "organe", true);
  assert.deepEqual(await knoepfe(seite), []);
  assert.deepEqual(konsolenfehler, []);
});

test("„Durchsicht“ zeigt nur noch Regler, Isolieren und Region; Kapseln, Gefäße, Lymphknoten, Faszien und Haut stehen im Blatt ihrer Ebene", async (t) => {
  const { seite } = await oeffne(t, 390, 844);
  const zeilen = () => seite.evaluate(() => ["huellen", "gefaesse", "lymphknoten", "faszien", "haut"].filter((n) => document.querySelector(`.blatt-${n}`).offsetHeight > 0));
  await ebene(seite, "muskeln", true);
  await seite.locator("#ebenen-knopf").tap();
  assert.deepEqual(await zeilen(), []);
  assert.equal(await seite.locator("#ebenen-blatt [data-region=alle]").isVisible(), true);
  assert.deepEqual(await knoepfe(seite), [], "das Blatt geht vor");
  await seite.locator("#ebenen-knopf").tap();
  for (const [name, soll] of [["baender", ["huellen"]], ["nerven", ["gefaesse", "lymphknoten"]], ["muskeln", ["faszien", "haut"]], ["knochen", []]]) {
    await oeffneEbenenBlatt(seite, name);
    assert.deepEqual(await zeilen(), soll, name);
    await seite.keyboard.press("Escape");
  }
  assert.equal(await seite.getByText("Weibliches Becken").count(), 0, "das übernimmt der Schalter ♂/♀");
});

test("Isoliert, Karte und Quiz: Die Knöpfe treten zurück", async (t) => {
  const { seite } = await oeffne(t, 390, 844);
  await ebene(seite, "muskeln", true);
  await seite.evaluate(() => window.__atlas.waehle("sartorius-r"));
  assert.deepEqual(await knoepfe(seite), []);
  await seite.evaluate(() => window.__atlas.waehle(null));
  assert.deepEqual(await knoepfe(seite), ["Faszien", "Haut"]);
  await seite.evaluate(() => window.__atlas.isoliereEbene("muskeln"));
  assert.deepEqual(await knoepfe(seite), []);
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.deepEqual(await knoepfe(seite), ["Faszien", "Haut"]);
});

for (const [name, breite, hoehe] of [["kleinstes iPhone", 320, 568], ["iPhone SE", 375, 667], ["iPhone", 390, 844], ["iPhone quer", 844, 390], ["iPad", 820, 1180], ["iPad quer", 1180, 820]]) {
  test(`${name}: alle Knöpfe groß genug, im Bild, frei, und sie bleiben beim Drehen des Modells stehen`, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, breite, hoehe);
    const lage = () => seite.evaluate(() => {
      const kasten = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { l: r.left, o: r.top, r: r.right, u: r.bottom } : null; };
      return {
        knoepfe: [...document.querySelectorAll("#zubehoer button")].map(kasten).filter(Boolean),
        andere: [document.getElementById("ansicht-zurueck"), document.querySelector(".koerper-wahl"), ...document.querySelectorAll(".dock-item")].map(kasten).filter(Boolean),
        legende: kasten(document.querySelector(".dock-leiste > .kapsel-legende")),
      };
    });
    const ruhe = () => seite.waitForTimeout(250); // ein gedrückter Knopf ist kurz kleiner
    const pruefe = ({ knoepfe, andere, legende }, anzahl) => {
      assert.equal(knoepfe.length, anzahl);
      const teile = [...knoepfe, ...(legende ? [legende] : [])];
      for (const k of teile) assert.ok(k.l >= 0 && k.o >= 0 && k.r <= breite && k.u <= hoehe, `im Bild: ${JSON.stringify(k)}`);
      for (const k of knoepfe) assert.ok(k.u - k.o >= 43.5 && k.r - k.l >= 43.5, `groß genug: ${JSON.stringify(k)}`);
      for (const [i, a] of teile.entries())
        for (const b of [...teile.slice(i + 1), ...andere])
          assert.ok(a.r <= b.l + 0.5 || b.r <= a.l + 0.5 || a.u <= b.o + 0.5 || b.u <= a.o + 0.5, `überlappt: ${JSON.stringify([a, b])}`);
    };
    await ebene(seite, "nerven", true);
    await seite.locator("#gefaesse-chip").tap();
    await seite.waitForFunction(() => window.__atlas.gefaesse.netz());
    await ebene(seite, "muskeln", true);
    await ruhe();
    const vorher = await lage();
    pruefe(vorher, 3);
    if (breite < 700) assert.equal(new Set(vorher.knoepfe.map((k) => k.o)).size, 1, "eine Reihe");
    await seite.evaluate(() => { const v = window.__atlas.viewer; v.kamera.position.x += 3; v.zeichneBald(); });
    await seite.locator("#ansicht-zurueck").waitFor({ state: "visible" });
    const nachher = await lage();
    pruefe(nachher, 3);
    assert.deepEqual(nachher.knoepfe, vorher.knoepfe, "kein Sprung, wenn „Ansicht zurücksetzen“ dazukommt");
    await ebene(seite, "baender", true);
    await seite.locator("#huellen-chip").tap();
    await ruhe();
    pruefe(await lage(), 2);
    await seite.evaluate(() => { for (const n of ["faszien", "haut"]) document.getElementById(`${n}-an`).click(); });
    await seite.waitForFunction(() => window.__atlas.faszien.netz() && window.__atlas.tasten.haut()?.sichtbar());
    pruefe(await lage(), 4);
    // Lymphknoten statt der Gefäße: Neben Faszien und Haut bleibt es am Handy bei einer Reihe
    await seite.evaluate(() => { for (const n of ["gefaesse", "faszien", "haut", "huellen", "lymphknoten"]) document.getElementById(`${n}-an`).click(); });
    await seite.waitForFunction(() => window.__atlas.lymphknoten.netz());
    await ebene(seite, "baender", false);
    await ruhe();
    const lymphe = await lage();
    pruefe(lymphe, 3);
    if (breite < 700) assert.equal(new Set(lymphe.knoepfe.map((k) => k.o)).size, 1, "eine Reihe mit „Lymphe“");
    assert.deepEqual(konsolenfehler, []);
  });
}
