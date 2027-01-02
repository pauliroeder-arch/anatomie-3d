// Startbildschirm: drei Wege vor dem Modell, Haus-Knopf zurück; passt auf jede Bildschirmgröße.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";
import { LICHT } from "../app/js/einflug.js";
import { uebenZeile } from "../app/js/startseite.js";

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

async function oeffne(t, { breite = 393, hoehe = 852, link = null, start = true, vorher, ...rest } = {}) {
  const klein = Math.min(breite, hoehe) < 700;
  const o = await oeffneApp(browser, server.url, { breite, hoehe, willkommen: start, kontext: { hasTouch: true, isMobile: klein, reducedMotion: "reduce" }, ...rest,
    vorher: vorher ?? (link && ((s) => s.addInitScript((h) => location.hash || history.replaceState(null, "", h), link))) });
  t.after(() => o.kontext.close());
  await o.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return o;
}
const offen = (seite) => seite.evaluate(() => window.__atlas.startseite.offen());

test("Unter „Weiterlernen“ steht nur eine Zahl, und nur wenn etwas fällig ist", () => {
  assert.equal(uebenZeile(null), "");
  assert.equal(uebenZeile({ faellig: 0, hatDaten: false }), "");
  assert.equal(uebenZeile({ faellig: 0, hatDaten: true }), "");
  assert.equal(uebenZeile({ faellig: 1, hatDaten: true }), "1 fällig");
  assert.equal(uebenZeile({ faellig: 8, hatDaten: true }), "8 fällig");
});

