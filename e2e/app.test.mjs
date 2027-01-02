import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { readFile, stat } from "node:fs/promises";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten, pixelBei, nah } from "./hilfen.mjs";
import { MODELLE } from "../app/js/modell.js";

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

test("Hintergrund bleibt immer dunkel, egal welches Farbschema gewünscht ist", { timeout: 90_000 }, async (t) => {
  // Die Vitrine ist der Raum der App: kein helles Schema, die Bühne passt immer zum dunklen Seitenhintergrund.
  const { seite } = await oeffne(t);
  await bereit(seite);
  const pruefe = async (name) => {
    const bild = await bildAuswerten(seite);
    assert.ok(bild.grund.every((k) => k < 60), `${name}: Seitenhintergrund ${bild.grund} nicht dunkel`);
    assert.ok(nah(bild.ecke, bild.grund), `${name}: Ecke ${bild.ecke} ≠ Seitenhintergrund ${bild.grund}`);
  };
  await pruefe("Standard");
  await seite.evaluate(() => (document.documentElement.dataset.theme = "light"));
  await pruefe("data-theme=light");
  await seite.evaluate(() => delete document.documentElement.dataset.theme);
  await seite.emulateMedia({ colorScheme: "light" });
  await seite.evaluate(() => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(weiter))));
  await pruefe("prefers-color-scheme: light");
  await seite.emulateMedia({ colorScheme: "dark" });
  await seite.evaluate(() => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(weiter))));
  await pruefe("prefers-color-scheme: dark");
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
      await s.route(`**/${MODELLE.knochen}`, async (route) => {
        await new Promise((weiter) => setTimeout(weiter, 1000));
        await route.continue();
      });
    },
  });
  const lage = seite.locator("#lage");
  // Die Ladeanzeige steht, bevor das (verzögerte) Modell antwortet; die MB kommen erst mit dem Fortschritt.
  await lage.filter({ hasText: "Modell wird geladen" }).waitFor({ state: "visible", timeout: 900 });
  await bereit(seite);
  const texte = await seite.evaluate(() => window.__ladetexte);
  // Gesamtgröße aus der Datei, so wie die App sie schreibt (1 MB = 10⁶ Bytes, eine Nachkommastelle).
  const { size } = await stat(new URL(`../app/${MODELLE.knochen}`, import.meta.url));
  const gesamt = `${new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(size / 1e6)} MB`;
  assert.ok(
    texte.some((text) => new RegExp(`^Modell wird geladen … \\d+,\\d von ${gesamt}$`).test(text)),
    `kein Fortschritt „… von ${gesamt}“ in ${JSON.stringify(texte)}`,
  );
  assert.equal(await lage.isVisible(), false);
});

test("Modell fehlt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: (s) => s.route(`**/${MODELLE.knochen}`, (route) => route.fulfill({ status: 404, body: "fehlt" })),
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

test("ohne WebGL: eigene Meldung, kein „Neu laden“, Suche und Karte gehen", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => {
        const echt = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (art, ...rest) {
          return /webgl/i.test(art) ? null : echt.call(this, art, ...rest);
        };
      }),
  });
  await bereit(seite);
  assert.ok(await seite.getByText("Dieses Gerät kann die 3D-Ansicht nicht anzeigen.").isVisible());
  assert.ok(await seite.getByText("Suche und Karten funktionieren trotzdem.").isVisible());
  assert.equal(await seite.getByText("Das Modell konnte nicht geladen werden.").isVisible(), false);
  assert.equal(await seite.getByRole("button", { name: "Neu laden" }).isVisible(), false);
  await seite.locator("#suche").fill("Femur");
  await seite.locator("#suche").press("Enter");
  assert.equal(await auswahl(seite), "femur-r");
  assert.ok(await seite.locator("#karte").isVisible(), "Karte fehlt ohne 3D-Ansicht");
  assert.deepEqual(konsolenfehler, []);
});

// Plan Task 11: nur ein Anhaltspunkt. Headless-Chromium rendert per Software; die echte Messung ist der Nutzertest
// auf dem Handy (Spec §17). Die Werte stehen im Protokoll docs/pruefung/stufe-1.md.
test("Leistung: Handy-Emulation mit 4-fach gedrosselter CPU", { timeout: 240_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    breite: 390,
    hoehe: 844,
    skala: 3,
    kontext: { isMobile: true, hasTouch: true },
    vorher: async (s) => {
      const cdp = await s.context().newCDPSession(s);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    },
  });
  const erstesBild = await seite.evaluate(() =>
    window.__atlas.bereit.then(
      () => new Promise((weiter) => requestAnimationFrame(() => requestAnimationFrame(() => weiter(performance.now())))),
    ),
  );
  await seite.evaluate(() => {
    const renderer = window.__atlas.viewer.renderer;
    const echt = renderer.render.bind(renderer);
    window.__bilder = [];
    renderer.render = (...argumente) => {
      window.__bilder.push(performance.now());
      return echt(...argumente);
    };
  });
  const rahmen = await seite.locator("#ansicht").boundingBox();
  const x = rahmen.x + rahmen.width * 0.3;
  const y = rahmen.y + rahmen.height * 0.5;
  await seite.mouse.move(x, y);
  await seite.mouse.down();
  const anfang = await seite.evaluate(() => performance.now());
  for (let i = 1; i <= 40; i++) {
    await seite.mouse.move(x + i * 4, y);
    await seite.waitForTimeout(50);
  }
  await seite.mouse.up();
  const ende = await seite.evaluate(() => performance.now());
  const bilder = await seite.evaluate(([von, bis]) => window.__bilder.filter((z) => z >= von && z <= bis).length, [anfang, ende]);
  const proSekunde = bilder / ((ende - anfang) / 1000);
  t.diagnostic(`erstes Bild nach ${(erstesBild / 1000).toFixed(1)} s, beim Drehen ${proSekunde.toFixed(1)} Bilder/s`);
  assert.ok(erstesBild > 0 && bilder >= 2, `kein Bild beim Drehen (${bilder})`);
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

test("Aufteilung: Laptop Glaspanel rechts neben der Bühne, Handy Suche oben über der Bühne", { timeout: 120_000 }, async (t) => {
  const laptop = (await oeffne(t, { breite: 1280, hoehe: 800 })).seite;
  await bereit(laptop);
  const spalte = await laptop.locator("#spalte").boundingBox();
  const modell = await laptop.locator("#ansicht").boundingBox();
  const frei = await laptop.locator("#buehne").boundingBox();
  assert.equal(Math.round(spalte.width), 404);
  assert.equal(Math.round(spalte.x + spalte.width), 1280 - 16, "Panel schwebt mit 16 px Rand rechts");
  assert.equal(Math.round(modell.x), 0);
  assert.equal(Math.round(modell.width), 1280, "das Bild läuft unter dem Panel weiter, ohne Naht");
  assert.ok(frei.x + frei.width <= spalte.x, "Dock und Knöpfe liegen nicht unter dem Panel");
  assert.ok(frei.width >= 1280 - 404 - 16 * 2, `freier Teil nur ${frei.width} px breit`);
  assert.equal(Math.round(modell.height), 800, "Bühne füllt die Höhe");

  const handy = (await oeffne(t, { breite: 360, hoehe: 740 })).seite;
  await bereit(handy);
  const suche = await handy.locator("#suche-knopf").boundingBox(); // Handy hoch: Lupe statt Feld
  const ansicht = await handy.locator("#ansicht").boundingBox();
  assert.ok(suche.y < 80, `Suche liegt oben (y = ${suche.y})`);
  assert.ok(suche.y + suche.height < 740 * 0.2, "Suchleiste bleibt schmal und deckt das Modell nicht ab");
  assert.equal(Math.round(ansicht.height), 740, "Bühne füllt den Bildschirm");
  assert.equal(Math.round(ansicht.width), 360);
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
    const rahmen = document.getElementById("buehne").getBoundingClientRect(); // der freie Teil neben dem Panel
    return {
      ziel: viewer.bildschirmPosition(mitte.toArray()),
      ansicht: { x: rahmen.left + rahmen.width / 2, y: rahmen.top + rahmen.height / 2 },
      entfernung: viewer.kamera.position.distanceTo(mitte),
    };
  });

/** Nur die Knochen, ohne Teile und Punkte: Die Marker-Tests prüfen die Mechanik mit Probepunkten und dürfen
 *  nicht davon abhängen, welche echten Punkte freigegeben sind (z. B. „Vorderseite Femurschaft“ an derselben Stelle). */
async function nurKnochen(route) {
  const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
  daten.strukturen = daten.strukturen.filter((s) => s.typ === "knochen").map((s) => ({ ...s, listen: [] }));
  await route.fulfill({ json: daten });
}
const nurKnochenOeffnen = (t, optionen = {}) =>
  oeffne(t, { ...optionen, vorher: (s) => s.route("**/data/strukturen.json", nurKnochen) });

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

test("Startansicht zeigt beide Beine", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  for (const id of ["femur-r", "femur-l", "calcaneus-r", "calcaneus-l"]) {
    assert.ok((await position(seite, id)).sichtbar, `${id} nicht im Bild`);
  }
});

/** Alle acht Ecken der Box jedes Knochen-Netzes liegen im Bild (Seitenabstand höchstens `rand` des Bildes). */
const ganzesModellImBild = (seite) =>
  seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const ausserhalb = [];
    let netze = 0;
    for (const [id, netz] of viewer.objekte) {
      const box = new viewer.box.constructor().setFromObject(netz);
      netze += 1;
      for (let i = 0; i < 8; i++) {
        const p = viewer.bildschirmPosition([i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z]);
        const rahmen = viewer.renderer.domElement.getBoundingClientRect();
        if (p.x < rahmen.left || p.x > rahmen.right || p.y < rahmen.top || p.y > rahmen.bottom) {
          ausserhalb.push(id);
          break;
        }
      }
    }
    return { netze, ausserhalb };
  });

for (const [name, breite, hoehe] of [["Desktop 1280×800", 1280, 800], ["Handy 390×844", 390, 844]]) {
  test(`Startansicht: ganzes Modell (Becken bis Kopf, Arme, Hände, Füße) im Bild, ${name}`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    await bereit(seite);
    const { netze, ausserhalb } = await ganzesModellImBild(seite);
    assert.ok(netze >= 181, `nur ${netze} Knochen-Netze`);
    assert.deepEqual(ausserhalb, [], "Knochen außerhalb des Bildes");
    for (const id of ["os-pisiforme-r", "os-pisiforme-l", "calcaneus-r", "calcaneus-l", "femur-r", "femur-l"]) {
      assert.ok((await position(seite, id)).sichtbar, `${id} nicht im Bild`);
    }
    // Das Modell füllt das Bild nicht winzig: Es braucht mindestens 3 % der Fläche.
    assert.ok((await bildAuswerten(seite)).anteil > 0.03, "Modell zu klein im Bild");
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Kleine Handknochen: Tipp auf das rechte Erbsenbein wählt es (Knochen-Ebene, Kamera nah an der Hand)", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.fliegeZu({ mitte: viewer.mitteVon("os-pisiforme-r"), radius: 0.05 });
    viewer.zeichne();
  });
  const p = await position(seite, "os-pisiforme-r");
  assert.ok(p.sichtbar, "Erbsenbein nicht im Bild");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "os-pisiforme-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Tipp auf das linke Femur wählt femur-l", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await bereit(seite);
  // Gespiegelter Anker der Vorderseite des rechten Femurschafts: liegt auf der Vorderfläche des linken Femurs.
  // (Dessen Schwerpunkt liegt 3 cm dahinter und fällt im Startblick knapp neben den Schaft.)
  const p = await seite.evaluate(() => {
    const [x, y, z] = window.__atlas.struktur("vorderseite-femurschaft").anker[0];
    return window.__atlas.viewer.bildschirmPosition([-x, y, z]);
  });
  assert.ok(p.sichtbar, "linkes Femur nicht im Bild");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "femur-l");
  const untertitel = seite.locator("#karte .untertitel");
  await untertitel.waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await untertitel.innerText(), "Oberschenkelknochen, links");
  assert.deepEqual(konsolenfehler, []);
});

