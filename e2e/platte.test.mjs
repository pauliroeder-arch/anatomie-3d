// iPad quer und Computer: Die Glasplatte rechts ist nur so hoch wie ihr Inhalt, das 3D-Bild läuft ohne Naht darunter durch.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, raten } from "./hilfen.mjs";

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

const RAND = 16;
for (const [breite, hoehe] of [[1194, 834], [1280, 720]]) {
  test(`${breite}×${hoehe}: Platte so hoch wie ihr Inhalt, Bild über die ganze Breite, Modell frei daneben`, { timeout: 150_000 }, async (t) => {
    const { seite, kontext } = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { reducedMotion: "reduce" } });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    const kasten = (id) => seite.locator(`#${id}`).evaluate((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, o: r.top, u: r.bottom, h: r.height }; });
    /** Platte `id` liegt rechts oben und endet im Bild; unter dem letzten sichtbaren Kind bleibt höchstens `luft` px frei. */
    const passt = async (id, wo, luft = 40) => {
      const p = await kasten(id);
      assert.ok(p.o === RAND && p.r === breite - RAND && p.u <= hoehe - RAND + 1, `${wo}: ${JSON.stringify(p)}`);
      const ende = await seite.locator(`#${id}`).evaluate((e) => Math.max(...[...e.querySelectorAll("*")].filter((k) => !k.children.length && k.checkVisibility() && !k.closest(".nur-vorlesen")).map((k) => k.getBoundingClientRect().bottom)));
      assert.ok(p.u - ende <= luft, `${wo}: ${Math.round(p.u - ende)} px leer`);
      return p;
    };

    // Ohne Auswahl: nur die Kopfzeile; das Bild füllt das Fenster, der Körper steht mittig im freien Teil
    const leer = await passt("spalte", "ohne Auswahl");
    assert.ok(leer.h < 160, `Kopf allein: ${leer.h} px`);
    const bild = await kasten("ansicht");
    assert.deepEqual([bild.l, bild.r, bild.o, bild.u], [0, breite, 0, hoehe], "keine Naht neben der Platte");
    const mitte = await seite.evaluate(() => { const v = window.__atlas.viewer; return v.bildschirmPosition(v.rahmenVonObjekten(["os-sacrum"]).mitte).x; });
    assert.ok(Math.abs(mitte - leer.l / 2) < 20, `Körper bei x = ${mitte}, freier Teil bis ${leer.l}`);

    // Karte: so hoch wie der Text, mit „mehr“ rollt sie innerhalb des Bildes; der Knochen liegt frei daneben
    await seite.evaluate(() => window.__atlas.waehle("femur-r"));
    const karte = await passt("spalte", "Femur");
    assert.ok(karte.h > leer.h + 100);
    const knochen = await seite.evaluate(() => { const v = window.__atlas.viewer; return v.liegtFrei(v.rahmenVonObjekten(["femur-r"]), { rand: 0 }); });
    assert.equal(knochen, true, "Femur ganz im freien Teil");
    await seite.evaluate(() => window.__atlas.waehle("patella-r"));
    await seite.locator("#karte .mehr-knopf").first().click();
    const lang = await kasten("spalte");
    assert.equal(lang.u, hoehe - RAND, "lange Karte: höchstens bis zum unteren Rand");
    assert.ok(await seite.locator("#karte").evaluate((k) => k.scrollHeight > k.clientHeight), "der Rest rollt");
    await seite.evaluate(() => window.__atlas.waehle(null));

    // „Üben“ mit seinen Seiten, Erklärungen
    for (const s of ["start", "modell", "spiele", "stand"]) {
      await seite.evaluate((s) => window.__atlas.heute.oeffne({ seite: s }), s);
      await seite.locator(`#heute.da[data-seite="${s}"]`).waitFor();
      await passt("heute", s);
    }
    await seite.evaluate(() => window.__atlas.heute.schliesse());

    // Abfrage: Von der Frage zur Auflösung und weiter bleibt der untere Rand stehen
    await raten(seite);
    await seite.evaluate(() => window.__atlas.quiz.starteRunde({ schluessel: ["knochen:Femur", "knochen:Tibia"] }));
    const hoehen = [];
    for (let i = 0; i < 2; i++) {
      await seite.locator('#karte[data-quiz="frage"]').waitFor();
      hoehen.push((await kasten("spalte")).h);
      await seite.locator("#karte").getByRole("button", { name: "Weiß ich nicht" }).click();
      await seite.locator('#karte[data-quiz="wertung"]').waitFor();
      hoehen.push((await kasten("spalte")).h);
      await seite.locator("#karte").getByRole("button", { name: "Weiter", exact: true }).click();
    }
    assert.ok(Math.max(...hoehen) < hoehe - 2 * RAND, `nicht bis unten: ${hoehen}`);
    assert.ok(Math.max(...hoehen) - Math.min(...hoehen) <= 24, `springt: ${hoehen}`);
  });
}

test("iPad quer: Was unter die Platte rutscht, zeigt daneben keinen halben Namen", { timeout: 90_000 }, async (t) => {
  const { seite, kontext } = await oeffneApp(browser, server.url, { breite: 1194, hoehe: 834, kontext: { reducedMotion: "reduce" } });
  t.after(() => kontext.close());
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  const ort = (wahl) => seite.locator(wahl).last().evaluate((e) => (e.matches(".schild") ? +document.querySelector(".schildlinie circle").getAttribute("cx") : new DOMMatrix(e.style.transform).e));
  for (const [id, wahl] of [["n-ulnaris-l", ".engstelle-marker"], ["trochanter-major", ".schild"]]) {
    await seite.evaluate((i) => window.__atlas.waehle(i), id);
    await seite.locator(wahl).last().waitFor({ state: "visible" });
    const weg = 940 - (await ort(wahl)); // mit der rechten Taste das Modell so weit nach rechts, dass der Punkt mitten unter der Platte liegt
    await seite.mouse.move(60, 300);
    await seite.mouse.down({ button: "right" });
    await seite.mouse.move(60 + weg, 300, { steps: 8 });
    await seite.mouse.up({ button: "right" });
    await seite.waitForFunction((w) => !document.querySelectorAll(w)[document.querySelectorAll(w).length - 1].checkVisibility({ visibilityProperty: true }), wahl, { timeout: 8000 });
    const x = await seite.evaluate((i) => window.__atlas.bildschirmPosition(i)?.x, id);
    assert.ok(x < 1194, `${id} bei ${x}: noch im Bild, nur verdeckt`);
  }
});
