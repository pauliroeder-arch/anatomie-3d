// Kopfleiste am Handy: Suche als Lupe (klappt über die Kopfzeile auf), Heute-Chip in der Kopfzeile, keine Überlappung.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp } from "./hilfen.mjs";

const BILDER = fileURLToPath(new URL("../docs/pruefung/pwa-kopf/", import.meta.url));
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

const GERAETE = {
  se: { breite: 375, hoehe: 667, handy: true },
  "iphone15-hoch": { breite: 393, hoehe: 852, handy: true },
  "iphone15-quer": { breite: 852, hoehe: 393, handy: true, quer: true },
  ipad: { breite: 768, hoehe: 1024, handy: false },
};

async function oeffne(t, g) {
  const o = await oeffneApp(browser, server.url, { breite: g.breite, hoehe: g.hoehe, skala: 2, kontext: { hasTouch: true, isMobile: g.breite < 700 } });
  t.after(() => o.kontext.close());
  await o.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return o.seite;
}
const kasten = (seite, sel) => seite.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, u: r.bottom, w: r.width, h: r.height }; });
const ueberlappt = (a, b) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.u - 0.5 && b.y < a.u - 0.5;

for (const [name, g] of Object.entries(GERAETE)) {
  test(`Kopfleiste ${name}: ${g.quer ? "Lupe und Heute-Chip eng rechts oben, keine Überlappung" : g.handy ? "Lupe statt Feld, Heute-Chip oben, keine Überlappung" : "Feld bleibt wie es war"}`, { timeout: 120_000 }, async (t) => {
    const seite = await oeffne(t, g);
    await seite.locator("#heute-chip").waitFor({ state: "visible" });
    const lupe = await seite.locator("#suche-knopf").isVisible();
    assert.equal(lupe, g.handy);
    assert.equal(await seite.locator("#suche").isVisible(), !g.handy);
    if (g.handy) {
      const ids = ["#haus-knopf", "#suche-knopf", "#heute-chip", "#quellen-knopf"];
      const k = {};
      for (const id of ids) k[id] = await kasten(seite, id);
      assert.ok(k["#suche-knopf"].w >= 44 && k["#suche-knopf"].h >= 44, "Lupe kleiner als 44 px");
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) assert.ok(!ueberlappt(k[ids[i]], k[ids[j]]), `${ids[i]} überlappt ${ids[j]}`);
      for (const id of ids) assert.ok(k[id].x >= 0 && k[id].r <= g.breite, `${id} ragt aus dem Bild`);
      // Hoch: Heute-Chip in der Kopfzeile (gleiche Höhe wie die Lupe), nicht darunter. Quer: darunter, alles am rechten Rand.
      if (g.quer) {
        assert.ok(k["#heute-chip"].y >= k["#suche-knopf"].u, "Chip unter den Knöpfen");
        assert.ok(Math.abs(k["#heute-chip"].r - k["#quellen-knopf"].r) < 1.5, "rechts bündig");
        assert.ok(Math.min(...ids.map((id) => k[id].x)) > g.breite * 0.7, "die Mitte bleibt fürs Modell frei");
      } else assert.ok(Math.abs(k["#heute-chip"].y + k["#heute-chip"].h / 2 - (k["#suche-knopf"].y + k["#suche-knopf"].h / 2)) < 4);
    }
    await seite.screenshot({ path: `${BILDER}${name}-zu.png` });
    if (!g.handy) return;

    // Lupe auf → Feld über die volle Breite (quer: so breit wie seine Liste), fokussiert; Vorschläge wie bisher.
    await seite.locator("#suche-knopf").click();
    assert.equal(await seite.evaluate(() => document.activeElement.id), "suche");
    await seite.waitForTimeout(400); // Auffaltanimation
    const feld = await kasten(seite, "#suche");
    assert.ok(feld.w >= (g.quer ? 410 : g.breite - 24), `Feld nur ${feld.w} px breit`);
    await seite.locator("#suche").fill("Femur");
    await seite.locator("#vorschlaege [role=option]").first().waitFor();
    await seite.screenshot({ path: `${BILDER}${name}-offen.png` });
    const liste = await kasten(seite, "#vorschlaege");
    assert.ok(liste.y >= feld.u && liste.u <= g.hoehe && Math.abs(liste.x - feld.x) < 1.5 && Math.abs(liste.r - feld.r) < 1.5, "Liste bündig unter dem Feld");
    const zu = await kasten(seite, "#suche-zu");
    assert.ok(Math.abs(zu.y + zu.h / 2 - (feld.y + feld.h / 2)) < 2, "✕ sitzt mittig im Feld");
    // Escape zu
    await seite.keyboard.press("Escape");
    await seite.waitForFunction(() => !document.body.classList.contains("suche-offen"));
    assert.equal(await seite.locator("#suche").isVisible(), false);
    assert.equal(await seite.locator("#suche").inputValue(), "");
    // ✕ zu
    await seite.locator("#suche-knopf").click();
    await seite.locator("#suche-zu").click();
    assert.equal(await seite.evaluate(() => document.body.classList.contains("suche-offen")), false);
    // Tipp daneben zu
    await seite.locator("#suche-knopf").click();
    await seite.mouse.click(g.breite * 0.35, g.hoehe / 2);
    assert.equal(await seite.evaluate(() => document.body.classList.contains("suche-offen")), false);
    // Kürzel
    await seite.keyboard.press("/");
    assert.equal(await seite.evaluate(() => document.body.classList.contains("suche-offen") && document.activeElement.id), "suche");
    await seite.keyboard.press("Escape");
    await seite.waitForFunction(() => !document.body.classList.contains("suche-offen"));
    await seite.keyboard.press("Control+k");
    assert.equal(await seite.evaluate(() => document.body.classList.contains("suche-offen") && document.activeElement.id), "suche");
    // Wahl eines Vorschlags klappt zu und wählt
    await seite.locator("#suche").fill("Femur");
    await seite.locator("#vorschlaege [role=option]").first().waitFor();
    await seite.locator("#suche").press("Enter");
    assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), "femur-r");
    assert.equal(await seite.evaluate(() => document.body.classList.contains("suche-offen")), false);
    // Zurück-Geste
    await seite.locator("#suche-knopf").click();
    assert.ok((await seite.evaluate(() => window.__atlas.rueckweg.offene())).includes("suche"));
    await seite.goBack();
    await seite.waitForFunction(() => !document.body.classList.contains("suche-offen"));
  });
}

test("Desktop 1280: Suchfeld und Heute-Chip wie bisher", { timeout: 120_000 }, async (t) => {
  const seite = await oeffne(t, { breite: 1280, hoehe: 800 });
  assert.equal(await seite.locator("#suche-knopf").isVisible(), false);
  assert.equal(await seite.locator("#suche").isVisible(), true);
  await seite.keyboard.press("/");
  assert.equal(await seite.evaluate(() => document.activeElement.id), "suche");
});