test("Suche Femur zeigt eine Zeile mit den Knöpfen rechts und links", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await seite.locator("#suche").fill("femur");
  const optionen = seite.locator("#vorschlaege [role=option]");
  await optionen.first().waitFor({ state: "visible", timeout: 2000 });
  const texte = await optionen.evaluateAll((alle) =>
    alle.map((o) => [o.querySelector("strong[lang=la]")?.textContent, o.querySelector("span")?.textContent]),
  );
  assert.deepEqual(texte[0], ["Femur", "Oberschenkelknochen"]);
  const seiten = seite.locator("#vorschlaege li").first().locator(".seite");
  assert.deepEqual(await seiten.evaluateAll((alle) => alle.map((o) => [o.textContent, o.getAttribute("aria-label")])), [["R", "rechts"], ["L", "links"]]);
  assert.equal(await seite.locator("#vorschlaege .haupt strong", { hasText: /^Femur$/ }).count(), 1);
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
  // Eigene Uhr statt Wanduhr: Der Flug rechnet mit performance.now(); so hängt das Ergebnis nicht von der Last ab.
  await seite.evaluate(() => {
    let jetzt = performance.now();
    const echt = performance.now.bind(performance);
    window.__uhr = { setze: (ms) => (jetzt = ms), start: jetzt, echt };
    performance.now = () => jetzt;
  });
  const bei = async (ms) => {
    await seite.evaluate((ms) => {
      window.__uhr.setze(window.__uhr.start + ms);
      window.__atlas.viewer.zeichneBald();
    }, ms);
    await naechstesBild(seite);
    await naechstesBild(seite);
    return patellaLage(seite);
  };
  await seite.evaluate(() => window.__atlas.waehle("patella-r"));
  const anfang = await bei(0);
  assert.ok(abstand(anfang.ziel, anfang.ansicht) > 10 || anfang.entfernung > 0.3, "kein Flug, sondern ein Sprung");
  const mitte = await bei(325);
  assert.ok(mitte.entfernung > 0.3 || abstand(mitte.ziel, mitte.ansicht) > 2, "nach der Hälfte der Zeit schon am Ziel");
  assert.notDeepEqual(mitte.ziel, anfang.ziel, "nach der Hälfte der Zeit noch am Start");
  const ende = await bei(700);
  assert.ok(abstand(ende.ziel, ende.ansicht) < 2, "Flug endet nicht an der Patella");
  assert.ok(ende.entfernung < 0.3, `Kamera ${ende.entfernung.toFixed(2)} m von der Patella`);
});

test("Fokus macht die anderen Knochen blass", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t);
  await bereit(seite);
  const tibia = await position(seite, "tibia-r");
  const femur = await position(seite, "femur-r");
  const tibiaVorher = await pixelBei(seite, tibia.x, tibia.y);
  const femurVorher = await pixelBei(seite, femur.x, femur.y);
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const tibiaNachher = await pixelBei(seite, tibia.x, tibia.y);
  const femurNachher = await pixelBei(seite, femur.x, femur.y);
  // Blass heißt: näher am Bühnengrund. In der dunklen Vitrine sinkt die Helligkeit also, statt zu steigen.
  const grund = (await bildAuswerten(seite)).grund;
  const abstandZumGrund = (farbe) => farbe.reduce((summe, wert, i) => summe + Math.abs(wert - grund[i]), 0);
  assert.ok(
    abstandZumGrund(tibiaVorher) - abstandZumGrund(tibiaNachher) >= 45,
    `Tibia ${tibiaVorher} → ${tibiaNachher} nicht blass (Grund ${grund})`,
  );
  assert.ok(nah(femurNachher, femurVorher, 3), `Femur ${femurVorher} → ${femurNachher} verändert`);
});

test("Tipp auf Marker wählt den Knochenpunkt", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t);
  await bereit(seite);
  await probePunkt(seite, { id: "probe-vorne", latein: "Probe vorne" });
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const m = await position(seite, "probe-vorne");
  await seite.mouse.click(m.x + 5, m.y);
  assert.equal(await auswahl(seite), "probe-vorne");
});

test("verdeckter Marker zählt nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t);
  await bereit(seite);
  await probePunkt(seite, { id: "probe-hinten", latein: "Probe hinten", verdeckt: true });
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const m = await position(seite, "probe-hinten");
  await seite.mouse.click(m.x, m.y);
  assert.equal(await auswahl(seite), "femur-r");
});

test("Knochenpunkt: Markierung in Karmin und Namensschild", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t, { kontext: { reducedMotion: "reduce" } });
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

test("Auswahl ohne Schild: Punkt markiert, kein Namensschild, Karte bleibt zu", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await probePunkt(seite, { id: "probe-vorne", latein: "Probe vorne" });
  await seite.evaluate(() => window.__atlas.waehle("probe-vorne", { karte: false, schild: false }));
  await naechstesBild(seite);
  const m = await position(seite, "probe-vorne");
  const farbe = await pixelBei(seite, m.x, m.y);
  assert.ok(farbe[0] > farbe[1] + 60 && farbe[0] > farbe[2] + 60, `keine Karmin-Markierung am Anker: ${farbe}`);
  const schild = seite.locator(".schild");
  assert.equal(await schild.isVisible(), false, "Namensschild sichtbar");
  assert.doesNotMatch(await schild.textContent(), /Probe/, "alter Name steht noch im Schild");
  assert.equal(await seite.locator("#karte").isHidden(), true, "Karte offen");
  await seite.evaluate(() => window.__atlas.waehle("probe-vorne", { karte: false }));
  await schild.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await schild.innerText(), /^Probe vorne\s+Probestelle$/);
});

test("Tippziel umleiten", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t);
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.setzeTippZiel((id) => (window.__getippt = id)));
  const p = await position(seite, "femur-r");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await seite.evaluate(() => window.__getippt), "femur-r");
  assert.equal(await auswahl(seite), null);
  await seite.evaluate(() => window.__atlas.setzeTippZiel(null));
  await seite.waitForTimeout(450); // zwei schnelle Tipps auf dieselbe Struktur wären ein Doppeltipp (wegnehmen)
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "femur-r");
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

/** Die echten Inhalte, Trochanter major als fester Testeintrag (ersetzt den echten, damit die Tests nicht vom Inhalt abhängen). */
async function mitTrochanter(route) {
  return mitPunkten(TROCHANTER)(route);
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
  const titel = seite.locator("#karte h2");
  assert.equal(await titel.innerText(), "Trochanter major");
  assert.equal(await titel.getAttribute("lang"), "la");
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
  const optionen = liste.locator(".haupt"); // je Zeile eine, ohne die Seitenknöpfe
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

test("Vorschlag: Latein fett, Deutsch klein, Seite als Knopf; Klick auf die Zeile wählt rechts", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const feld = seite.locator("#suche");
  await feld.fill("hüftbein");
  const optionen = seite.locator("#vorschlaege [role=option]");
  await optionen.first().waitFor({ state: "visible", timeout: 2000 });
  const texte = await optionen.evaluateAll((alle) =>
    alle.map((o) => [o.querySelector("strong[lang=la]")?.textContent, o.querySelector("span")?.textContent]),
  );
  assert.deepEqual(texte[0], ["Os coxae", "Hüftbein"]);
  assert.equal(await optionen.first().locator("svg").count(), 1, "Ebenen-Symbol fehlt");
  await feld.fill("kahnbein");
  await optionen.first().click();
  assert.equal(await auswahl(seite), "os-naviculare-r");
});

// ---- Infokarte, Fehler melden, Ebenen, Quellen, Zustand ----

const LANG = {
  id: "probe-lang", typ: "punkt", ebene: "knochen", latein: "Probe longa", deutsch: "Probestelle lang", region: "Femur",
  knochen: ["femur-r"], form: "linie", anker: [[-0.14545, 0.84319, -0.01447]], radius: 0.01,
  kern: ["**U:** eins", "**A:** zwei", "**Tastbar:** ja", "**Knochen:** Femur"],
  mehr: Array.from({ length: 30 }, (_, i) => `Zeile ${i + 1} mit etwas mehr Text, damit die Karte lang wird.`),
  listen: [], hinweis: "Die Markierung zeigt die Lage, nicht die genaue Ausdehnung.",
  quellen: ["zusammenfassung"], suchbegriffe: [], im_skript: true,
};

/** Die echten Inhalte plus Testpunkte; ein Testpunkt ersetzt einen echten Eintrag mit derselben ID (keine doppelten IDs). */
function mitPunkten(...punkte) {
  return async (route) => {
    const daten = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8"));
    // An Ort und Stelle ersetzen, neue anhängen: Die Reihenfolge der Daten (rechts vor links) bleibt.
    const ersatz = new Map(punkte.map((p) => [p.id, p]));
    const vorhanden = new Set(daten.strukturen.map((s) => s.id));
    daten.strukturen = [...daten.strukturen.map((s) => ersatz.get(s.id) ?? s), ...punkte.filter((p) => !vorhanden.has(p.id))];
    await route.fulfill({ json: daten });
  };
}

test("Karte: Latein, Deutsch, Kernzeilen, Knochen-Link, mehr, Schließen und Escape", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { vorher: (s) => s.route("**/data/strukturen.json", mitPunkten(TROCHANTER)) });
  await bereit(seite);
  const karte = seite.locator("#karte");
  assert.equal(await karte.isVisible(), false, "ohne Auswahl keine Karte");

  const p = await position(seite, "femur-r");
  await seite.mouse.click(p.x, p.y);
  await karte.waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await karte.locator("h2[lang=la]").innerText(), "Femur");
  assert.equal(await karte.locator(".untertitel").innerText(), "Oberschenkelknochen, rechts");
  const kern = karte.locator(".kern li");
  assert.equal(await kern.count(), 3);
  assert.equal(await kern.first().locator("strong").first().innerText(), "Gelenke:");

  const mehr = karte.getByRole("button", { name: "mehr" });
  assert.equal(await mehr.getAttribute("aria-expanded"), "false");
  assert.equal(await karte.getByText("Femurkondylen", { exact: false }).isVisible(), false);
  await mehr.click();
  assert.equal(await mehr.getAttribute("aria-expanded"), "true");
  assert.equal(await karte.getByText("Femurkondylen", { exact: false }).isVisible(), true);

  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  assert.equal(await karte.locator("h2").innerText(), "Trochanter major");
  assert.equal(await karte.locator(".kern li").count(), 3, "Knochen-Zeile zählt nicht zu den Kernzeilen");
  const link = karte.getByRole("button", { name: /^Femur/ });
  await link.click();
  assert.equal(await auswahl(seite), "femur-r");
  assert.equal(await karte.locator("h2").innerText(), "Femur");

  const schliessen = karte.getByRole("button", { name: "Karte schließen" });
  const box = await schliessen.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44, `Schließen-Knopf ${box.width} × ${box.height}`);
  await schliessen.click();
  assert.equal(await karte.isVisible(), false);
  assert.equal(await auswahl(seite), null);

  await seite.evaluate(() => window.__atlas.waehle("tibia-r"));
  await karte.waitFor({ state: "visible", timeout: 2000 });
  await seite.keyboard.press("Escape");
  assert.equal(await karte.isVisible(), false, "Escape schließt die Karte");
  assert.equal(await auswahl(seite), null);
  assert.deepEqual(konsolenfehler, []);
});