for (const [breite, hoehe] of [[320, 568], [375, 667], [393, 852], [852, 393], [667, 375], [568, 320], [768, 1024], [1280, 800]]) {
  test(`Startbildschirm ${breite}×${hoehe}: alles ohne Scrollen da, nichts überlappt oder ist abgeschnitten`, { timeout: 100_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    assert.equal(await offen(seite), true);
    const messe = () => seite.evaluate(() =>
      [...document.querySelectorAll("#startseite-titel, #startseite-info, #startseite-wahl h3, .startseite-knopf, #startseite-neu")].map((e) => {
        const r = e.getBoundingClientRect();
        // Name und Zahl; ohne Fälliges ist das Zahlenfeld leer und nicht da
        const name = document.createRange();
        name.selectNodeContents(e.firstChild);
        const texte = e.matches(".startseite-knopf") ? [name, ...[...e.querySelectorAll("small")].filter((k) => k.textContent)].map((k) => k.getBoundingClientRect()) : [];
        return { name: e.id || e.tagName, knopf: e.tagName === "BUTTON", x: r.x, y: r.y, r: r.right, u: r.bottom, w: r.width, h: r.height,
          drin: texte.every((k) => k.top >= r.top + 2 && k.bottom <= r.bottom - 2 && k.left >= r.left + 8 && k.right <= r.right - 8) };
      }));
    const teile = await messe();
    assert.equal(teile.length, 6);
    for (const e of teile) {
      assert.ok(e.w > 0 && e.x >= 0 && e.y >= 0 && e.r <= breite && e.u <= hoehe, `${e.name} ragt hinaus: ${JSON.stringify(e)}`);
      if (e.knopf) assert.ok(e.w >= 44 && e.h >= 44, `${e.name} zu klein`);
      assert.ok(e.drin, `Text in ${e.name} abgeschnitten`);
    }
    for (const [i, a] of teile.entries()) for (const b of teile.slice(i + 1)) {
      assert.ok(!(a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.u - 0.5 && b.y < a.u - 0.5), `${a.name} überlappt ${b.name}`);
    }
    // Mit vielen Fälligen passt die Zahl darunter, ohne dass der Knopf wächst
    await seite.evaluate(() => (document.getElementById("startseite-ueben-zeile").textContent = "128 fällig"));
    for (const [i, e] of (await messe()).entries()) assert.ok(e.drin && Math.abs(e.h - teile[i].h) < 1 && e.u <= hoehe, `${e.name} mit Zahl: ${JSON.stringify(e)}`);
    assert.equal(await seite.evaluate(() => ["suche", "suche-knopf", "heute-chip", "ebenen", "haus-knopf"].filter((id) => document.getElementById(id).checkVisibility({ visibilityProperty: true })).join()), "", "vom Modell ist nichts zu sehen");
    const luecke = await seite.evaluate(() => { const [a, b] = [...document.querySelectorAll(".startseite-knopf")].map((k) => k.getBoundingClientRect()); return Math.max(b.left - a.right, b.top - a.bottom); });
    assert.ok(luecke >= 8, `die Knöpfe stehen einzeln: ${luecke}`);
    // Im Modell: Haus-Knopf groß genug, überlappt nichts in der Kopfzeile
    await seite.locator("#startseite-modell").click();
    assert.equal(await offen(seite), false);
    const kopf = await seite.evaluate(() => ["#haus-knopf", "#suche-knopf", "#suche", "#heute-chip", "#quellen-knopf", ".kopf h1"].map((s) => document.querySelector(s)).filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.offsetWidth > 2)
      .map((e) => { const r = e.getBoundingClientRect(); return { name: e.id || e.className || e.tagName, x: r.x, y: r.y, r: r.right, u: r.bottom, w: r.width, h: r.height }; }));
    assert.equal(kopf[0].name, "haus-knopf");
    assert.ok(kopf[0].w >= 44 && kopf[0].h >= 44);
    for (const e of kopf) assert.ok(e.x >= 0 && e.r <= breite, `${e.name} ragt hinaus`);
    for (const [i, a] of kopf.entries()) for (const b of kopf.slice(i + 1)) assert.ok(!(a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.u - 0.5 && b.y < a.u - 0.5), `${a.name} überlappt ${b.name}`);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Die drei Wege: Tipp aufs Modell, Üben, Erklärungen; Haus-Knopf führt zurück", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  assert.match(await seite.locator("#startseite-neu").innerText(), /DocCheck, Wikipedia.*ohne Gewähr/);
  await seite.locator("#startseite-erklaerungen").click();
  await seite.getByRole("dialog", { name: "Erklärungen", exact: true }).waitFor();
  assert.equal(await offen(seite), false);
  await seite.locator("#physio-zu").click();
  assert.equal(await offen(seite), true);
  assert.equal(await seite.locator("#startseite-neu").isVisible(), false, "der Hinweis steht nur beim ersten Mal da");
  await seite.locator("#startseite-ueben").click();
  await seite.locator("#heute").waitFor({ state: "visible" });
  assert.equal(await seite.locator("#heute-titel").innerText(), "Üben");
  assert.equal(await offen(seite), false);
  await seite.keyboard.press("Escape");
  await seite.locator("#heute").waitFor({ state: "hidden" });
  await seite.locator("#haus-knopf").click();
  await seite.keyboard.press("Escape");
  assert.equal(await offen(seite), false, "Escape führt ins Modell");
  // Das Skelett ist der Knopf: Kopf, Brustkorb und Hand, wo sie gerade stehen, dazu Tastatur und Vorlesehilfe
  for (const id of ["mandibula", "corpus-sterni", "ulna-r"]) {
    await seite.evaluate(() => window.__atlas.startseite.oeffne());
    await seite.waitForTimeout(500);
    const [x, y] = await seite.evaluate((s) => { const v = window.__atlas.viewer, p = v.bildschirmPosition(v.mitteVon(s)); return [p.x, p.y]; }, id);
    await seite.touchscreen.tap(x, y);
    assert.equal(await offen(seite), false, `Tipp auf ${id} öffnet das Modell`);
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "und wählt noch nichts aus");
  }
  await seite.evaluate(() => window.__atlas.startseite.oeffne());
  assert.equal(await seite.getByRole("button", { name: /Anatomiemodell öffnen/ }).evaluate((k) => k === document.activeElement), true);
  await seite.keyboard.press("Enter");
  assert.equal(await offen(seite), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Suche vom Startbildschirm: Das Feld steht mit Fokus da, ein Treffer führt zur Karte", { timeout: 100_000 }, async (t) => {
  for (const groesse of [{ breite: 393, hoehe: 852 }, { breite: 1194, hoehe: 834 }]) {
    const { seite, konsolenfehler } = await oeffne(t, groesse);
    const lage = await seite.evaluate(() => ["startseite-suche", "startseite-info"].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()));
    assert.ok(lage.every((r) => r.width >= 44 && r.height >= 44) && lage[0].right + 4 <= lage[1].left && lage[0].top === lage[1].top, JSON.stringify(lage));
    await seite.locator("#startseite-suche").click();
    await seite.waitForFunction(() => document.activeElement?.id === "suche");
    assert.equal(await offen(seite), false);
    await seite.keyboard.type("gluteus medius");
    await seite.keyboard.press("Enter");
    await seite.waitForFunction(() => window.__atlas.auswahl() === "gluteus-medius-r");
    assert.deepEqual(konsolenfehler, []);
  }
});

