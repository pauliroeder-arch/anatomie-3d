import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten, nah } from "./hilfen.mjs";
import { MODELL } from "../app/js/modell.js";

let browser;
let server;
before(async () => {
  server = await starteServer(fileURLToPath(new URL("../app/", import.meta.url)), { blobs: { [MODELL.url]: MODELL.datei } });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.stop();
});

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, optionen);
  t.after(() => geoeffnet.kontext.close());
  return geoeffnet;
}
const bereit = (seite) => seite.evaluate(() => window.__atlas.bereit.then(() => true));

test("zeigt Modell", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t);
  await bereit(seite);
  const bild = await bildAuswerten(seite);
  assert.ok(bild.anteil > 0.02, `nur ${(bild.anteil * 100).toFixed(2)} % der Pixel zeigen das Modell`);
  assert.ok(Math.abs(bild.mitteX - 0.5) < 0.2 && Math.abs(bild.mitteY - 0.5) < 0.2, "Modell liegt nicht mittig");
  assert.ok(nah(bild.ecke, bild.grund), `Ecke ${bild.ecke} ist nicht der Seitenhintergrund ${bild.grund}`);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Hintergrund folgt dem Farbschema", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await seite.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  assert.ok(nah((await bildAuswerten(seite)).ecke, [15, 18, 23]), "data-theme=dark");
  await seite.evaluate(() => (document.documentElement.dataset.theme = "light"));
  assert.ok(nah((await bildAuswerten(seite)).ecke, [255, 255, 255]), "data-theme=light");
  await seite.evaluate(() => delete document.documentElement.dataset.theme);
  await seite.emulateMedia({ colorScheme: "dark" });
  await seite.evaluate(() => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(weiter))));
  assert.ok(nah((await bildAuswerten(seite)).ecke, [15, 18, 23]), "prefers-color-scheme: dark");
});

test("Ladefortschritt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: async (s) => {
      await s.addInitScript(() => {
        window.__ladetexte = [];
        new MutationObserver(() => {
          const text = document.getElementById("lage")?.textContent;
          if (text && window.__ladetexte.at(-1) !== text) window.__ladetexte.push(text);
        }).observe(document, { subtree: true, childList: true, characterData: true });
      });
      await s.route("**/_blob/**", async (route) => {
        await new Promise((weiter) => setTimeout(weiter, 1000));
        await route.continue();
      });
    },
  });
  const lage = seite.locator("#lage");
  await lage.filter({ hasText: "MB" }).waitFor({ state: "visible", timeout: 900 });
  await bereit(seite);
  const texte = await seite.evaluate(() => window.__ladetexte);
  assert.ok(
    texte.some((text) => /^Modell wird geladen … \d+,\d von 2,7 MB$/.test(text)),
    `kein Fortschritt „… von 2,7 MB“ in ${JSON.stringify(texte)}`,
  );
  assert.equal(await lage.isVisible(), false);
});

test("Modell fehlt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: (s) => s.route("**/_blob/**", (route) => route.fulfill({ status: 404, body: "fehlt" })),
  });
  await bereit(seite);
  const meldung = seite.getByText("Das Modell konnte nicht geladen werden.");
  const knopf = seite.getByRole("button", { name: "Neu laden" });
  assert.ok(await meldung.isVisible());
  assert.ok(await knopf.isVisible());
  const suchfeld = seite.locator("#suche");
  await suchfeld.click();
  await seite.keyboard.type("Femur");
  assert.equal(await suchfeld.inputValue(), "Femur");
  await Promise.all([seite.waitForEvent("load"), knopf.click()]);
  await bereit(seite);
  assert.ok(await meldung.isVisible(), "nach „Neu laden“ erscheint die Meldung wieder");
});

test("kein seitliches Scrollen", { timeout: 120_000 }, async (t) => {
  for (const breite of [360, 400, 700]) {
    const { seite } = await oeffne(t, { breite, hoehe: 740 });
    await bereit(seite);
    const { scroll, sicht } = await seite.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      sicht: document.documentElement.clientWidth,
    }));
    assert.ok(scroll <= sicht, `${breite} px: scrollWidth ${scroll} > clientWidth ${sicht}`);
  }
});

test("Aufteilung: Laptop Spalte rechts, Handy Suche oben", { timeout: 120_000 }, async (t) => {
  const laptop = (await oeffne(t, { breite: 1280, hoehe: 800 })).seite;
  await bereit(laptop);
  const spalte = await laptop.locator("#spalte").boundingBox();
  const modell = await laptop.locator("#ansicht").boundingBox();
  assert.equal(Math.round(spalte.width), 360);
  assert.equal(Math.round(spalte.x + spalte.width), 1280);
  assert.equal(Math.round(modell.x), 0);
  assert.equal(Math.round(modell.width), 1280 - 360);

  const handy = (await oeffne(t, { breite: 360, hoehe: 740 })).seite;
  await bereit(handy);
  const suche = await handy.locator("#suche").boundingBox();
  const ansicht = await handy.locator("#ansicht").boundingBox();
  assert.ok(suche.y + suche.height <= ansicht.y, "Suche liegt über dem Modell");
  assert.ok(ansicht.height >= 740 * 0.6, `Modell nur ${ansicht.height} px hoch`);
});