test("Fehler melden: Zeile in die Zwischenablage", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    vorher: async (s) => {
      await s.route("**/data/strukturen.json", mitPunkten(TROCHANTER));
      await s.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: (text) => ((window.__kopiert = text), Promise.resolve()) },
        });
      });
    },
  });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  await seite.locator("#karte").getByRole("button", { name: "Fehler melden" }).click();
  assert.equal(await seite.evaluate(() => window.__kopiert), "Fehler bei trochanter-major: ");
  assert.match(await seite.locator("#karte [role=status]").innerText(), /Kopiert. Schick die Zeile an die Person/);
  assert.equal(await seite.locator("#fehlerzeile").isVisible(), false);
});

test("Zwischenablage verweigert: Zeile erscheint markiert zum Kopieren", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    vorher: async (s) => {
      await s.route("**/data/strukturen.json", mitPunkten(TROCHANTER));
      await s.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: () => Promise.reject(new DOMException("verweigert", "NotAllowedError")) },
        });
      });
    },
  });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  await seite.locator("#karte").getByRole("button", { name: "Fehler melden" }).click();
  const feld = seite.locator("#fehlerzeile");
  await feld.waitFor({ state: "visible", timeout: 2000 });
  assert.match(await feld.inputValue(), /^Fehler bei trochanter-major/);
  const markiert = await feld.evaluate((f) => [f.selectionStart, f.selectionEnd, f.value.length, document.activeElement === f]);
  assert.deepEqual(markiert, [0, markiert[2], markiert[2], true]);
  assert.equal(await seite.getByText("Kopieren und an die Person schicken, die dir den Link gegeben hat.").isVisible(), true);
  assert.deepEqual(konsolenfehler, []);
});

test("Fehler melden mit Datenbank: Formular, anonyme Meldung, Danke", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    vorher: async (s) => {
      await s.route("**/data/strukturen.json", mitPunkten(TROCHANTER));
      await s.addInitScript(() => {
        window.__meldungen = [];
        const db = { collection: (name) => ({ add: async (daten) => window.__meldungen.push({ name, daten }) }), doc: () => ({ get: async () => ({ exists: false }), set: async () => {} }) };
        window.claude = { use: async (n) => (n === "db" ? db : n === "user" ? { id: async () => "u1" } : null) };
      });
    },
  });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  await seite.locator("#karte").getByRole("button", { name: "Fehler melden" }).click();
  const feld = seite.locator("#melde-text");
  await feld.waitFor({ state: "visible", timeout: 2000 });
  const senden = seite.locator("#karte").getByRole("button", { name: "Senden" });
  const kasten = await senden.boundingBox();
  assert.ok(kasten.height >= 44 && kasten.width >= 44, "Tippfläche mindestens 44 px");
  await feld.fill("Ansatz stimmt nicht");
  await senden.click();
  await seite.getByText("Danke, die Meldung ist angekommen.").waitFor({ timeout: 2000 });
  const meldungen = await seite.evaluate(() => window.__meldungen);
  assert.equal(meldungen.length, 1);
  assert.equal(meldungen[0].name, "meldungen");
  assert.deepEqual(Object.keys(meldungen[0].daten).sort(), ["art", "id", "text", "version", "zeit"]);
  assert.equal(meldungen[0].daten.id, "trochanter-major");
  assert.equal(meldungen[0].daten.text, "Ansatz stimmt nicht");
  assert.equal(await seite.locator("#fehlerzeile").isVisible(), false);
  assert.deepEqual(konsolenfehler, []);
});

test("localStorage wirft: App lädt, Suche funktioniert", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("gesperrt", "SecurityError");
          },
        });
      }),
  });
  await bereit(seite);
  await seite.locator("#suche").fill("femur");
  await seite.locator("#vorschlaege [role=option]").first().waitFor({ state: "visible", timeout: 2000 });
  await seite.locator("#suche").press("Enter");
  assert.equal(await auswahl(seite), "femur-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Karte auf dem Handy: Blatt über dem Dock, höchstens 46 % Höhe, nur eine Karte", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, {
    breite: 390,
    hoehe: 844,
    vorher: (s) => s.route("**/data/strukturen.json", mitPunkten(TROCHANTER, LANG)),
  });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("probe-lang"));
  const karte = seite.locator("#karte");
  await karte.waitFor({ state: "visible", timeout: 2000 });
  await karte.getByRole("button", { name: "mehr" }).click();
  await seite.waitForTimeout(500); // Blatt-Animation und Höhenübergang abwarten
  const box = await karte.boundingBox();
  const dock = await seite.locator(".ebenen").boundingBox();
  assert.ok(box.height <= 844 * 0.46 + 0.5, `Karte ${box.height} px hoch`);
  assert.ok(box.y + box.height <= dock.y + 1, "Karte liegt über dem Dock, nicht darunter");
  assert.ok(dock.y + dock.height - 844 <= 1 && 844 - (dock.y + dock.height) < 40, "Dock sitzt unten am Bildschirm");
  assert.ok(box.y > 844 * 0.4, "Karte verdeckt das Modell nicht ganz (obere Hälfte bleibt frei)");
  const ansicht = await seite.locator("#ansicht").boundingBox();
  assert.ok(ansicht.y <= 1 && ansicht.height >= 844 - 1, "Bühne füllt den ganzen Bildschirm, die Karte schwebt darüber");
  assert.ok(await karte.evaluate((k) => k.scrollHeight > k.clientHeight), "lange Karte scrollt in sich");
  await seite.evaluate(() => window.__atlas.waehle("trochanter-major"));
  await seite.evaluate(() => window.__atlas.waehle("tibia-r"));
  assert.equal(await seite.locator(".karte").count(), 1);
  assert.equal(await karte.locator("h2").innerText(), "Tibia");
  const { scroll, sicht } = await seite.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    sicht: document.documentElement.clientWidth,
  }));
  assert.ok(scroll <= sicht, `scrollWidth ${scroll} > clientWidth ${sicht}`);
});

async function oeffneBlatt(t) {
  const { seite, konsolenfehler } = await oeffne(t, {
    breite: 390,
    hoehe: 844,
    vorher: (s) => s.route("**/data/strukturen.json", mitPunkten(TROCHANTER, LANG)),
  });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("probe-lang"));
  const karte = seite.locator("#karte");
  await karte.waitFor({ state: "visible", timeout: 2000 });
  await seite.waitForTimeout(600); // Einblend-Animation abwarten
  return { seite, karte, konsolenfehler, griff: karte.locator(".griff") };
}
const mitte = async (ort) => {
  const b = await ort.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + 20 };
};
const ruhe = (seite) => seite.waitForTimeout(700); // Einrasten abwarten

test("Blatt: Griff ist ein Knopf, Tipp wechselt zwischen halb und voll", { timeout: 90_000 }, async (t) => {
  const { seite, karte, griff, konsolenfehler } = await oeffneBlatt(t);
  assert.equal(await griff.evaluate((g) => g.tagName), "BUTTON");
  assert.equal(await griff.getAttribute("aria-label"), "Karte vergrößern");
  assert.equal(await griff.getAttribute("aria-expanded"), "false");
  const halb = (await karte.boundingBox()).height;
  await griff.click();
  await ruhe(seite);
  assert.equal(await griff.getAttribute("aria-label"), "Karte verkleinern");
  assert.equal(await griff.getAttribute("aria-expanded"), "true");
  assert.ok(await karte.evaluate((k) => k.classList.contains("voll")));
  assert.ok((await karte.boundingBox()).height > halb + 50, "voll ist höher als halb");
  // Tastatur: Fokus auf den Griff, Enter klappt wieder zu
  await griff.focus();
  await seite.keyboard.press("Enter");
  await ruhe(seite);
  assert.equal(await griff.getAttribute("aria-expanded"), "false");
  assert.ok(Math.abs((await karte.boundingBox()).height - halb) < 2);
  assert.deepEqual(konsolenfehler, []);
});

/** Ersetzt `performance.now` für die Dauer von `fn` durch eine Uhr, die nur `uhr.setze(ms)` vorstellt. Die Schwunggeschwindigkeit
 *  des Blatts wird aus den Zeitstempeln der Zeigerereignisse berechnet; unter Last dauert jeder Mausschritt über die Leitung
 *  unterschiedlich lang. Mit der festen Uhr hängt „schnell“ und „langsam“ nur noch von den gesetzten Zeiten ab. */
async function mitFesterUhr(seite, fn) {
  await seite.evaluate(() => {
    window.__echteUhr = performance.now.bind(performance);
    window.__uhrMs = window.__echteUhr();
    performance.now = () => window.__uhrMs;
  });
  const uhr = { setze: (ms) => seite.evaluate((m) => (window.__uhrMs = m), ms) };
  try {
    return await fn(uhr, await seite.evaluate(() => window.__uhrMs));
  } finally {
    await seite.evaluate(() => {
      performance.now = window.__echteUhr;
    });
  }
}

test("Blatt: schneller Wisch nach oben = voll, langsames Ziehen kurz nach oben rastet zurück", { timeout: 90_000 }, async (t) => {
  const { seite, karte, griff } = await oeffneBlatt(t);
  const p = await mitte(griff);
  // Kurzer, schneller Wisch (Schwung trägt über die Mitte): 48 px in 32 ms auf der festen Uhr
  await mitFesterUhr(seite, async (uhr, t0) => {
    await seite.mouse.move(p.x, p.y);
    await uhr.setze(t0);
    await seite.mouse.down();
    for (let i = 1; i <= 4; i++) {
      await uhr.setze(t0 + i * 8);
      await seite.mouse.move(p.x, p.y - i * 12);
    }
    await seite.mouse.up();
  });
  await seite.waitForFunction(() => document.getElementById("karte").classList.contains("voll") && !document.getElementById("karte").classList.contains("zieht"), null, { timeout: 5000 });
  assert.ok(await karte.evaluate((k) => k.classList.contains("voll")), "schneller Wisch → voll");
  // Zurück auf halb per Tipp, dann langsam wenig ziehen und stehen bleiben → bleibt halb
  await griff.click();
  await seite.waitForFunction(() => !document.getElementById("karte").classList.contains("voll") && !document.getElementById("karte").classList.contains("zieht"), null, { timeout: 5000 });
  const q = await mitte(griff);
  await mitFesterUhr(seite, async (uhr, t0) => {
    await seite.mouse.move(q.x, q.y);
    await uhr.setze(t0);
    await seite.mouse.down();
    for (let i = 1; i <= 4; i++) {
      await uhr.setze(t0 + i * 75);
      await seite.mouse.move(q.x, q.y - i * 5);
    }
    await uhr.setze(t0 + 600); // dann steht der Finger still: kein Schwung
    await seite.mouse.up();
  });
  await seite.waitForFunction(() => !document.getElementById("karte").classList.contains("zieht"), null, { timeout: 5000 });
  assert.ok(!(await karte.evaluate((k) => k.classList.contains("voll"))), "wenig ziehen und stehen = halb");
});

test("Blatt: Ziehen folgt dem Finger (nur transform) und Ziehen nach unten aus halb schließt", { timeout: 90_000 }, async (t) => {
  const { seite, karte, griff } = await oeffneBlatt(t);
  const p = await mitte(griff);
  await seite.mouse.move(p.x, p.y);
  await seite.mouse.down();
  await seite.mouse.move(p.x, p.y + 50, { steps: 5 });
  const beim = await karte.evaluate((k) => ({ t: k.style.transform, zieht: k.classList.contains("zieht"), tr: getComputedStyle(k).transitionDuration }));
  assert.ok(beim.zieht && /translateY/.test(beim.t), "während des Ziehens: transform gesetzt");
  assert.equal(beim.tr, "0s", "keine Transition beim Ziehen");
  const y1 = (await karte.boundingBox()).y;
  await seite.mouse.move(p.x, p.y + 150, { steps: 5 });
  const y2 = (await karte.boundingBox()).y;
  assert.ok(y2 > y1 + 50, "das Blatt folgt");
  await seite.mouse.up();
  await karte.waitFor({ state: "hidden", timeout: 2000 });
  assert.equal(await auswahl(seite), null);
});