test("Filme noch unterwegs: die Knöpfe stehen schon richtig, ein früher Tipp auf „Erklärungen“ kommt an", { timeout: 60_000 }, async (t) => {
  let weiter;
  const halt = new Promise((r) => (weiter = r));
  const { seite, konsolenfehler } = await oeffne(t, { vorher: (s) => s.route("**/data/physiologie.json", async (r) => (await halt, r.continue())) });
  const lage = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const p = v.bildschirmPosition(v.box.max.clone());
    return [...[...document.querySelectorAll(".startseite-knopf")].map((k) => k.getBoundingClientRect().top), p.x, p.y].map(Math.round);
  });
  assert.equal(await seite.evaluate(() => Boolean(window.__atlas.physiologie)), false);
  const vorher = await lage();
  assert.equal(vorher.length, 4);
  await seite.locator("#startseite-erklaerungen").click();
  assert.equal(await seite.locator("#startseite-erklaerungen").getAttribute("aria-busy"), "true");
  assert.equal(await offen(seite), true);
  assert.deepEqual(await lage(), vorher);
  weiter();
  await seite.getByRole("dialog", { name: "Erklärungen", exact: true }).waitFor();
  assert.equal(await offen(seite), false);
  assert.deepEqual(konsolenfehler, []);
});

test("Ohne Filme kein leerer Bereich", { timeout: 60_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { vorher: (s) => s.route("**/data/physiologie.json", (r) => r.abort()) });
  while (!konsolenfehler.some((f) => f.includes("Erklärungen nicht geladen"))) await seite.waitForTimeout(100);
  assert.equal(await offen(seite), true);
  assert.equal(await seite.locator("#startseite-erklaerungen").isVisible(), false);
});

test("Haus und zurück: Karte und Blick sind wieder da; Übungen enden", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { start: false });
  assert.equal(await offen(seite), false);
  await seite.evaluate(() => window.__atlas.waehle("humerus-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(900);
  const kamera = () => seite.evaluate(() => JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Math.round(w * 100) / 100 : w)));
  const vorher = await kamera();
  await seite.evaluate(() => window.__atlas.startseite.oeffne());
  await seite.waitForTimeout(700);
  assert.notEqual(await kamera(), vorher, "der Startbildschirm hat seinen eigenen Ausschnitt");
  await seite.locator("#startseite-modell").click();
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "humerus-r");
  assert.equal(await kamera(), vorher);
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.evaluate(() => window.__atlas.werbinich.starte());
  assert.equal(await seite.evaluate(() => window.__atlas.werbinich.aktiv()), true);
  await seite.evaluate(() => window.__atlas.startseite.oeffne());
  assert.equal(await seite.evaluate(() => window.__atlas.werbinich.aktiv()), false);
  await seite.locator("#startseite-modell").click();
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.deepEqual(konsolenfehler, []);
});

test("Direktlink geht vor; ein Link ins Leere führt auf den Startbildschirm", { timeout: 100_000 }, async (t) => {
  const { seite } = await oeffne(t, { link: "#s=femur-r" });
  await seite.locator("#karte").waitFor({ state: "visible" });
  assert.equal(await offen(seite), false);
  const leer = await oeffne(t, { link: "#s=gibtsnicht" });
  await leer.seite.waitForFunction(() => window.__atlas.startseite.offen());
});

