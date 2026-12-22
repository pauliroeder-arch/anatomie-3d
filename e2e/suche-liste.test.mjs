// Lange Trefferliste am Handy: „Kapsel“ zeigt alle Gelenkkapseln, die Liste rollt mit dem Finger und endet über der Bildschirmtastatur.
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

/** Ersatz für `window.visualViewport`: `window.__tastatur(px)` verkleinert die sichtbare Höhe wie die iOS-Tastatur. */
const tastaturErsatz = (seite) =>
  seite.addInitScript(() => {
    const vv = new EventTarget();
    let tastatur = 0;
    Object.defineProperties(vv, {
      width: { get: () => window.innerWidth }, height: { get: () => window.innerHeight - tastatur },
      offsetTop: { value: 0 }, offsetLeft: { value: 0 }, scale: { value: 1 },
    });
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
    window.__tastatur = (px) => { tastatur = px; vv.dispatchEvent(new Event("resize")); };
  });

const GERAETE = {
  "iPhone SE": { breite: 375, hoehe: 548, tastatur: 260 }, // Safari: Fenster ohne Adressleiste
  "iPhone 15": { breite: 393, hoehe: 659, tastatur: 336 },
  "iPhone 15 quer": { breite: 734, hoehe: 340, tastatur: 180 },
};

for (const [name, g] of Object.entries(GERAETE)) {
  test(`${name}: alle Kapseln sind mit dem Finger erreichbar, auch bei offener Tastatur`, { timeout: 120_000 }, async (t) => {
    const { kontext, seite, konsolenfehler } = await oeffneApp(browser, server.url, {
      breite: g.breite, hoehe: g.hoehe, skala: 2, vorher: tastaturErsatz, kontext: { hasTouch: true, isMobile: true },
    });
    t.after(() => kontext.close());
    await seite.evaluate(() => window.__atlas.bereit.then(() => true));
    if (await seite.locator("#suche-knopf").isVisible()) await seite.locator("#suche-knopf").click();
    else await seite.locator("#suche").click();
    await seite.evaluate((px) => window.__tastatur(px), g.tastatur);
    await seite.waitForFunction(() => document.body.classList.contains("tastatur"));
    await seite.locator("#suche").fill("Kapsel");
    const liste = seite.locator("#vorschlaege");
    await liste.locator("[role=option]").first().waitFor({ state: "visible" });
    await seite.waitForTimeout(500); // Auffaltanimation
    assert.equal(await liste.locator("[role=option]").count(), 26);
    const feld = await seite.locator("#suche").evaluate((e) => e.getBoundingClientRect().top);
    assert.ok(feld >= 0, `Suchfeld ragt oben aus dem Bild (${feld} px)`);
    const k = await liste.evaluate((e) => { const r = e.getBoundingClientRect(); return { oben: r.top, unten: r.bottom, h: e.clientHeight, ganz: e.scrollHeight }; });
    assert.ok(k.unten <= g.hoehe - g.tastatur, `Liste endet bei ${k.unten}, die Tastatur beginnt bei ${g.hoehe - g.tastatur}`);
    assert.ok(k.h >= 72, `Liste nur ${k.h} px hoch`);
    assert.ok(k.ganz > k.h, "Liste rollt");

    // Echte Wischbewegungen (Touch) bis ans Ende; das Suchfeld behält den Fokus, die Liste bleibt offen.
    const cdp = await kontext.newCDPSession(seite);
    const x = await liste.evaluate((e) => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2; });
    const wische = async (von, bis) => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: von }] });
      for (let i = 1; i <= 6; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: von + ((bis - von) * i) / 6 }] });
        await seite.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const rest = () => liste.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop);
    for (let i = 0; i < 60 && (await rest()) >= 2; i++) await wische(k.unten - 8, k.oben + 8);
    await seite.waitForTimeout(400); // Nachrollen
    const letzte = liste.locator("[role=option]").last();
    const l = await letzte.evaluate((e) => { const r = e.getBoundingClientRect(); return { oben: r.top, unten: r.bottom }; });
    assert.ok(l.unten <= k.unten + 1 && l.oben >= k.oben, `letzter Treffer ist sichtbar: ${JSON.stringify({ l, k })}`);
    assert.equal(await seite.evaluate(() => document.activeElement.id), "suche");

    // Neue Eingabe: die Liste beginnt wieder oben.
    await seite.locator("#suche").fill("Schleimbeutel");
    await seite.waitForFunction(() => document.querySelectorAll("#vorschlaege [role=option]").length > 40);
    assert.equal(await liste.evaluate((e) => e.scrollTop), 0);

    // Ein Tipp auf den letzten Treffer wählt ihn.
    await seite.locator("#suche").fill("Kapsel");
    await letzte.scrollIntoViewIfNeeded();
    await letzte.tap();
    assert.match(await seite.evaluate(() => window.__atlas.auswahl()), /^capsulae?-/);
    assert.deepEqual(konsolenfehler, []);
  });
}