test("Blatt: Ziehen im Inhalt (ganz oben, nach unten) bewegt das Blatt, sonst scrollt der Inhalt", { timeout: 90_000 }, async (t) => {
  const { seite, karte, griff } = await oeffneBlatt(t);
  await karte.getByRole("button", { name: "mehr" }).click();
  const hoeheHalb = (await karte.boundingBox()).height;
  await griff.click();
  await ruhe(seite);
  const b = await karte.boundingBox();
  const versatz = b.height - hoeheHalb; // so weit muss man ziehen, um auf halb zu kommen
  const x = b.x + b.width / 2;
  const yInhalt = b.y + 150;
  // Scrollen: Rad im Inhalt scrollt, das Blatt bleibt stehen
  await seite.mouse.move(x, yInhalt);
  await seite.mouse.wheel(0, 200);
  await seite.waitForTimeout(200);
  assert.ok((await karte.evaluate((k) => k.scrollTop)) > 50, "Inhalt scrollt");
  assert.ok(await karte.evaluate((k) => k.classList.contains("voll")));
  await karte.evaluate((k) => (k.scrollTop = 0));
  // Ganz oben, nach unten ziehen: Blatt geht auf halb
  await seite.mouse.move(x, yInhalt);
  await seite.mouse.down();
  await seite.mouse.move(x, yInhalt + versatz, { steps: 8 });
  await seite.waitForTimeout(250);
  await seite.mouse.up();
  await ruhe(seite);
  assert.ok(await karte.isVisible(), "noch offen");
  assert.ok(!(await karte.evaluate((k) => k.classList.contains("voll"))), "Zug im Inhalt → halb");
  // Nach oben ziehen im Inhalt lässt das Blatt in Ruhe (halb bleibt halb, Inhalt scrollt)
  await seite.mouse.move(x, yInhalt + 60);
  await seite.mouse.down();
  await seite.mouse.move(x, yInhalt - 40, { steps: 6 });
  await seite.mouse.up();
  await ruhe(seite);
  assert.ok(!(await karte.evaluate((k) => k.classList.contains("voll"))));
});

test("Blatt: Wisch mit dem Finger (Touch) öffnet voll und schließt aus halb", { timeout: 90_000 }, async (t) => {
  const { seite, karte, griff } = await oeffneBlatt(t);
  const cdp = await seite.context().newCDPSession(seite);
  // Feste Uhr (siehe mitFesterUhr): die Schwunggeschwindigkeit hängt nur von `pause` ab, nicht von der Last.
  const wisch = (x, y0, y1, schritte, pause) =>
    mitFesterUhr(seite, async (uhr, t0) => {
      const punkt = (y) => [{ x, y, id: 1 }];
      await uhr.setze(t0);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: punkt(y0) });
      for (let i = 1; i <= schritte; i++) {
        await uhr.setze(t0 + i * pause);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: punkt(y0 + ((y1 - y0) * i) / schritte) });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    });
  const p = await mitte(griff);
  await wisch(p.x, p.y, p.y - 60, 4, 8);
  await ruhe(seite);
  assert.ok(await karte.evaluate((k) => k.classList.contains("voll")), "Wisch nach oben → voll");
  const q = await mitte(griff);
  await wisch(q.x, q.y, q.y + 120, 5, 60); // mäßig schnell: 400 px/s, Projektion landet bei „halb“, nicht bei „zu“
  await ruhe(seite);
  assert.ok(await karte.isVisible() && !(await karte.evaluate((k) => k.classList.contains("voll"))), "Wisch nach unten aus voll → halb");
  const r = await mitte(griff);
  await wisch(r.x, r.y, r.y + 200, 6, 10);
  await karte.waitFor({ state: "hidden", timeout: 2000 });
});

test("Quellen: Dialog mit Z-Anatomy, BodyParts3D, CC BY-SA und den Quellen der Inhalte", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await seite.getByRole("button", { name: "Info" }).click();
  const dialog = seite.getByRole("dialog", { name: "So geht’s" });
  await dialog.waitFor({ state: "visible", timeout: 2000 });
  await dialog.locator("summary", { hasText: "Quellen und Lizenzen" }).click();
  const text = await dialog.innerText();
  for (const teil of ["Z-Anatomy", "BodyParts3D", "CC BY-SA 4.0", "CC BY-SA 2.1 JP", "three.js", "MIT", "DocCheck Flexikon: Hüftgelenk"]) {
    assert.ok(text.includes(teil), `„${teil}“ fehlt`);
  }
  const link = dialog.getByRole("link", { name: "DocCheck Flexikon: Hüftgelenk" });
  assert.equal(await link.getAttribute("href"), "https://flexikon.doccheck.com/de/Hip_joint");
  await seite.keyboard.press("Escape");
  assert.equal(await dialog.isVisible(), false);
});

test("Ebenen: Knochen ausblenden und durchsichtig machen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  const knopf = seite.getByRole("button", { name: "Durchsicht" });
  assert.equal(await knopf.getAttribute("aria-expanded"), "false");
  await knopf.click();
  assert.equal(await knopf.getAttribute("aria-expanded"), "true");
  const knochen = seite.getByRole("switch", { name: "Knochen" });
  assert.equal(await knochen.isChecked(), true);
  const p = await position(seite, "femur-r");
  await knochen.uncheck();
  assert.ok((await bildAuswerten(seite)).anteil < 0.001, "Knochen sind noch zu sehen");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), null, "ausgeblendete Knochen sind nicht antippbar");
  await knochen.check();
  assert.ok((await bildAuswerten(seite)).anteil > 0.02);

  // Der Tipp aufs Modell hat das Blatt geschlossen: wieder öffnen
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
  await knopf.click();
  await seite.getByRole("slider", { name: "Durchsichtigkeit" }).fill("50");
  assert.equal(await seite.locator("#blatt-wert").innerText(), "50 %");
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("femur-r").material.opacity), 0.5);
});

test("Zustand: Auswahl und Kamera als Snapshot, beim Neustart wieder da", { timeout: 120_000 }, async (t) => {
  const erste = (await oeffne(t, {
    vorher: (s) => s.addInitScript(() => (window.claude = { hot: { snapshot: (f) => (window.__zustand = f) } })),
  })).seite;
  await bereit(erste);
  await erste.evaluate(() => window.__atlas.waehle("tibia-r", { fliegen: false }));
  const zustand = await erste.evaluate(() => JSON.parse(JSON.stringify(window.__zustand())));
  assert.equal(zustand.auswahl, "tibia-r");
  assert.equal(zustand.kamera.position.length, 3);
  assert.equal(zustand.kamera.ziel.length, 3);

  const zweite = (await oeffne(t, {
    vorher: (s) => s.addInitScript((daten) => (window.claude = { hot: { data: daten } }), zustand),
  })).seite;
  await bereit(zweite);
  assert.equal(await auswahl(zweite), "tibia-r");
  assert.equal(await zweite.locator("#karte h2").innerText(), "Tibia");
  const kamera = await zweite.evaluate(() => window.__atlas.viewer.kamera.position.toArray());
  kamera.forEach((wert, i) => assert.ok(Math.abs(wert - zustand.kamera.position[i]) < 1e-6, "Kamera nicht wiederhergestellt"));

  const dritte = (await oeffne(t, {
    vorher: (s) =>
      s.addInitScript(() => (window.claude = { hot: { ready: (start) => setTimeout(() => start({ auswahl: "patella-r" }), 10) } })),
  })).seite;
  await bereit(dritte);
  assert.equal(await auswahl(dritte), "patella-r");
});

test("Handy: Kameraflug rechnet mit der offenen Karte", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844, kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible", timeout: 2000 });
  await seite.waitForTimeout(500); // Blatt-Animation abwarten
  const { oben, unten, hoehe } = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const netz = viewer.objekte.get("femur-r");
    const { min, max } = netz.geometry.boundingBox;
    const ys = [];
    for (let i = 0; i < 8; i++) {
      const ecke = min.clone().set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(netz.matrixWorld);
      ys.push(viewer.bildschirmPosition(ecke).y);
    }
    const kopf = document.querySelector(".kopf").getBoundingClientRect();
    return { oben: Math.min(...ys), unten: Math.max(...ys), hoehe: { kopf: kopf.bottom, karte: document.getElementById("karte").getBoundingClientRect().top } };
  });
  // Das Femur liegt ganz im freien Teil zwischen Suchleiste und Kartenblatt und füllt ihn gut aus.
  assert.ok(oben >= hoehe.kopf - 1, `Femur ragt mit y = ${Math.round(oben)} unter die Suchleiste (bis ${Math.round(hoehe.kopf)})`);
  assert.ok(unten <= hoehe.karte + 1, `Femur reicht bis y = ${Math.round(unten)} unter die Karte (ab ${Math.round(hoehe.karte)})`);
  const frei = hoehe.karte - hoehe.kopf;
  assert.ok(unten - oben >= frei * 0.6, `Femur nur ${Math.round(unten - oben)} von ${Math.round(frei)} px freier Höhe`);
});

// ---- Isolieren ----

const isoliert = (seite) => seite.evaluate(() => window.__atlas.isoliert());
const sichtbareNetze = (seite) =>
  seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, netz]) => netz.visible).map(([id]) => id));
/** Bildschirmstelle nahe der Patella-Mitte, an der die Patella das Femur verdeckt (der Strahl trifft erst die Patella,
 *  dann das Femur), mit dem Treffer am Femur. Die Patella wird dafür kurz eingeblendet. Die Mitte selbst taugt nicht:
 *  Dort läuft der Strahl unter der Facies patellaris in die Fossa intercondylaris. */
const verdeckteStelle = (seite) =>
  seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const patella = viewer.objekte.get("patella-r");
    const vorher = patella.visible;
    patella.visible = true;
    const mitte = viewer.bildschirmPosition(viewer.mitteVon("patella-r").toArray());
    const versuche = [];
    for (let dy = -40; dy <= 40; dy += 4) for (let dx = -40; dx <= 40; dx += 4) versuche.push([dx, dy]);
    versuche.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    let stelle = null;
    for (const [dx, dy] of versuche) {
      const treffer = viewer.strahl(mitte.x + dx, mitte.y + dy);
      const femur = treffer.find((t) => t.id === "femur-r");
      if (treffer[0]?.id === "patella-r" && femur) {
        stelle = { x: mitte.x + dx, y: mitte.y + dy, femur: femur.punkt };
        break;
      }
    }
    patella.visible = vorher;
    return stelle;
  });

/** Wählt eine Struktur und klickt auf der Karte „Isolieren“. */
async function isoliere(seite, id) {
  await seite.evaluate((id) => window.__atlas.waehle(id), id);
  await seite.locator("#karte").getByRole("button", { name: "Isolieren" }).click();
}

