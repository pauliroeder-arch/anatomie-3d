import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten, pixelBei, nah } from "./hilfen.mjs";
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

// ---- Antippen, Fokus, Marker, Kameraflug ----

const naechstesBild = (seite) => seite.evaluate(() => new Promise((weiter) => requestAnimationFrame(() => weiter())));
const position = (seite, id) => seite.evaluate((id) => window.__atlas.bildschirmPosition(id), id);
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Wo die Patella-Mitte im Bild liegt, wo die Mitte der Ansicht ist und wie weit die Kamera von der Patella weg ist. */
const patellaLage = (seite) =>
  seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const mitte = viewer.mitteVon("patella-r");
    const rahmen = document.getElementById("ansicht").getBoundingClientRect();
    return {
      ziel: viewer.bildschirmPosition(mitte.toArray()),
      ansicht: { x: rahmen.left + rahmen.width / 2, y: rahmen.top + rahmen.height / 2 },
      entfernung: viewer.kamera.position.distanceTo(mitte),
    };
  });

/** Legt einen Probe-Knochenpunkt am Femur an: dort, wo der Strahl durch die Femurmitte den Knochen trifft,
 *  oder 20 mm tiefer im Knochen (verdeckt). */
function probePunkt(seite, { id, latein, verdeckt = false }) {
  return seite.evaluate(
    ({ id, latein, verdeckt }) => {
      const atlas = window.__atlas;
      const p = atlas.bildschirmPosition("femur-r");
      const treffer = atlas.viewer.strahl(p.x, p.y).find((t) => t.id === "femur-r");
      let punkt = treffer.punkt;
      if (verdeckt) {
        const kamera = atlas.viewer.kamera.position.toArray();
        const richtung = punkt.map((wert, i) => wert - kamera[i]);
        const laenge = Math.hypot(...richtung);
        punkt = punkt.map((wert, i) => wert + (richtung[i] / laenge) * 0.02);
      }
      atlas.daten.strukturen.push({
        id, typ: "punkt", ebene: "knochen", latein, deutsch: "Probestelle", region: "Femur",
        knochen: ["femur-r"], form: "punkt", anker: [punkt], radius: 0.01,
        kern: [], mehr: [], listen: [], hinweis: "", quellen: [], suchbegriffe: [], im_skript: false,
      });
    },
    { id, latein, verdeckt },
  );
}

test("Tipp auf Femur wählt femur-r", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await bereit(seite);
  const p = await position(seite, "femur-r");
  assert.ok(p.sichtbar, "Femur nicht im Bild");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "femur-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Ziehen wählt nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const p = await position(seite, "femur-r");
  await seite.mouse.move(p.x, p.y);
  await seite.mouse.down();
  await seite.mouse.move(p.x, p.y + 60, { steps: 6 });
  await seite.mouse.move(p.x, p.y, { steps: 6 });
  await seite.mouse.up();
  assert.equal(await auswahl(seite), null);
});

test("zwei Finger wählen nicht", { timeout: 90_000 }, async (t) => {
  const { kontext, seite } = await oeffne(t, { kontext: { hasTouch: true } });
  await bereit(seite);
  const p = await position(seite, "femur-r");
  await seite.touchscreen.tap(p.x, p.y);
  await naechstesBild(seite);
  assert.equal(await auswahl(seite), "femur-r", "ein Finger wählt");
  await seite.evaluate(() => window.__atlas.waehle(null));
  const cdp = await kontext.newCDPSession(seite);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: p.x, y: p.y, id: 0 }, { x: p.x, y: p.y + 40, id: 1 }],
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await naechstesBild(seite);
  assert.equal(await auswahl(seite), null);
});

test("Tipp auf Hintergrund hebt auf", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  assert.equal(await auswahl(seite), "femur-r");
  const rahmen = await seite.locator("#ansicht").boundingBox();
  await seite.mouse.click(rahmen.x + 20, rahmen.y + 20);
  assert.equal(await auswahl(seite), null);
});

test("reduzierte Bewegung", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("patella-r"));
  await naechstesBild(seite);
  const lage = await patellaLage(seite);
  assert.ok(abstand(lage.ziel, lage.ansicht) < 2, `Patella ${JSON.stringify(lage.ziel)} nicht in der Mitte ${JSON.stringify(lage.ansicht)}`);
  assert.ok(lage.entfernung < 0.3, `Kamera ${lage.entfernung.toFixed(2)} m von der Patella`);
});

