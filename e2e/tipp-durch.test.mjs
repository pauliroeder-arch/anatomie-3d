// Ein Finger-Tipp ins Modell gehört nur dem Modell: Was er unter dem Finger öffnet (Griff, Schließen, Knöpfe der Karte),
// bekommt nicht auch noch das nachgereichte click-Ereignis desselben Tipps ab. Ein späterer zweiter Tipp
// zählt; ein schneller (unter 300 ms) ist ein Doppeltipp und nimmt die Struktur weg, auch wenn er auf der Karte aufsetzt.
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

const ID = "femur-r";

/** Fährt so nah an den Oberschenkelknochen, dass er unter der Fensterposition `ort` liegt (Blick von vorn). */
const legeUnter = (seite, ort) =>
  seite.evaluate(({ ort, ID }) => {
    const v = window.__atlas.viewer;
    const femur = v.objekte.get(ID);
    femur.geometry.computeBoundingBox();
    const box = femur.geometry.boundingBox.clone().applyMatrix4(femur.matrixWorld);
    const mitte = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2];
    for (let rechts = -0.12; rechts <= 0.12; rechts += 0.01) {
      v.fliegeZuAus({ mitte: [mitte[0] + rechts, mitte[1], mitte[2]], radius: 0.05 }, [0, 0, 1]);
      if (v.strahl(ort.x, ort.y)[0]?.id === ID) return true;
    }
    return false;
  }, { ort, ID });

async function oeffne(t, kontext) {
  const g = await oeffneApp(browser, server.url, { breite: 393, hoehe: 852, kontext });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}

/** Stelle, an der bei offener Karte `wahl` liegt; die Karte ist danach wieder zu und unter der Stelle liegt der Knochen. */
async function stelleUnter(seite, wahl) {
  await seite.evaluate((id) => window.__atlas.waehle(id, { fliegen: false }), ID);
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(500);
  const b = await seite.locator(`#karte ${wahl}`).first().boundingBox();
  const ort = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.locator("#karte").waitFor({ state: "hidden" });
  await seite.waitForTimeout(500);
  assert.equal(await legeUnter(seite, ort), true, `der Knochen liegt unter ${wahl}`);
  await seite.waitForTimeout(300);
  return ort;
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
    // Ein echter zweiter Tipp (kein Doppeltipp mehr: über 300 ms später) bedient das Element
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

/** Zwei Finger-Tipps mit `abstand` ms dazwischen. Direkt über CDP, ohne auf Bilder zu warten: So liegen die Zeitstempel richtig. */
async function zweiTipps(seite, ort, abstand) {
  const cdp = await seite.context().newCDPSession(seite);
  const zeit = Date.now() / 1000;
  const punkt = [{ x: Math.round(ort.x), y: Math.round(ort.y) }];
  const sende = (type, touchPoints, ms) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints, timestamp: zeit + ms / 1000 });
  await Promise.all([sende("touchStart", punkt, 0), sende("touchEnd", [], 40), sende("touchStart", punkt, 40 + abstand), sende("touchEnd", [], 80 + abstand)]);
}

for (const [name, breite, hoehe, wahl] of [["hoch", 393, 852, ".griff"], ["hoch", 393, 852, ".schliessen"], ["hoch", 393, 660, ".isolieren-knopf"], ["quer", 844, 390, ".isolieren-knopf"]]) {
  for (const abstand of [150, 250]) {
    test(`Handy ${name}: Doppeltipp (${abstand} ms) nimmt weg, auch wenn dort jetzt ${wahl} liegt`, { timeout: 120_000 }, async (t) => {
      const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: FINGER });
      t.after(() => g.kontext.close());
      const { seite, konsolenfehler } = g;
      await seite.evaluate(() => window.__atlas.bereit.then(() => true));
      const ort = await stelleUnter(seite, wahl);
      await zeichneAuf(seite);
      await zweiTipps(seite, ort, abstand);
      await seite.waitForFunction((id) => window.__atlas.weggenommen().includes(id), ID, { timeout: 5000 });
      await seite.waitForTimeout(400);
      t.diagnostic((await folge(seite)).join(" → "));
      assert.deepEqual(await seite.evaluate(() => window.__atlas.weggenommen()), [ID]);
      assert.equal(await seite.locator("#karte").isHidden(), true, "Karte zu");
      assert.equal(await seite.evaluate(() => window.__atlas.isoliert()), null, "der Knopf unter dem Finger hat nichts ausgelöst");
      await seite.locator("#weg-zurueck").tap();
      await seite.waitForFunction(() => window.__atlas.weggenommen().length === 0);
      assert.deepEqual(konsolenfehler, []);
    });
  }
}

test("Handy: Mit zwei Fingern zoomen und mit einem drehen geht weiter, beides wählt nichts", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, FINGER);
  const cdp = await seite.context().newCDPSession(seite);
  const sende = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const stand = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const p = v.kamera.position.clone().sub(v.steuerung.target);
    return { abstand: p.length(), winkel: Math.atan2(p.x, p.z) };
  });
  const a = await stand();
  await sende("touchStart", [{ x: 150, y: 300, id: 1 }, { x: 240, y: 300, id: 2 }]);
  for (let i = 1; i <= 6; i++) await sende("touchMove", [{ x: 150 - i * 10, y: 300, id: 1 }, { x: 240 + i * 10, y: 300, id: 2 }]);
  await sende("touchEnd", []);
  await seite.waitForTimeout(400);
  const b = await stand();
  assert.ok(b.abstand < a.abstand * 0.9, `näher: ${a.abstand} → ${b.abstand}`);
  await sende("touchStart", [{ x: 150, y: 300, id: 1 }]);
  for (let i = 1; i <= 6; i++) await sende("touchMove", [{ x: 150 + i * 15, y: 300, id: 1 }]);
  await sende("touchEnd", []);
  await seite.waitForTimeout(400);
  assert.ok(Math.abs((await stand()).winkel - b.winkel) > 0.1, "gedreht");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
});