test("Isolieren zeigt nur die Auswahl, ausgeblendete Knochen fangen keine Tipps", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await nurKnochenOeffnen(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "femur-r");
  assert.deepEqual(await isoliert(seite), ["femur-r"]);
  assert.deepEqual(await sichtbareNetze(seite), ["femur-r"]);
  assert.equal(await seite.locator("#isoliert").isVisible(), true);
  assert.equal(await seite.locator("#karte").getByRole("button", { name: "Alles zeigen" }).count(), 1);
  // Wo die Patella das Femur verdeckte, trifft der Strahl jetzt das Femur, und ein Tipp dort wählt das Femur.
  const stelle = await verdeckteStelle(seite);
  assert.ok(stelle, "keine Stelle, an der die Patella das Femur verdeckt");
  assert.equal(await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id, stelle), "femur-r");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.mouse.click(stelle.x, stelle.y);
  assert.equal(await auswahl(seite), "femur-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Isoliert: Marker hinter ausgeblendetem Knochen antippbar, Tipp ins Leere behält die Isolierung", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "femur-r");
  // Probepunkt am Femur, im jetzigen Blick hinter der (ausgeblendeten) Patella; neu wählen, damit sein Marker erscheint.
  const stelle = await verdeckteStelle(seite);
  assert.ok(stelle, "keine Stelle, an der die Patella das Femur verdeckt");
  await seite.evaluate((punkt) => {
    const atlas = window.__atlas;
    atlas.daten.strukturen.push({
      id: "probe-knie", typ: "punkt", ebene: "knochen", latein: "Probe genus", deutsch: "Probestelle", region: "Femur",
      knochen: ["femur-r"], form: "punkt", anker: [punkt], radius: 0.01,
      kern: [], mehr: [], listen: [], hinweis: "", quellen: [], suchbegriffe: [], im_skript: false,
    });
    atlas.waehle("femur-r", { fliegen: false });
  }, stelle.femur);
  const m = await position(seite, "probe-knie");
  await seite.mouse.click(m.x, m.y);
  assert.equal(await auswahl(seite), "probe-knie");
  const rahmen = await seite.locator("#ansicht").boundingBox();
  await seite.mouse.click(rahmen.x + 10, rahmen.y + rahmen.height - 10);
  assert.equal(await auswahl(seite), null);
  assert.deepEqual(await isoliert(seite), ["femur-r"]);
  assert.ok(await seite.evaluate(() => window.__atlas.viewer.marker.length > 0), "Marker der isolierten Knochen fehlen");
});

test("Isolierung folgt der Suche", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "femur-r");
  const feld = seite.locator("#suche");
  await feld.fill("tibia");
  await seite.locator("#vorschlaege [role=option]").first().waitFor({ state: "visible", timeout: 2000 });
  await feld.press("Enter");
  assert.equal(await auswahl(seite), "tibia-r");
  assert.deepEqual(await isoliert(seite), ["tibia-r"]);
  assert.deepEqual(await sichtbareNetze(seite), ["tibia-r"]);
});

test("Isoliert: Alles zeigen, Esc und Ebenen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "femur-r");
  // Ebenen-Schalter aus und an: die Isolierung bleibt.
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  const schalter = seite.getByRole("switch", { name: "Knochen" });
  await schalter.uncheck();
  await schalter.check();
  assert.deepEqual(await sichtbareNetze(seite), ["femur-r"]);
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false })); // das Blatt hat die Karte geschlossen
  // Esc schließt erst die Vorschläge, dann die Karte, dann die Isolierung.
  const feld = seite.locator("#suche");
  await feld.fill("tib");
  await seite.locator("#vorschlaege [role=option]").first().waitFor({ state: "visible", timeout: 2000 });
  await feld.press("Escape");
  assert.equal(await seite.locator("#vorschlaege").isVisible(), false);
  assert.equal(await seite.locator("#karte").isVisible(), true, "Esc in den Vorschlägen schließt nur die Liste");
  assert.deepEqual(await isoliert(seite), ["femur-r"]);
  await feld.press("Escape");
  assert.equal(await seite.locator("#karte").isVisible(), false);
  assert.deepEqual(await isoliert(seite), ["femur-r"], "Esc schließt zuerst die Karte");
  await feld.press("Escape");
  assert.equal(await isoliert(seite), null);
  const knochenZahl = JSON.parse(await readFile(new URL("../app/data/strukturen.json", import.meta.url), "utf8")).strukturen.filter(
    (s) => s.typ === "knochen" || (s.typ === "band" && s.ebene === "knochen"), // dazu die Rippenknorpel
  ).length;
  assert.equal((await sichtbareNetze(seite)).length, knochenZahl);
  assert.equal(await seite.locator("#isoliert").isVisible(), false);
  // „Alles zeigen“ in der Leiste.
  await isoliere(seite, "femur-r");
  await seite.locator("#isoliert").getByRole("button", { name: "Alles zeigen" }).click();
  assert.equal(await isoliert(seite), null);
  assert.equal(await seite.locator("#karte").getByRole("button", { name: "Isolieren" }).count(), 1);
});

test("Isoliert: Phalanx distalis V groß im Bild", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "phalanx-distalis-5-r");
  const { abstand, hoehe, feld } = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const netz = viewer.objekte.get("phalanx-distalis-5-r");
    netz.geometry.computeBoundingBox();
    const { min, max } = netz.geometry.boundingBox;
    const ys = [];
    for (let i = 0; i < 8; i++) {
      const ecke = min.clone().set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(netz.matrixWorld);
      ys.push(viewer.bildschirmPosition(ecke).y);
    }
    return {
      abstand: viewer.kamera.position.distanceTo(viewer.steuerung.target),
      hoehe: Math.max(...ys) - Math.min(...ys),
      feld: document.getElementById("ansicht").clientHeight,
    };
  });
  assert.ok(abstand < 0.05, `Kamera ${abstand.toFixed(3)} m entfernt`);
  assert.ok(hoehe >= feld * 0.3, `Endglied nur ${Math.round(hoehe)} von ${feld} px hoch`);
});

test("Isoliert: Auswahl ohne Knochen im Modell lässt die Ansicht stehen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() =>
    window.__atlas.daten.strukturen.push({
      id: "probe-fremd", typ: "punkt", ebene: "knochen", latein: "Probe aliena", deutsch: "", region: "Femur",
      knochen: ["gibt-es-nicht"], form: "punkt", anker: [[0.1, 0.5, 0]], radius: 0.01,
      kern: [], mehr: [], listen: [], hinweis: "", quellen: [], suchbegriffe: [], im_skript: false,
    }),
  );
  await isoliere(seite, "femur-r");
  await seite.evaluate(() => window.__atlas.waehle("probe-fremd"));
  assert.equal(await auswahl(seite), "probe-fremd");
  assert.deepEqual(await isoliert(seite), ["femur-r"]);
  assert.deepEqual(await sichtbareNetze(seite), ["femur-r"]);
});

test("Kleines Handy: Leiste und Ebenen überlappen nicht, Knopf ohne Scrollen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 320, hoehe: 568, kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await isoliere(seite, "femur-r");
  const leiste = await seite.locator("#isoliert").boundingBox();
  const ebenen = await seite.getByRole("button", { name: "Durchsicht" }).boundingBox();
  const getrennt =
    leiste.x + leiste.width <= ebenen.x || ebenen.x + ebenen.width <= leiste.x ||
    leiste.y + leiste.height <= ebenen.y || ebenen.y + ebenen.height <= leiste.y;
  assert.ok(getrennt, `Leiste ${JSON.stringify(leiste)} überlappt Ebenen ${JSON.stringify(ebenen)}`);
  const knopf = await seite.locator("#karte").getByRole("button", { name: "Alles zeigen" }).boundingBox();
  assert.ok(knopf.x >= 0 && knopf.y >= 0 && knopf.x + knopf.width <= 320 && knopf.y + knopf.height <= 568, `Knopf ${JSON.stringify(knopf)}`);
  assert.ok(knopf.height >= 44 && leiste.height >= 44, "Knöpfe mindestens 44 px hoch");
});

// ---- Muskeln ----

/** Anteil roter Pixel (Muskelfarbe) in der Ansicht. */
const rotAnteil = (seite) =>
  seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const gl = viewer.renderer.getContext();
    const pixel = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    let rot = 0;
    for (let i = 0; i < pixel.length; i += 4) if (pixel[i] > pixel[i + 1] + 40 && pixel[i] > pixel[i + 2] + 40) rot += 1;
    return rot / (pixel.length / 4);
  });
const muskelSchalter = (seite) => seite.getByRole("switch", { name: "Muskeln" });
const geladen = (seite, id) => seite.waitForFunction((id) => window.__atlas.viewer?.objekte.has(id), id);
/** Muskeln über den Schalter einschalten und warten, bis sie da sind. */
async function muskelnAn(seite) {
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await muskelSchalter(seite).check();
  await geladen(seite, "gluteus-maximus-r");
  // Das Blatt (Durchsicht) liegt über dem Modell: wieder schließen, damit Tipps aufs Modell treffen.
  await seite.getByRole("button", { name: "Durchsicht" }).click();
}

test("Muskeln: beim Start aus und nicht entpackt, der Schalter zeigt sie", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t);
  await bereit(seite);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.has("gluteus-maximus-r")), false);
  assert.ok((await rotAnteil(seite)) < 0.002, "vor dem Einschalten schon rot");
  await muskelnAn(seite);
  assert.equal(await muskelSchalter(seite).isChecked(), true);
  assert.ok((await rotAnteil(seite)) > 0.02, "Muskeln nicht zu sehen");
  await muskelSchalter(seite).uncheck();
  assert.ok((await rotAnteil(seite)) < 0.002, "ausgeschaltet noch zu sehen");
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Muskeln: der vorderste sichtbare Körper fängt den Tipp, Fokus macht die anderen Muskeln durchsichtig", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await muskelnAn(seite);
  // Von vorn liegt der Oberschenkel-Muskel vor dem Femur: Ein Tipp auf die Femurmitte wählt einen Muskel.
  const femur = await position(seite, "femur-r");
  await seite.mouse.click(femur.x, femur.y);
  const getroffen = await auswahl(seite);
  assert.equal(await seite.evaluate((id) => window.__atlas.struktur(id)?.typ, getroffen), "muskel", `getroffen: ${getroffen}`);
  // Von hinten: Tipp auf den M. gluteus maximus.
  await seite.evaluate(() => {
    window.__atlas.waehle(null);
    window.__atlas.viewer.setzeKameraZustand({ position: [-0.07, 0.85, -1.4], ziel: [-0.07, 0.85, 0] });
  });
  const gesaess = await position(seite, "gluteus-maximus-r");
  await seite.mouse.click(gesaess.x, gesaess.y);
  assert.equal(await auswahl(seite), "gluteus-maximus-r");
  const zustand = await seite.evaluate(() => {
    const o = window.__atlas.viewer.objekte;
    const werte = (id) => ({ blass: o.get(id).material.userData.uniforms.uBlass.value, deckend: o.get(id).material.opacity });
    return { gewaehlt: werte("gluteus-maximus-r"), nachbar: werte("gluteus-medius-r"), knochen: werte("femur-r") };
  });
  assert.deepEqual(zustand.gewaehlt, { blass: 0, deckend: 1 });
  assert.ok(zustand.nachbar.deckend < 0.3, `anderer Muskel zu deckend: ${zustand.nachbar.deckend}`);
  assert.deepEqual(zustand.knochen, { blass: 1, deckend: 1 }, "Knochen bleiben sichtbar, nur blass");
});

test("Muskeln: im Fokus wählt ein Tipp auf einen anderen, durchsichtigen Muskel diesen Muskel", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await muskelnAn(seite);
  // Ohne Auswahl liegt hier der M. tibialis anterior vorn.
  const schienbein = await position(seite, "tibialis-anterior-r");
  assert.equal(await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id, schienbein), "tibialis-anterior-r");
  await seite.evaluate(() => window.__atlas.waehle("gluteus-maximus-r", { fliegen: false }));
  const deckend = await seite.evaluate(() => window.__atlas.viewer.objekte.get("tibialis-anterior-r").material.opacity);
  assert.ok(deckend < 0.3, `Tibialis anterior im Fokus zu deckend: ${deckend}`);
  await seite.mouse.click(schienbein.x, schienbein.y);
  assert.equal(await auswahl(seite), "tibialis-anterior-r");
});