test("Kameraflug dauert etwa 650 ms", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("patella-r"));
  await naechstesBild(seite);
  const anfang = await patellaLage(seite);
  assert.ok(abstand(anfang.ziel, anfang.ansicht) > 10 || anfang.entfernung > 0.3, "kein Flug, sondern ein Sprung");
  await seite.waitForTimeout(900);
  const ende = await patellaLage(seite);
  assert.ok(abstand(ende.ziel, ende.ansicht) < 2, "Flug endet nicht an der Patella");
  assert.ok(ende.entfernung < 0.3, `Kamera ${ende.entfernung.toFixed(2)} m von der Patella`);
});

test("Fokus macht die anderen Knochen blass", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const tibia = await position(seite, "tibia-r");
  const femur = await position(seite, "femur-r");
  const tibiaVorher = await pixelBei(seite, tibia.x, tibia.y);
  const femurVorher = await pixelBei(seite, femur.x, femur.y);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const tibiaNachher = await pixelBei(seite, tibia.x, tibia.y);
  const femurNachher = await pixelBei(seite, femur.x, femur.y);
  assert.ok(tibiaNachher.every((wert, i) => wert - tibiaVorher[i] >= 15), `Tibia ${tibiaVorher} → ${tibiaNachher} nicht blass`);
  assert.ok(nah(femurNachher, femurVorher, 3), `Femur ${femurVorher} → ${femurNachher} verändert`);
});

test("Tipp auf Marker wählt den Knochenpunkt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await probePunkt(seite, { id: "probe-vorne", latein: "Probe vorne" });
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const m = await position(seite, "probe-vorne");
  await seite.mouse.click(m.x + 5, m.y);
  assert.equal(await auswahl(seite), "probe-vorne");
});

test("verdeckter Marker zählt nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await probePunkt(seite, { id: "probe-hinten", latein: "Probe hinten", verdeckt: true });
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const m = await position(seite, "probe-hinten");
  await seite.mouse.click(m.x, m.y);
  assert.equal(await auswahl(seite), "femur-r");
});

test("Knochenpunkt: Markierung in Karmin und Namensschild", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await probePunkt(seite, { id: "probe-vorne", latein: "Probe vorne" });
  await seite.evaluate(() => window.__atlas.waehle("probe-vorne"));
  await naechstesBild(seite);
  const m = await position(seite, "probe-vorne");
  const farbe = await pixelBei(seite, m.x, m.y);
  assert.ok(farbe[0] > farbe[1] + 60 && farbe[0] > farbe[2] + 60, `keine Karmin-Markierung am Anker: ${farbe}`);
  const schild = seite.locator(".schild");
  await schild.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await schild.innerText(), /^Probe vorne\s+Probestelle$/);
  const linie = await seite.evaluate(() => {
    const rahmen = document.getElementById("ansicht").getBoundingClientRect();
    const l = document.querySelector(".schildlinie line");
    return { x: rahmen.left + Number(l.getAttribute("x1")), y: rahmen.top + Number(l.getAttribute("y1")) };
  });
  assert.ok(abstand(linie, m) <= 2, `Hinweislinie beginnt bei ${JSON.stringify(linie)}, Anker bei ${JSON.stringify(m)}`);
  await seite.evaluate(() => window.__atlas.waehle(null));
  await naechstesBild(seite);
  assert.equal(await schild.isVisible(), false, "Namensschild bleibt nach dem Aufheben");
});

test("Inhalte fehlen: Hinweis in der Spalte, Modell bleibt bedienbar", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: (s) => s.route("**/data/strukturen.json", (route) => route.fulfill({ status: 404, body: "fehlt" })),
  });
  await bereit(seite);
  const hinweis = seite.locator("#hinweis");
  assert.equal(await hinweis.innerText(), "Die Inhalte konnten nicht geladen werden.");
  const spalte = await seite.locator("#spalte").boundingBox();
  const box = await hinweis.boundingBox();
  assert.ok(
    box.x >= spalte.x && box.x + box.width <= spalte.x + spalte.width + 0.5 && box.y + box.height <= spalte.y + spalte.height + 0.5,
    `Hinweis ${JSON.stringify(box)} liegt nicht in der Spalte ${JSON.stringify(spalte)}`,
  );
  const p = await position(seite, "femur-r");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "femur-r");
});