test("Gesten-Hilfe wartet auf den Startbildschirm; dahinter ist nichts mit der Tastatur erreichbar", { timeout: 100_000 }, async (t) => {
  const { seite } = await oeffne(t, { willkommen: { gestenNach: 50 } });
  await seite.waitForTimeout(600);
  assert.equal(await seite.locator("#gesten").isVisible(), false);
  const erreicht = new Set();
  for (let i = 0; i < 8; i += 1) {
    await seite.keyboard.press("Tab");
    erreicht.add(await seite.evaluate(() => (document.activeElement === document.body ? "body" : document.activeElement.closest("#startseite") ? "start" : document.activeElement.id || document.activeElement.tagName)));
  }
  assert.deepEqual([...erreicht].filter((w) => w !== "start" && w !== "body"), []);
  await seite.locator("#startseite-modell").click();
  await seite.locator("#gesten").waitFor({ state: "visible", timeout: 8000 });
});

// ----- Öffnen: jeder Weg mit eigener Bewegung (oeffnen.js) -----
const bewegt = { kontext: { hasTouch: true, isMobile: true, reducedMotion: "no-preference" } };
const BEIWERK = ".oeffnen-karte, .oeffnen-linie, .oeffnen-schild, body > .startseite:not(#startseite)";
const beiwerk = (seite) => seite.evaluate((s) => document.querySelectorAll(s).length, BEIWERK);
const blick = (seite) => seite.evaluate(() => {
  const { position: p, ziel: z } = window.__atlas.viewer.kameraZustand();
  return { abstand: Math.hypot(p[0] - z[0], p[1] - z[1], p[2] - z[2]), genau: [...p, ...z].map((w) => Math.round(w * 100) / 100).join() };
});

test("Anatomiemodell öffnen: Das Licht geht aus, dann fährt die Kamera ruhig heraus bis genau in die Startansicht", { timeout: 100_000 }, async (t) => {
  const still = await oeffne(t);
  const start = await blick(still.seite);
  await still.seite.locator("#startseite-modell").click();
  assert.equal(await beiwerk(still.seite), 0, "Bewegung reduzieren: nichts fliegt");
  const ziel = await blick(still.seite);
  const { seite, konsolenfehler } = await oeffne(t, bewegt);
  for (let i = 0; i < 100 && (await blick(seite)).genau !== start.genau; i++) await seite.waitForTimeout(100); // nach dem Laden fliegt die Kamera erst hierher
  assert.equal((await blick(seite)).genau, start.genau, "der Blick des Startbildschirms steht");
  const weg = await seite.evaluate(() => new Promise((fertig) => {
    const v = window.__atlas.viewer, beginn = performance.now(), punkte = [];
    let knopf = false;
    const schau = () => {
      const { position: p, ziel: z } = v.kameraZustand();
      punkte.push([performance.now() - beginn, Math.hypot(p[0] - z[0], p[1] - z[1], p[2] - z[2])]);
      knopf ||= document.getElementById("ansicht-zurueck").classList.contains("da");
      if (performance.now() - beginn < 2200) requestAnimationFrame(schau); else fertig({ punkte, knopf });
    };
    document.getElementById("startseite-modell").click();
    schau();
  }));
  for (const [i, [, abstand]] of weg.punkte.entries()) assert.ok(!i || abstand >= weg.punkte[i - 1][1] - 1e-6, "nur heraus, nie wieder hinein");
  const anteil = (ms) => (weg.punkte.findLast(([z]) => z <= ms)[1] - start.abstand) / (ziel.abstand - start.abstand);
  assert.ok(anteil(LICHT.fahrtAb * 1000 - 50) < 0.02, `im Dunkeln steht die Kamera: ${anteil(350)}`);
  assert.ok(anteil(1900) > 0.95, `und dann hin: ${anteil(1900)}`); // rechnerisch nach 1,02 s, hier ohne Grafikkarte später
  assert.equal(weg.knopf, false, "der Knopf zur Startansicht blitzt nicht auf");
  assert.equal((await blick(seite)).genau, ziel.genau);
  assert.equal(await beiwerk(seite), 0);
  assert.deepEqual(konsolenfehler, []);
});