test("Muskeln: ein Knochenpunkt bleibt durch durchsichtige Muskeln antippbar", { timeout: 90_000 }, async (t) => {
  const { seite } = await nurKnochenOeffnen(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await probePunkt(seite, { id: "probe-vorne", latein: "Probe vorne" });
  await muskelnAn(seite);
  // Femur gewählt: Die Muskeln davor werden durchsichtig, sein Punkt bleibt zu sehen und antippbar.
  await seite.evaluate(() => window.__atlas.waehle("femur-r", { fliegen: false }));
  const m = await position(seite, "probe-vorne");
  await seite.mouse.click(m.x + 5, m.y);
  assert.equal(await auswahl(seite), "probe-vorne");
});

test("Muskeln: Isolieren zeigt nur den Muskel, „Alles zeigen“ lässt die Ebenen, wie sie waren", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await muskelnAn(seite);
  await isoliere(seite, "sartorius-r");
  assert.deepEqual(await isoliert(seite), ["sartorius-r"]);
  assert.deepEqual(await sichtbareNetze(seite), ["sartorius-r"]);
  await seite.locator("#karte").getByRole("button", { name: "Alles zeigen" }).click();
  assert.equal(await isoliert(seite), null);
  assert.equal(await muskelSchalter(seite).isChecked(), true);
  assert.equal(await seite.getByRole("switch", { name: "Knochen" }).isChecked(), true);
  const sichtbar = await sichtbareNetze(seite);
  assert.ok(sichtbar.includes("femur-r") && sichtbar.includes("gracilis-l"), "nicht alles wieder sichtbar");
});

test("Muskeln: Auswahl eines Muskels bei ausgeschalteter Ebene schaltet sie ein und fliegt hin", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("soleus-l"));
  await geladen(seite, "soleus-l");
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("soleus-l").material.opacity === 1);
  assert.equal(await seite.locator("#ebene-muskeln").isChecked(), true, "Schalter (im zugeklappten Feld) nicht an");
  assert.equal(await auswahl(seite), "soleus-l");
  const p = await position(seite, "soleus-l");
  const rahmen = await seite.locator("#buehne").boundingBox();
  assert.ok(p.sichtbar && abstand(p, { x: rahmen.x + rahmen.width / 2, y: rahmen.y + rahmen.height / 2 }) < rahmen.height * 0.2,
    "Kamera nicht beim Muskel");
  assert.deepEqual(konsolenfehler, []);
});

test("Muskeln: Durchsichtigkeit wirkt auf die Muskeln, solange sie an sind", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await muskelnAn(seite);
  await seite.getByRole("button", { name: "Durchsicht" }).click(); // Blatt wieder auf
  await seite.getByRole("slider", { name: "Durchsichtigkeit" }).fill("50");
  const deckend = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).material.opacity, id);
  assert.equal(await deckend("sartorius-r"), 0.5);
  assert.equal(await deckend("femur-r"), 1);
  await muskelSchalter(seite).uncheck();
  assert.equal(await seite.locator("#blatt-wert").innerText(), "0 %", "Regler zeigt jetzt die Knochen");
});

/** Anteile roter Pixel (Muskelbauch) und silbrig-weißer Pixel (Sehne: hell, kaum Farbe, nicht der Hintergrund). */
const farbAnteile = (seite) =>
  seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    viewer.zeichne();
    const gl = viewer.renderer.getContext();
    const pixel = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const grund = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number);
    let rot = 0;
    let sehne = 0;
    for (let i = 0; i < pixel.length; i += 4) {
      const [r, g, b] = [pixel[i], pixel[i + 1], pixel[i + 2]];
      if (r > g + 40 && r > b + 40) rot += 1;
      const hintergrund = Math.max(Math.abs(r - grund[0]), Math.abs(g - grund[1]), Math.abs(b - grund[2])) < 12;
      if (!hintergrund && Math.min(r, g, b) > 120 && Math.max(r, g, b) - Math.min(r, g, b) < 30) sehne += 1;
    }
    const alle = pixel.length / 4;
    return { rot: rot / alle, sehne: sehne / alle };
  });

test("Muskeln: Sehnen silbrig-weiß, Muskelbauch rot", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await muskelnAn(seite);
  const netze = await seite.evaluate(() => {
    const o = window.__atlas.viewer.objekte;
    const art = (id) => ({ anteil: o.get(id).geometry.hasAttribute("color"), punktfarben: o.get(id).material.vertexColors });
    return { rectus: art("rectus-femoris-r"), gluteus: art("gluteus-maximus-r"), achilles: art("tendo-calcaneus-r"),
      achillesFarbe: o.get("tendo-calcaneus-r").material.color.getHexString(), knochen: art("femur-r") };
  });
  assert.deepEqual(netze.rectus, { anteil: true, punktfarben: true }, "Rectus femoris ohne Sehnenanteil");
  assert.deepEqual(netze.gluteus, { anteil: true, punktfarben: true });
  assert.deepEqual(netze.achilles, { anteil: true, punktfarben: true }, "auch reine Sehnen tragen die Faserrichtung (pipeline/fasern.py)");
  assert.equal(netze.achillesFarbe, "d9d5ca");
  assert.deepEqual(netze.knochen, { anteil: true, punktfarben: true }, "Knochen: Punktfarbe = gebackenes Relief (AO, Grat, Mulde), kein Sehnenanteil");
  // M. rectus femoris allein: Bauch rot, Sehnen oben und unten silbrig-weiß.
  await isoliere(seite, "rectus-femoris-r");
  const rectus = await farbAnteile(seite);
  assert.ok(rectus.rot > 0.01, `kein Muskelbauch zu sehen: ${JSON.stringify(rectus)}`);
  assert.ok(rectus.sehne > 0.2 * rectus.rot, `keine Sehne zu sehen: ${JSON.stringify(rectus)}`);
  // M. gluteus maximus hat in Z-Anatomy keine Sehnenflächen: nur rot.
  await seite.locator("#karte").getByRole("button", { name: "Alles zeigen" }).click();
  await isoliere(seite, "gluteus-maximus-r");
  const gluteus = await farbAnteile(seite);
  assert.ok(gluteus.rot > 0.01 && gluteus.sehne < 0.02 * gluteus.rot, `Gluteus maximus: ${JSON.stringify(gluteus)}`);
  assert.deepEqual(konsolenfehler, []);
});

test("Muskeln: Die Sehne des M. rectus femoris liegt über der Patella", { timeout: 90_000 }, async (t) => {
  // Z-Anatomy führt sie durch und hinter die Patella; Zusammenfassung: Patella „eingelagert in Quadricepssehne“.
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await muskelnAn(seite);
  const treffer = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const mitte = viewer.mitteVon("patella-r");
    viewer.setzeKameraZustand({ position: [mitte.x, mitte.y, mitte.z + 0.5], ziel: mitte.toArray() });
    const bild = viewer.bildschirmPosition(mitte.toArray());
    const stellen = [];
    for (const [dx, dy] of [[0, 0], [-12, 0], [12, 0], [0, -12], [0, 12]]) {
      const alle = viewer.strahl(bild.x + dx, bild.y + dy);
      const patella = alle.find((t) => t.id === "patella-r");
      stellen.push({ erster: alle[0]?.id, vorErstem: patella ? alle[0].punkt[2] - patella.punkt[2] : null });
    }
    return stellen;
  });
  for (const stelle of treffer) {
    assert.equal(stelle.erster, "rectus-femoris-r", `vorn liegt nicht die Sehne: ${JSON.stringify(treffer)}`);
    assert.ok(stelle.vorErstem >= 0.001, `Sehne nicht vor der Patella: ${JSON.stringify(treffer)}`);
  }
  assert.deepEqual(konsolenfehler, []);
});

test("Muskeln: Vorschlag mit Muskel-Symbol, Enter öffnet die Karte mit U, A, I fett", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  const feld = seite.locator("#suche");
  const erste = seite.locator("#vorschlaege [role=option]").first();
  const ersterName = () => erste.locator("strong[lang=la]").innerText();
  await feld.fill("femur");
  await erste.waitFor({ state: "visible", timeout: 2000 });
  assert.equal(await erste.locator("svg.ebene").getAttribute("data-ebene"), "knochen");
  await feld.fill("gluteus max");
  await seite.waitForFunction(() => document.querySelector("#vorschlaege [role=option] strong")?.textContent === "M. gluteus maximus");
  assert.equal(await ersterName(), "M. gluteus maximus");
  assert.equal(await erste.locator("svg.ebene").getAttribute("data-ebene"), "muskeln");
  await feld.press("Enter");
  await geladen(seite, "gluteus-maximus-r");
  assert.equal(await auswahl(seite), "gluteus-maximus-r");
  const karte = seite.locator("#karte");
  assert.equal(await karte.locator("h2").innerText(), "M. gluteus maximus");
  assert.deepEqual(await karte.locator(".kern strong").allInnerTexts(), ["U:", "A:", "I:", "Funktion:"]);
  assert.equal(await seite.locator("#ebene-muskeln").isChecked(), true);
  assert.deepEqual(konsolenfehler, []);
});

const knochenSchalter = (seite) => seite.getByRole("switch", { name: "Knochen" });
const baenderSchalter = (seite) => seite.getByRole("switch", { name: "Bänder" });
/** Ebenen über ihre Schalter einschalten (ein Öffnen des Felds) und warten, bis ihre Netze da sind. */
async function ebenenAn(seite, ...namen) {
  // Die Schalter im Dock sind immer zu bedienen; das Blatt (Durchsicht) bleibt zu und liegt nicht über dem Modell.
  for (const name of namen) await seite.getByRole("switch", { name }).check();
  if (namen.includes("Bänder")) {
    await geladen(seite, "lig-patellae-r");
    await geladen(seite, "knorpel-os-coxae-femur-r");
  }
  if (namen.includes("Muskeln")) await geladen(seite, "gluteus-maximus-r");
}
/** Kamera 0,5 m vom Schwerpunkt eines Netzes, in Richtung `von` versetzt; gibt seine Bildschirmposition zurück. */
const blickAuf = (seite, id, von) =>
  seite.evaluate(
    ({ id, von }) => {
      const viewer = window.__atlas.viewer;
      const mitte = viewer.schwerpunkt(id);
      viewer.setzeKameraZustand({ position: mitte.toArray().map((wert, i) => wert + von[i] * 0.5), ziel: mitte.toArray() });
      return viewer.bildschirmPosition(mitte);
    },
    { id, von },
  );

test("Bänder: beim Start aus, Schalter zeigt sie, Tipp öffnet die Karte", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.has("lig-patellae-r")), false);
  await ebenenAn(seite, "Bänder");
  assert.equal(await baenderSchalter(seite).isChecked(), true);
  await knochenSchalter(seite).uncheck();
  // Von rechts außen (−x) liegt das Außenband des Knies frei.
  const p = await blickAuf(seite, "lig-collaterale-fibulare-r", [-1, 0, 0]);
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "lig-collaterale-fibulare-r");
  const karte = seite.locator("#karte");
  assert.equal(await karte.locator("h2").innerText(), "Lig. collaterale fibulare");
  assert.match(await karte.locator(".kern").innerText(), /Verlauf:\s*rundlich vom Epicondylus lateralis femoris/);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Bänder und Muskeln: außen gewinnt der Muskel", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await ebenenAn(seite, "Bänder", "Muskeln");
  await knochenSchalter(seite).uncheck();
  const p = await blickAuf(seite, "lig-patellae-r", [0, 0, 1]);
  // Vor dem Band liegt noch die durchscheinende Bursa subcutanea infrapatellaris.
  const erster = () => seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y).find((t) => !t.id.startsWith("bursa-"))?.id, p);
  assert.equal(await erster(), "rectus-femoris-r");
  await muskelSchalter(seite).uncheck();
  assert.equal(await erster(), "lig-patellae-r");
});