// ---- Suche ----

const TROCHANTER = {
  id: "trochanter-major", typ: "punkt", ebene: "knochen", latein: "Trochanter major", deutsch: "", region: "Femur",
  knochen: ["femur-r"], form: "punkt", anker: [[-0.14545, 0.84319, -0.01447]], radius: 0.01,
  kern: ["**U:** Quadriceps: Vastus lateralis", "**A:** Gluteus medius, Gluteus minimus, Piriformis", "**Tastbar:** ja", "**Knochen:** Femur"],
  mehr: [], listen: [], hinweis: "", quellen: ["zusammenfassung"], suchbegriffe: [], im_skript: true,
};

/** Die echten Inhalte plus Trochanter major (der steht in der App erst nach der Freigabe der Punkte). */
async function mitTrochanter(route) {
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  daten.strukturen.push(TROCHANTER);
  await route.fulfill({ json: daten });
}

test("Tippfehler-Suche", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { vorher: (s) => s.route("**/data/strukturen.json", mitTrochanter) });
  await bereit(seite);
  const feld = seite.locator("#suche");
  await feld.fill("trochnter maj");
  const vorschlag = seite.locator("#vorschlaege [role=option]").first();
  await vorschlag.waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await vorschlag.locator("strong").innerText(), "Trochanter major");
  await feld.press("Enter");
  assert.equal(await auswahl(seite), "trochanter-major");
  assert.equal(await seite.locator("#vorschlaege").isVisible(), false);
  const schild = seite.locator(".schild");
  await schild.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await schild.innerText(), /^Trochanter major/);
});

test("Suchfeld: Combobox mit Pfeiltasten, Enter und Escape", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const feld = seite.locator("#suche");
  const liste = seite.locator("#vorschlaege");
  assert.equal(await feld.getAttribute("role"), "combobox");
  assert.equal(await feld.getAttribute("aria-controls"), "vorschlaege");
  assert.equal(await liste.getAttribute("role"), "listbox");
  await feld.fill("o");
  assert.equal(await liste.isVisible(), false, "ein Zeichen zeigt keine Liste");
  assert.equal(await feld.getAttribute("aria-expanded"), "false");
  await feld.fill("os c");
  const optionen = liste.locator("[role=option]");
  await optionen.first().waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await feld.getAttribute("aria-expanded"), "true");
  assert.equal(await optionen.count(), 6);
  await feld.press("ArrowDown");
  await feld.press("ArrowDown");
  const zweite = optionen.nth(1);
  assert.equal(await zweite.getAttribute("aria-selected"), "true");
  assert.equal(await feld.getAttribute("aria-activedescendant"), await zweite.getAttribute("id"));
  const latein = await zweite.locator("strong").innerText();
  await feld.press("Enter");
  const gewaehlt = await auswahl(seite);
  assert.equal(await seite.evaluate((id) => window.__atlas.struktur(id).latein, gewaehlt), latein);
  assert.equal(await feld.inputValue(), latein);
  await feld.fill("os c");
  await optionen.first().waitFor({ state: "visible", timeout: 2000 });
  await feld.press("Escape");
  assert.equal(await liste.isVisible(), false);
  assert.equal(await feld.getAttribute("aria-expanded"), "false");
});

test("Vorschlag: Latein fett, Deutsch klein, Seite bei gleichen Namen; Klick wählt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const feld = seite.locator("#suche");
  await feld.fill("hüftbein");
  const optionen = seite.locator("#vorschlaege [role=option]");
  await optionen.first().waitFor({ state: "visible", timeout: 2000 });
  const texte = await optionen.evaluateAll((alle) =>
    alle.map((o) => [o.querySelector("strong[lang=la]")?.textContent, o.querySelector("span")?.textContent]),
  );
  assert.deepEqual(texte.slice(0, 2).sort(), [["Os coxae", "Hüftbein, links"], ["Os coxae", "Hüftbein, rechts"]]);
  assert.equal(await optionen.first().locator("svg").count(), 1, "Ebenen-Symbol fehlt");
  await feld.fill("kahnbein");
  await optionen.first().click();
  assert.equal(await auswahl(seite), "os-naviculare-r");
});