test("Zoom: Ein zweiter Tipp überspringt ihn, statt mitten im Modell stehen zu bleiben", { timeout: 100_000 }, async (t) => {
  const still = await oeffne(t);
  await still.seite.locator("#startseite-modell").click();
  const ziel = await blick(still.seite);
  const { seite, konsolenfehler } = await oeffne(t, bewegt);
  const danach = await seite.evaluate(() => {
    document.getElementById("startseite-modell").click();
    const leinwand = document.querySelector("#ansicht canvas"), r = leinwand.getBoundingClientRect();
    const lage = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", isPrimary: true, clientX: r.x + r.width / 2, clientY: r.y + r.height * 0.4 }; // Lendenwirbelsäule
    leinwand.setPointerCapture = () => {};
    leinwand.dispatchEvent(new PointerEvent("pointerdown", lage));
    const { position: p, ziel: z } = window.__atlas.viewer.kameraZustand();
    leinwand.dispatchEvent(new PointerEvent("pointerup", lage));
    const beimSprung = window.__atlas.auswahl();
    leinwand.dispatchEvent(new PointerEvent("pointerdown", lage));
    leinwand.dispatchEvent(new PointerEvent("pointerup", lage));
    return { blick: [...p, ...z].map((w) => Math.round(w * 100) / 100).join(), beimSprung, dann: window.__atlas.auswahl() };
  });
  assert.equal(danach.blick, ziel.genau);
  assert.equal(danach.beimSprung, null, "unter dem Finger liegt nach dem Sprung etwas anderes: nichts auswählen");
  assert.ok(danach.dann, "der nächste Tipp wählt wieder aus");
  assert.equal(await beiwerk(seite), 0, "auch der Rest ist sofort weg");
  assert.deepEqual(konsolenfehler, []);
});

for (const [breite, hoehe] of [[393, 852], [852, 393], [375, 667]]) {
  test(`Üben ${breite}×${hoehe}: Die Übungen werden als Karten ausgeteilt und landen auf ihrem Platz`, { timeout: 100_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe, ...bewegt });
    await seite.evaluate(() => document.getElementById("startseite-ueben").click());
    const lage = await seite.evaluate(async () => {
      const karten = [...document.querySelectorAll(".oeffnen-karte")];
      const bild = karten.map((k) => ({ name: k.firstChild.textContent, x: k.style.left, y: k.style.top }));
      await new Promise((r) => setTimeout(r, 2200));
      const rahmen = document.getElementById("heute-inhalt").getBoundingClientRect();
      const zeilen = [...document.querySelectorAll(".heute-artenblock button")].filter((z) => { const r = z.getBoundingClientRect(); return r.top >= rahmen.top - 2 && r.bottom <= rahmen.bottom + 2; });
      return { bild, zeilen: zeilen.map((z) => { const r = z.getBoundingClientRect(); return { name: z.querySelector("strong").textContent, x: `${r.x}px`, y: `${r.y}px` }; }) };
    });
    assert.ok(lage.bild.length >= 2, "keine Karten");
    assert.deepEqual(lage.bild.map((k) => k.name), lage.zeilen.map((z) => z.name), "genau die sichtbaren Übungen");
    for (const [i, k] of lage.bild.entries()) assert.ok(Math.abs(parseFloat(k.x) - parseFloat(lage.zeilen[i].x)) < 2 && Math.abs(parseFloat(k.y) - parseFloat(lage.zeilen[i].y)) < 2, `${k.name}: ${JSON.stringify([k, lage.zeilen[i]])}`);
    assert.equal(await beiwerk(seite), 0, "danach ist alles aufgeräumt");
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Erklärungen: Herzschlag-Linie, dann die Liste; ein Tipp zwischendurch geht sofort", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, bewegt);
  await seite.waitForFunction(() => window.__atlas.physiologie);
  await seite.evaluate(() => document.getElementById("startseite-erklaerungen").click());
  await seite.waitForFunction(() => document.querySelector(".oeffnen-linie"));
  await seite.waitForTimeout(2000);
  assert.equal(await beiwerk(seite), 0);
  await seite.locator("#physio-zu").click();
  assert.equal(await offen(seite), true);
  // Noch während der Linie auf den ersten Film tippen: Er geht auf
  const punkt = await seite.evaluate(async () => {
    document.getElementById("startseite-erklaerungen").click();
    while (!document.querySelector(".oeffnen-linie")) await new Promise((r) => setTimeout(r, 10));
    const r = document.querySelector(".physio-liste button").getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await seite.touchscreen.tap(punkt.x, punkt.y);
  await seite.waitForFunction(() => document.getElementById("physiologie").dataset.phase !== "liste");
  assert.equal(await beiwerk(seite), 0);
  assert.deepEqual(konsolenfehler, []);
});