test("Schleimbeutel durchscheinend: Knochenpunkt dahinter antippbar, daneben wählt der Tipp den Schleimbeutel", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await ebenenAn(seite, "Bänder");
  const m = await blickAuf(seite, "recessus-suprapatellaris-r", [0, 0, 1]);
  const lage = await seite.evaluate(({ x, y }) => {
    const atlas = window.__atlas;
    const viewer = atlas.viewer;
    const treffer = viewer.strahl(x, y);
    // Ein Knochenpunkt auf dem Femur, direkt hinter dem Recessus suprapatellaris
    const femur = treffer.find((t) => t.id === "femur-r");
    atlas.daten.strukturen.push({
      id: "probe-hinten", typ: "punkt", ebene: "knochen", latein: "Probe hinten", deutsch: "Probestelle", region: "Femur",
      knochen: ["femur-r"], form: "punkt", anker: [femur.punkt], radius: 0.01,
      kern: [], mehr: [], listen: [], hinweis: "", quellen: [], suchbegriffe: [], im_skript: false,
    });
    const netz = viewer.objekte.get("recessus-suprapatellaris-r");
    const vorher = { deckkraft: netz.userData.deckkraft, tiefe: netz.material.depthWrite, opazitaet: netz.material.opacity };
    // Ohne Karte: sonst rückt die Kamera den Femur ins Freie (gewollt), und der Blick auf den Recessus wäre weg.
    atlas.waehle("femur-r", { fliegen: false, karte: false });
    return { vorn: treffer[0].id, ...vorher };
  }, m);
  assert.equal(lage.vorn, "recessus-suprapatellaris-r");
  // Durchscheinend schon ohne Auswahl, und ohne Tiefenpuffer: Marker dahinter bleiben zu sehen
  assert.ok(lage.deckkraft < 0.5 && lage.opazitaet < 0.5, `Schleimbeutel zu deckend: ${JSON.stringify(lage)}`);
  assert.equal(lage.tiefe, false, "Schleimbeutel schreibt in den Tiefenpuffer");
  const punkt = await position(seite, "probe-hinten");
  await seite.mouse.click(punkt.x, punkt.y);
  assert.equal(await auswahl(seite), "probe-hinten");
  // Nach dem Tipp geht die Karte auf und die Kamera rückt den Punkt ggf. ins Freie: Lagen neu messen.
  const nachher = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const netz = viewer.objekte.get("recessus-suprapatellaris-r");
    return viewer.bildschirmPosition(viewer.schwerpunkt(netz.userData.id).add({ x: 0, y: 0.02, z: 0 }));
  });
  const punktNachher = await position(seite, "probe-hinten");
  assert.ok(abstand(nachher, punktNachher) > 22, "zu nah am Marker");
  await seite.mouse.click(nachher.x, nachher.y);
  assert.equal(await auswahl(seite), "recessus-suprapatellaris-r");
});

test("Knorpel: Suche, Karte, isoliert antippen", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  const feld = seite.locator("#suche");
  await feld.fill("Cartilago articularis (Os coxae – Femur)");
  await seite.waitForFunction(() =>
    document.querySelector("#vorschlaege [role=option] strong")?.textContent === "Cartilago articularis (Os coxae – Femur)");
  await feld.press("Enter");
  await geladen(seite, "knorpel-os-coxae-femur-r");
  assert.equal(await auswahl(seite), "knorpel-os-coxae-femur-r");
  assert.equal(await seite.locator("#ebene-baender").isChecked(), true);
  const karte = seite.locator("#karte");
  assert.match(await karte.locator(".kern").innerText(), /Gelenkfläche:\s*Caput femoris bis auf Fovea capitis/);
  assert.match(await karte.locator(".karte-hinweis").innerText(), /Vereinfacht dargestellt/);
  await karte.getByRole("button", { name: "Isolieren" }).click();
  assert.deepEqual(await isoliert(seite), ["knorpel-os-coxae-femur-r"]);
  // Von vorn außen auf den Hüftkopf: Der Knorpel liegt frei, ein Tipp auf ihn behält die Auswahl.
  const p = await blickAuf(seite, "knorpel-os-coxae-femur-r", [-0.6, 0, 0.8]);
  const treffer = await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id, p);
  assert.equal(treffer, "knorpel-os-coxae-femur-r");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "knorpel-os-coxae-femur-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Knorpel zeichnet vor dem Knochen, Durchsicht der Bänder wirkt auf ihn", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await bereit(seite);
  await ebenenAn(seite, "Bänder");
  const material = await seite.evaluate(() => {
    const m = window.__atlas.viewer.objekte.get("knorpel-calcaneus-os-cuboideum-r").material;
    return { an: m.polygonOffset, faktor: m.polygonOffsetFactor };
  });
  assert.equal(material.an, true);
  assert.ok(material.faktor < 0, `polygonOffsetFactor ${material.faktor}`);
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await seite.getByRole("slider", { name: "Durchsichtigkeit" }).fill("50");
  const deckend = (id) => seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).material.opacity, id);
  assert.ok((await deckend("knorpel-os-coxae-femur-r")) < 1, "Knorpel bleibt deckend");
  assert.equal(await deckend("lig-patellae-r"), 0.5);
  assert.equal(await deckend("femur-r"), 1);
  assert.equal(await seite.locator("#blatt-titel").innerText(), "Ebene: Bänder");
});

test("Band aus der Suche bei ausgeschalteter Ebene: Ebene an, Auswahl, Flug", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  const vorher = await seite.evaluate(() => window.__atlas.viewer.kamera.position.toArray());
  const feld = seite.locator("#suche");
  await feld.fill("Lig. cruciatum anterius");
  await seite.waitForFunction(() => document.querySelector("#vorschlaege [role=option] strong")?.textContent === "Lig. cruciatum anterius");
  await seite.locator("#vorschlaege [role=option]").first().click();
  await geladen(seite, "lig-cruciatum-anterius-r");
  assert.equal(await auswahl(seite), "lig-cruciatum-anterius-r");
  assert.equal(await seite.locator("#ebene-baender").isChecked(), true);
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("lig-cruciatum-anterius-r").material.opacity === 1);
  const nachher = await seite.evaluate(() => window.__atlas.viewer.kamera.position.toArray());
  assert.ok(Math.hypot(...nachher.map((wert, i) => wert - vorher[i])) > 0.05, "Kamera nicht bewegt");
  assert.deepEqual(konsolenfehler, []);
});

// Stufe 4a: Ebene Nerven
const nervenSchalter = (seite) => seite.locator("#ebene-nerven");
/** Nerven über den Schalter einschalten und warten, bis ihre Netze da sind. */
async function nervenAn(seite) {
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await nervenSchalter(seite).check();
  await geladen(seite, "n-ischiadicus-r");
}
/** Kamera 0,5 m hinter/neben der Mitte eines Nervs (Mittel einiger Punkte in der Mitte seines Netzes, also nahe der
 *  Mittellinie); gibt seine Bildschirmposition zurück. */
const blickAufNerv = (seite, id, von) =>
  seite.evaluate(
    ({ id, von }) => {
      const viewer = window.__atlas.viewer;
      const netz = viewer.objekte.get(id);
      const lage = netz.geometry.getAttribute("position");
      const Vektor = viewer.kamera.position.constructor;
      const mitte = lage.count >> 1;
      const von0 = Math.max(0, mitte - 30);
      const bis = Math.min(lage.count, mitte + 30);
      const summe = new Vektor();
      for (let i = von0; i < bis; i++) summe.add(new Vektor().fromBufferAttribute(lage, i));
      const welt = netz.localToWorld(summe.divideScalar(bis - von0));
      viewer.setzeKameraZustand({ position: welt.toArray().map((wert, i) => wert + von[i] * 0.5), ziel: welt.toArray() });
      return viewer.bildschirmPosition(welt);
    },
    { id, von },
  );
const blass = (seite, id) =>
  seite.evaluate((id) => window.__atlas.viewer.objekte.get(id).material.userData.uniforms.uBlass.value, id);

test("Nerven: einschalten, antippen, Karte, Gebiet", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.has("n-ischiadicus-r")), false, "beim Start nicht entpackt");
  await nervenAn(seite);
  assert.equal(await nervenSchalter(seite).isChecked(), true);
  await knochenSchalter(seite).uncheck();
  const p = await blickAufNerv(seite, "n-ischiadicus-r", [0, 0, -1]);
  assert.equal(await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id, p), "n-ischiadicus-r", "Tippstelle trifft den Nerv");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "n-ischiadicus-r");
  const karte = seite.locator("#karte");
  assert.equal(await karte.locator("h2").innerText(), "N. ischiadicus");
  assert.ok((await karte.locator("h3").allInnerTexts()).includes("Über N. tibialis"));
  // Gebiet: Muskeln an, Nerv „N. gluteus inferior“ gewählt → der Gluteus maximus ist nicht blass, ein Fremder schon.
  await muskelSchalter(seite).check();
  await geladen(seite, "gluteus-maximus-r");
  await seite.evaluate(() => window.__atlas.waehle("n-gluteus-inferior-r", { fliegen: false }));
  assert.equal(await blass(seite, "gluteus-maximus-r"), 0);
  assert.equal(await blass(seite, "rectus-femoris-r"), 1);
  // Schwaches Gebiet (über Äste): halb blass
  await seite.evaluate(() => window.__atlas.waehle("n-ischiadicus-r", { fliegen: false }));
  assert.equal(await blass(seite, "semimembranosus-r"), 0.5);
  assert.equal(await blass(seite, "n-ischiadicus-r"), 0);
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Nerven: Muskelkarte → Nerv; Nerv aus der Suche, auch ohne Knoten (Plexus)", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("pectineus-r", { fliegen: false }));
  const liste = seite.locator("#karte .liste.offen", { has: seite.locator("h3", { hasText: /^Nerv$/ }) });
  assert.deepEqual(await liste.locator("button.eintrag strong").allInnerTexts(), ["N. obturatorius", "N. femoralis"]);
  await liste.getByRole("button", { name: /N\. obturatorius/ }).click();
  await geladen(seite, "n-obturatorius-r");
  assert.equal(await auswahl(seite), "n-obturatorius-r");
  assert.equal(await nervenSchalter(seite).isChecked(), true);
  const karte = seite.locator("#karte");
  assert.equal(await karte.locator("h2").innerText(), "N. obturatorius");
  const pectineus = karte.locator(".liste", { has: seite.locator("h3", { hasText: "Versorgt direkt" }) }).getByRole("button", { name: /M\. pectineus/ });
  assert.equal(await pectineus.count(), 1, "die Nervenkarte listet den Pectineus");
  await pectineus.click();
  assert.equal(await auswahl(seite), "pectineus-r");
  // Plexus ohne eigenes Netz: Karte und Flug gehen ohne Fehler, die Auswahl bleibt.
  await seite.evaluate(() => window.__atlas.waehle("plexus-lumbalis-r"));
  assert.equal(await auswahl(seite), "plexus-lumbalis-r");
  assert.equal(await seite.locator("#karte h2").innerText(), "Plexus lumbalis");
  assert.deepEqual(konsolenfehler, []);
});

test("Nerven: Suche „ischiadicus“ wählt den Nerv, der Vorschlag trägt das Nerven-Symbol", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  const feld = seite.locator("#suche");
  await feld.fill("Nervus ischiadicus");
  await seite.waitForFunction(() => document.querySelector("#vorschlaege [role=option] strong")?.textContent === "N. ischiadicus");
  assert.equal(await seite.locator("#vorschlaege [role=option]").first().locator("svg.ebene").getAttribute("data-ebene"), "nerven");
  await feld.press("Enter");
  await geladen(seite, "n-ischiadicus-r");
  assert.equal(await auswahl(seite), "n-ischiadicus-r");
  assert.equal(await nervenSchalter(seite).isChecked(), true);
  assert.deepEqual(konsolenfehler, []);
});

