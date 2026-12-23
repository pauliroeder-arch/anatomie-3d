// Ein Finger-Tipp ins Modell gehört nur dem Modell: Was er unter dem Finger öffnet (Griff, Schließen, Knöpfe der Karte),
// bekommt nicht auch noch das nachgereichte click-Ereignis desselben Tipps ab. Ein echter zweiter Tipp zählt sofort.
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

const FINGER = { isMobile: true, hasTouch: true, reducedMotion: "reduce" };

/** Ganz nah an das untere Ende des Oberschenkelknochens; `rechts` schiebt ihn im Bild nach rechts (Meter). */
const fliege = (seite, rechts) =>
  seite.evaluate((rechts) => {
    const v = window.__atlas.viewer;
    const femur = v.objekte.get("femur-r");
    femur.geometry.computeBoundingBox();
    const box = femur.geometry.boundingBox.clone().applyMatrix4(femur.matrixWorld);
    v.fliegeZuAus({ mitte: [(box.min.x + box.max.x) / 2 - rechts, box.min.y + 0.03, (box.min.z + box.max.z) / 2], radius: 0.02 }, [0, 0, 1]);
  }, rechts);

async function oeffne(t, kontext) {
  const g = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, kontext });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await fliege(g.seite, 0);
  await g.seite.waitForTimeout(500);
  return g;
}

/** Stelle, an der nach einem Tipp genau dort `wahl` (in der Karte) liegt: öffnet die Karte einmal zum Messen und schließt sie. */
async function stelleUnter(seite, wahl) {
  let ort = { x: 196, y: 480 };
  let id = null;
  const unter = () => seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id ?? null, ort);
  let rechts = 0;
  for (let i = 0; i < 5; i += 1) {
    let neu = await unter();
    while (!neu && rechts < 0.1) { // nichts unter der Stelle: den Knochen dorthin schieben
      await fliege(seite, (rechts += 0.01));
      await seite.waitForTimeout(300);
      neu = await unter();
    }
    assert.ok(neu, `Struktur unter ${JSON.stringify(ort)}, zuletzt ${id}`);
    if (neu === id) return { ...ort, id };
    id = neu;
    await seite.evaluate((i) => window.__atlas.waehle(i, { fliegen: false }), id);
    await seite.locator("#karte").waitFor({ state: "visible" });
    await seite.waitForTimeout(500);
    const b = await seite.locator(`#karte ${wahl}`).first().boundingBox();
    ort = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    await seite.evaluate(() => window.__atlas.waehle(null));
    await seite.locator("#karte").waitFor({ state: "hidden" });
    await seite.waitForTimeout(500);
  }
  assert.fail(`keine feste Stelle unter ${wahl}`);
}

/** Zeichnet auf, welches Element welches Ereignis bekommt. */
const zeichneAuf = (seite) =>
  seite.evaluate(() => {
    window.__folge = [];
    for (const art of ["pointerdown", "pointerup", "touchend", "mousedown", "click"]) {
      window.addEventListener(art, (e) => window.__folge.push(`${art}: ${e.target.closest?.("#karte") ? "Karte" : e.target.tagName}`), true);
    }
  });
const folge = (seite) => seite.evaluate(() => window.__folge.splice(0));

for (const wahl of [".griff", ".schliessen"]) {
  test(`Handy: Der Tipp, der die Karte öffnet, löst ${wahl} unter dem Finger nicht aus; der zweite Tipp schon`, { timeout: 120_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, FINGER);
    const ort = await stelleUnter(seite, wahl);
    await zeichneAuf(seite);
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.waitForTimeout(700);
    const ereignisse = await folge(seite);
    t.diagnostic(ereignisse.join(" → "));
    assert.ok(ereignisse.includes("pointerup: CANVAS"), "der Tipp ging ins Modell");
    assert.deepEqual(ereignisse.filter((e) => e.endsWith("Karte")), [], "die Karte bekommt von diesem Tipp nichts ab");
    const karte = seite.locator("#karte");
    assert.equal(await karte.isVisible(), true, "Karte bleibt offen");
    assert.equal(await karte.evaluate((k) => k.classList.contains("voll")), false, "Karte bleibt halb");
    // Neu öffnen und sofort (ohne Pause) ein echter zweiter Tipp auf das Element
    await seite.evaluate(() => window.__atlas.waehle(null));
    await karte.waitFor({ state: "hidden" });
    await seite.waitForTimeout(500);
    await seite.touchscreen.tap(ort.x, ort.y);
    await seite.touchscreen.tap(ort.x, ort.y);
    if (wahl === ".griff") await seite.waitForFunction(() => document.getElementById("karte").classList.contains("voll"), null, { timeout: 5000 });
    else await karte.waitFor({ state: "hidden", timeout: 5000 });
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Maus im schmalen Fenster: Der Klick, der die Karte öffnet, löst den Griff nicht aus", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { reducedMotion: "reduce" });
  const ort = await stelleUnter(seite, ".griff");
  await zeichneAuf(seite);
  await seite.mouse.click(ort.x, ort.y);
  await seite.waitForTimeout(700);
  t.diagnostic((await folge(seite)).join(" → "));
  assert.equal(await seite.locator("#karte").isVisible(), true);
  assert.equal(await seite.locator("#karte").evaluate((k) => k.classList.contains("voll")), false);
});

test("Handy: Ein Tipp ins Modell nimmt einem Textfeld weiter den Fokus (Bildschirmtastatur geht zu)", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, FINGER);
  // Eigenes Feld: Das Suchfeld schließt schon beim Aufsetzen des Fingers.
  await seite.evaluate(() => {
    const feld = document.createElement("input");
    feld.id = "probe-feld";
    feld.style.cssText = "position:fixed;top:0;left:0;z-index:99";
    document.body.append(feld);
    feld.focus();
  });
  assert.equal(await seite.evaluate(() => document.activeElement.id), "probe-feld");
  await seite.touchscreen.tap(196, 300);
  await seite.waitForTimeout(400);
  assert.notEqual(await seite.evaluate(() => document.activeElement.id), "probe-feld");
});