test("Nerven: unter den Muskeln scheint der Nerv durch und gewinnt den Tipp", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await ebenenAn(seite, "Muskeln");
  await nervenSchalter(seite).check();
  await geladen(seite, "n-ischiadicus-r");
  // Von hinten: Vor dem Nerv liegt ein Muskel, höchstens 2 cm davor. Eine solche Stelle am Nerv suchen.
  await blickAufNerv(seite, "n-ischiadicus-r", [0, 0, -1]);
  const p = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const netz = viewer.objekte.get("n-ischiadicus-r");
    const lage = netz.geometry.getAttribute("position");
    const Vektor = viewer.kamera.position.constructor;
    for (let i = 0; i < lage.count; i += 2) {
      const s = viewer.bildschirmPosition(netz.localToWorld(new Vektor().fromBufferAttribute(lage, i)));
      if (!s.sichtbar) continue;
      const treffer = viewer.strahl(s.x, s.y);
      const nerv = treffer.find((h) => h.id === "n-ischiadicus-r");
      const davor = treffer.some((h) => h.id !== "n-ischiadicus-r" && h.abstand < nerv?.abstand);
      if (treffer[0].id === "n-ischiadicus-r" && davor) return { x: s.x, y: s.y, treffer: treffer.map((h) => h.id) };
    }
    return null;
  });
  assert.ok(p, "eine Stelle, an der ein Muskel (höchstens 2 cm) vor dem Nerv liegt");
  assert.ok(p.treffer.length > 1);
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), "n-ischiadicus-r");
  // Durchschein: die Kopie ohne Tiefentest ist an, Deckkraft 0,35
  const schein = await seite.evaluate(() => {
    const kopie = window.__atlas.viewer.objekte.get("n-ischiadicus-r").userData.durchschein;
    return { sichtbar: kopie.visible, tiefentest: kopie.material.depthTest };
  });
  assert.deepEqual(schein, { sichtbar: true, tiefentest: false });
  // Ein Tipp auf den Gluteus maximus fern jedes Nervs wählt den Muskel.
  await seite.evaluate(() => window.__atlas.waehle(null));
  const q = await seite.evaluate(() => {
    const viewer = window.__atlas.viewer;
    const mitte = viewer.schwerpunkt("gluteus-maximus-r");
    viewer.setzeKameraZustand({ position: [mitte.x, mitte.y, mitte.z - 0.6], ziel: mitte.toArray() });
    const nerven = [...viewer.objekte.values()].filter((n) => n.userData.ebene === "nerven");
    const Vektor = viewer.kamera.position.constructor;
    const bild = (netz, i) => {
      const lage = netz.geometry.getAttribute("position");
      return viewer.bildschirmPosition(netz.localToWorld(new Vektor().fromBufferAttribute(lage, i)));
    };
    const nervPunkte = nerven.flatMap((n) => Array.from({ length: Math.ceil(n.geometry.getAttribute("position").count / 3) }, (_, k) => bild(n, k * 3)));
    const muskel = viewer.objekte.get("gluteus-maximus-r");
    for (let i = 0; i < muskel.geometry.getAttribute("position").count; i += 7) {
      const s = bild(muskel, i);
      if (!s.sichtbar) continue;
      const fern = nervPunkte.every((n) => Math.hypot(n.x - s.x, n.y - s.y) > 40);
      if (fern && viewer.strahl(s.x, s.y)[0]?.id === "gluteus-maximus-r") return { x: s.x, y: s.y };
    }
    return null;
  });
  assert.ok(q, "eine Stelle auf dem Gluteus maximus fern jedes Nervs");
  await seite.mouse.click(q.x, q.y);
  assert.equal(await auswahl(seite), "gluteus-maximus-r");
  assert.deepEqual(konsolenfehler, []);
});

test("Nerven: Isolieren zeigt den Nerv mit seinen Muskeln und Nerven schalten ohne Muskeln keine Durchschein-Kopie", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await nervenAn(seite);
  const kopieSichtbar = () => seite.evaluate(() => window.__atlas.viewer.objekte.get("n-ischiadicus-r").userData.durchschein.visible);
  assert.equal(await kopieSichtbar(), false, "ohne Muskeln keine Kopie");
  await seite.evaluate(() => window.__atlas.waehle("n-gluteus-superior-r", { fliegen: false }));
  await seite.locator("#karte").getByRole("button", { name: "Isolieren" }).click();
  await geladen(seite, "gluteus-medius-r");
  assert.equal(await seite.locator("#ebene-muskeln").isChecked(), true, "die Muskeln des Nervs gehen an");
  const sichtbar = await seite.evaluate(() => window.__atlas.isoliert());
  for (const id of ["gluteus-medius-r", "gluteus-minimus-r", "tensor-fasciae-latae-r"]) assert.ok(sichtbar.includes(id), id);
  assert.ok(!sichtbar.includes("femur-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("gluteus-medius-r").visible), true);
  assert.deepEqual(konsolenfehler, []);
});

test("Nerven: ein Nerv weit hinter dem ersten Treffer (Gegenseite des Beins) gewinnt den Tipp nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await ebenenAn(seite, "Muskeln");
  await nervenSchalter(seite).check();
  await geladen(seite, "n-ischiadicus-r");
  // Von vorn auf die Rückseite des Oberschenkels: Muskeln und Femur liegen weit vor dem Nerv.
  const p = await blickAufNerv(seite, "n-ischiadicus-r", [0, 0, 1]);
  const treffer = await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y).map((h) => h.id), p);
  assert.ok(treffer.includes("n-ischiadicus-r"), "der Strahl trifft den Nerv irgendwo");
  assert.notEqual(treffer[0], "n-ischiadicus-r", `Strahl: ${treffer}`);
});

test("Nerven: Wahl eines Nervs schaltet die Muskelebene für sein Gebiet ein, im Quiz nicht", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await bereit(seite);
  await seite.evaluate(() => window.__atlas.waehle("n-gluteus-superior-r", { fliegen: false }));
  await geladen(seite, "gluteus-medius-r");
  await seite.waitForFunction(() => document.getElementById("ebene-muskeln").checked);
  assert.equal(await blass(seite, "gluteus-medius-r"), 0);
  assert.deepEqual(konsolenfehler, []);
});

// Stufe 7: Ebene Organe (mit Fixture, solange organe.glb oder die Organe in strukturen.json fehlen; sonst echt)
import { organeEcht, organeVorher } from "./fixtures/organe.mjs";
const organeSchalter = (seite) => seite.locator("#ebene-organe");
const organeEchtDa = await organeEcht();
const organeOeffnen = (t, modell) =>
  oeffne(t, { kontext: { reducedMotion: "reduce" }, vorher: organeVorher({ echt: organeEchtDa, modell }) });
/** Ein unpaariges Organ (ohne Seite) der Inhalte, sonst das erste Organ. */
const einOrgan = (seite) =>
  seite.evaluate(() => {
    const organe = window.__atlas.daten.strukturen.filter((s) => s.typ === "organ");
    const o = organe.find((s) => !s.seite) ?? organe[0];
    return { id: o.id, latein: o.latein, deutsch: o.deutsch ?? "", suchbegriffe: o.suchbegriffe ?? [], seite: o.seite ?? null };
  });
/** Kamera 0,5 m vor die Mitte des Organs; gibt seine Bildschirmposition zurück. */
const blickAufOrgan = (seite, id) =>
  seite.evaluate((id) => {
    const viewer = window.__atlas.viewer;
    const netz = viewer.objekte.get(id);
    const Vektor = viewer.kamera.position.constructor;
    const welt = new Vektor();
    netz.geometry.computeBoundingBox();
    netz.geometry.boundingBox.getCenter(welt);
    netz.localToWorld(welt);
    viewer.setzeKameraZustand({ position: [welt.x, welt.y, welt.z + 0.5], ziel: welt.toArray() });
    return viewer.bildschirmPosition(welt);
  }, id);

test("Organe: Schalter aus, Modell erst beim Einschalten, Antippen wählt, Karte zeigt Latein zuerst", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler, fremde } = await organeOeffnen(t);
  await bereit(seite);
  const organ = await einOrgan(seite);
  assert.equal(await seite.evaluate((id) => window.__atlas.viewer.objekte.has(id), organ.id), false, "beim Start nicht geladen");
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  assert.equal(await organeSchalter(seite).isChecked(), false, "beim Start aus");
  assert.deepEqual(await seite.locator("#ebenen-feld label span").allInnerTexts(), ["Knochen", "Bänder", "Nerven", "Muskeln", "Organe"]);
  await organeSchalter(seite).check();
  await geladen(seite, organ.id);
  await knochenSchalter(seite).uncheck();
  assert.equal(await seite.locator("#blatt-titel").innerText(), "Ebene: Organe", "ohne Knochen gilt der Regler den Organen");
  const p = await blickAufOrgan(seite, organ.id);
  const erster = await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y)[0]?.id, p);
  const typ = await seite.evaluate((id) => window.__atlas.struktur(id)?.typ, erster);
  assert.equal(typ, "organ", "Tippstelle trifft ein Organ");
  await seite.mouse.click(p.x, p.y);
  assert.equal(await auswahl(seite), erster);
  const gewaehlt = await seite.evaluate((id) => window.__atlas.struktur(id), erster);
  const karte = seite.locator("#karte");
  assert.equal(await karte.locator("h2").innerText(), gewaehlt.latein);
  if (gewaehlt.karte?.length || gewaehlt.kern?.length) assert.ok((await karte.locator("ul li").count()) > 0, "Kartenzeilen");
  assert.deepEqual(konsolenfehler, []);
  assert.deepEqual(fremde, []);
});

test("Organe: Suche nach Latein, Deutsch und Suchbegriff wählt das Organ, der Vorschlag trägt das Organ-Symbol", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await organeOeffnen(t);
  await bereit(seite);
  const organ = await einOrgan(seite);
  const feld = seite.locator("#suche");
  for (const text of [organ.latein, organ.deutsch, ...organ.suchbegriffe.slice(0, 1)].filter(Boolean)) {
    await feld.fill(text);
    await seite.waitForFunction(() => document.querySelector("#vorschlaege [role=option]"));
    const ids = await seite.evaluate(() => [...document.querySelectorAll("#vorschlaege [role=option]")].length);
    assert.ok(ids > 0, `Vorschlag zu „${text}“`);
  }
  await feld.fill(organ.latein);
  await seite.waitForFunction(() => document.querySelector("#vorschlaege [role=option] svg.ebene[data-ebene=organe]"));
  await seite.locator("#vorschlaege [role=option] svg.ebene[data-ebene=organe]").first().click();
  await geladen(seite, organ.id);
  const gewaehlt = await auswahl(seite);
  assert.equal(await seite.evaluate((id) => window.__atlas.struktur(id)?.typ, gewaehlt), "organ");
  assert.equal(await organeSchalter(seite).isChecked(), true, "die Ebene geht beim Wählen an");
  assert.deepEqual(konsolenfehler.filter((f) => !/organe\.glb/.test(f)), []);
});

test("Organe: fehlt das Modell, bleibt der Schalter aus, ein Hinweis erscheint und die App läuft weiter", { timeout: 90_000 }, async (t) => {
  const { seite } = await organeOeffnen(t, "fehlt");
  await bereit(seite);
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await organeSchalter(seite).check();
  await seite.locator("#hinweis", { hasText: "Die Organe konnten nicht geladen werden." }).waitFor();
  assert.equal(await organeSchalter(seite).isChecked(), false);
  assert.equal(await organeSchalter(seite).isDisabled(), false, "ein neuer Versuch ist möglich");
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.ebenen.has("organe")), false);
  assert.equal(await knochenSchalter(seite).isChecked(), true, "die anderen Ebenen bleiben");
});

test("Organe: ein Tipp auf die Lunge geht durch die durchsichtige Pleura", { timeout: 90_000, skip: !organeEchtDa }, async (t) => {
  const { seite, konsolenfehler } = await organeOeffnen(t);
  await bereit(seite);
  await seite.getByRole("button", { name: "Durchsicht" }).click();
  await organeSchalter(seite).check();
  await geladen(seite, "pleura");
  await knochenSchalter(seite).uncheck();
  const p = await blickAufOrgan(seite, "pulmo-dexter");
  const treffer = await seite.evaluate(({ x, y }) => window.__atlas.viewer.strahl(x, y).map((t) => t.id), p);
  assert.ok(treffer.includes("pleura"), "die Pleura liegt im Strahl");
  assert.equal(treffer[0], "pulmo-dexter");
  assert.deepEqual(konsolenfehler, []);
});
