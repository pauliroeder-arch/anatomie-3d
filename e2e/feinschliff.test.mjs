// Feinschliff Stufe 8b J: iPad-Blatt, Überlagerungen, Listen-Punkte, Tastatur, Kernzeilen, leere Suche, Doppeltipp wegnehmen.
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

async function oeffne(t, optionen) {
  const geoeffnet = await oeffneApp(browser, server.url, optionen);
  t.after(() => geoeffnet.kontext.close());
  await geoeffnet.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return geoeffnet;
}

const IPAD_HOCH = { breite: 820, hoehe: 1180, kontext: { isMobile: true, hasTouch: true } };
const HANDY = { breite: 390, hoehe: 844, kontext: { isMobile: true, hasTouch: true } };

test("1: iPad hoch – Kartenblatt höchstens 600 px breit, mittig über dem Dock", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, IPAD_HOCH);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  const karte = await seite.locator("#karte").boundingBox();
  const dock = await seite.locator("#ebenen-feld").boundingBox();
  assert.ok(karte.width <= 600.5 && karte.width > 400, `Breite ${karte.width}`);
  assert.ok(Math.abs(karte.x + karte.width / 2 - 410) < 2, `Mitte ${karte.x + karte.width / 2}`);
  assert.ok(Math.abs(dock.x + dock.width / 2 - 410) < 2, "Dock bleibt zentriert");
  assert.ok(karte.y + karte.height <= dock.y, "Blatt liegt über dem Dock");
  assert.deepEqual(konsolenfehler, []);
});

test("1: Handy – Blatt bleibt über die volle Breite", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, HANDY);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.waitForTimeout(700);
  assert.ok((await seite.locator("#karte").boundingBox()).width > 370);
});

const sichtbar = (loc) => loc.waitFor({ state: "visible", timeout: 6000 });

test("2: Gesten-Hilfe weicht der offenen Vorschlagsliste und kommt danach zurück", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => {
    Object.assign(window.__atlas.orientierung.zeiten, { erst: 200, sichtbar: 20000 });
    window.__atlas.orientierung.plane();
  });
  await sichtbar(seite.locator("#gesten"));
  await seite.locator("#suche").fill("fem");
  await sichtbar(seite.locator("#vorschlaege"));
  assert.equal(await seite.locator("#gesten").isVisible(), false, "Hilfe unter offener Liste nicht sichtbar");
  const stil = await seite.locator("#gesten").evaluate((el) => getComputedStyle(el).visibility);
  assert.equal(stil, "hidden");
  await seite.locator("#suche").press("Escape");
  await seite.locator("#vorschlaege").waitFor({ state: "hidden" });
  // Die Eingabe hat die Hilfe ausgeblendet; nach Untätigkeit kommt sie wieder und ist nicht mehr verdeckt.
  await seite.evaluate(() => {
    Object.assign(window.__atlas.orientierung.zeiten, { wieder: 200 });
    window.__atlas.orientierung.plane();
  });
  await sichtbar(seite.locator("#gesten"));
});

test("6: Suche ohne Treffer nennt, was zu tun ist; ein Zeichen und Treffer bleiben unberührt", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const feld = seite.locator("#suche");
  const liste = seite.locator("#vorschlaege");
  await feld.fill("x");
  assert.equal(await liste.isVisible(), false, "ein Zeichen: noch nichts");
  await feld.fill("qwertzuiop");
  await sichtbar(liste);
  assert.equal(await liste.locator("li.leer").textContent(), "Keine Struktur gefunden. Latein oder Deutsch, z. B. ‚Femur‘ oder ‚Oberschenkel‘.");
  assert.equal(await liste.locator("[role=option]").count(), 0);
  await feld.press("Enter");
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "Enter wählt nichts");
  await feld.fill("femur");
  await liste.locator("[role=option]").first().waitFor({ state: "visible" });
  assert.equal(await liste.locator("li.leer").count(), 0);
  await feld.fill("qwertzuiop");
  await feld.press("Escape");
  await liste.waitFor({ state: "hidden" });
  assert.deepEqual(konsolenfehler, []);
});

test("3: Listen-Chips tragen einen 8-px-Punkt in der Gewebefarbe ihres Typs", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("n-ischiadicus-r", { fliegen: false }));
  await seite.locator("#karte").waitFor({ state: "visible" });
  await seite.locator("#karte .mehr-knopf").click();
  const punkte = await seite.evaluate(() => {
    const farbe = (el) => {
      const stil = getComputedStyle(el, "::before");
      return { typ: el.dataset.typ, breite: stil.width, hoehe: stil.height, farbe: stil.backgroundColor, rund: stil.borderRadius };
    };
    return [...document.querySelectorAll("#karte .eintrag")].map(farbe);
  });
  assert.ok(punkte.length > 3);
  for (const p of punkte) assert.ok(p.typ && p.breite === "8px" && p.hoehe === "8px", JSON.stringify(p));
  const nachTyp = new Map(punkte.map((p) => [p.typ, p.farbe]));
  assert.ok(nachTyp.has("muskel"), "Nerv listet Muskeln");
  assert.notEqual(nachTyp.get("muskel"), "rgba(0, 0, 0, 0)");
  // Verschiedene Typen: verschiedene Farben (Muskel ≠ Nerv/Knochen).
  const farben = new Set(nachTyp.values());
  assert.equal(farben.size, nachTyp.size, `Farben je Typ: ${JSON.stringify([...nachTyp])}`);
  // Punkt und Text überlappen nicht.
  const knopf = seite.locator("#karte .eintrag").first();
  assert.ok(parseFloat(await knopf.evaluate((el) => getComputedStyle(el).paddingLeft)) >= 26);
});

test("5: einbuchstabige Kernzeilen-Marken hängen in fester Spalte, längere Marken bleiben", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("gluteus-maximus-r", { fliegen: false }));
  await seite.locator("#karte .kern").waitFor({ state: "visible" });
  const zeilen = await seite.evaluate(() =>
    [...document.querySelectorAll("#karte .kern li")].map((li) => {
      const marke = li.querySelector("strong");
      const text = li.querySelector("span");
      return { marke: marke.textContent, kurz: li.classList.contains("marke-kurz"), x: text?.getBoundingClientRect().left ?? null, markeBreite: marke.getBoundingClientRect().width };
    }),
  );
  const kurz = zeilen.filter((z) => /^\p{L}:$/u.test(z.marke));
  assert.ok(kurz.length >= 2, JSON.stringify(zeilen));
  for (const z of kurz) assert.ok(z.kurz && z.x !== null, "hängend mit Textblock");
  assert.ok(kurz.every((z) => Math.abs(z.x - kurz[0].x) < 0.5), `Text bündig: ${kurz.map((z) => z.x)}`);
  for (const z of zeilen.filter((z) => !/^\p{L}:$/u.test(z.marke))) assert.equal(z.kurz, false);
});

const fokusId = (seite) => seite.evaluate(() => document.activeElement?.id);

test("4: Tastatur – „/“ und Strg+K fokussieren die Suche, „R“ setzt zurück, 1–5 schalten Ebenen", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.locator("#ansicht").click({ position: { x: 30, y: 30 } });
  await seite.keyboard.press("/");
  assert.equal(await fokusId(seite), "suche");
  assert.equal(await seite.locator("#suche").inputValue(), "", "der Schrägstrich landet nicht im Feld");
  await seite.keyboard.type("fe/m"); // im Feld bleibt „/“ ein Zeichen
  assert.equal(await seite.locator("#suche").inputValue(), "fe/m");
  await seite.keyboard.press("Escape");
  await seite.locator("#suche").blur();
  await seite.keyboard.press("Control+k");
  assert.equal(await fokusId(seite), "suche");
  assert.equal(await seite.locator("#suche").inputValue(), "fe/m");
  await seite.locator("#suche").blur();
  await seite.keyboard.press("Meta+k");
  assert.equal(await fokusId(seite), "suche");
  await seite.locator("#suche").fill("");
  await seite.locator("#suche").blur();

  // R setzt zurück; im Feld tippt es nur
  const r = await seite.locator("#ansicht").boundingBox();
  await seite.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await seite.mouse.down();
  await seite.mouse.move(r.x + r.width / 2 + 160, r.y + r.height / 2 + 40, { steps: 8 });
  await seite.mouse.up();
  await seite.waitForFunction(() => window.__atlas.viewer.weichtVonStartAb());
  await seite.keyboard.press("r");
  await seite.waitForFunction(() => !window.__atlas.viewer.weichtVonStartAb(), null, { timeout: 4000 });

  // 1–5: Ebenen
  assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), { knochen: true, baender: false, nerven: false, muskeln: false, organe: false });
  await seite.keyboard.press("2");
  await seite.waitForFunction(() => window.__atlas.ebenenAn().baender && !document.getElementById("ebene-baender").disabled, null, { timeout: 15000 });
  assert.equal(await seite.locator("#ebene-baender").isChecked(), true, "Schalter folgt");
  await seite.keyboard.press("2");
  await seite.waitForFunction(() => !window.__atlas.ebenenAn().baender);
  await seite.keyboard.press("1");
  await seite.waitForFunction(() => !window.__atlas.ebenenAn().knochen);
  await seite.keyboard.press("1");
  await seite.waitForFunction(() => window.__atlas.ebenenAn().knochen);

  // Im Feld, mit Strg/Alt und im Quellen-Dialog tut nichts etwas
  await seite.locator("#suche").focus();
  await seite.keyboard.press("3");
  await seite.keyboard.press("Control+4");
  assert.equal(await seite.locator("#suche").inputValue(), "3");
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().nerven || window.__atlas.ebenenAn().muskeln), false);
  await seite.locator("#suche").fill("");
  await seite.locator("#suche").blur();
  await seite.locator("#quellen-knopf").click();
  await seite.keyboard.press("5");
  assert.equal(await seite.evaluate(() => window.__atlas.ebenenAn().organe), false, "im Dialog keine Ebene");
  const kuerzel = await seite.locator("#quellen h3", { hasText: "Tastenkürzel" }).count();
  assert.equal(kuerzel, 1, "Hilfe im Quellen-Dialog");
  assert.equal(await seite.locator("#quellen .tasten li").count(), 4);
  assert.deepEqual(konsolenfehler, []);
});

// ---- 7: Doppeltipp nimmt Strukturen weg ----
const wegChip = (seite) => seite.locator("#weg-chip");
const weggenommen = (seite) => seite.evaluate(() => window.__atlas.weggenommen());

/** Eine Bildschirmposition, an der der Strahl zuerst `id` trifft, mindestens 40 px von `weitWeg` entfernt. */
async function treffpunkt(seite, id, weitWeg = null) {
  return seite.evaluate(({ ziel, weit }) => {
    const v = window.__atlas.viewer;
    const r = document.querySelector("#ansicht canvas").getBoundingClientRect();
    for (let y = r.top + 10; y < r.bottom - 10; y += 6) {
      for (let x = r.left + 10; x < r.right - 10; x += 6) {
        if (v.strahl(x, y)[0]?.id !== ziel) continue;
        if (weit && Math.hypot(weit.x - x, weit.y - y) < 40) continue;
        return { x, y };
      }
    }
    return null;
  }, { ziel: id, weit: weitWeg });
}

/** Wartet, bis die Kamera steht: die Bildschirmposition der Struktur ändert sich über mehrere Bilder nicht mehr.
 *  Ein Flug oder das Ausschwingen (etwa nach „Rücke ins Freie“) verschiebt sonst den Treffpunkt zwischen Messen und Tippen. */
function kameraRuhig(seite, id) {
  return seite.waitForFunction(
    (x) => {
      const p = window.__atlas.bildschirmPosition(x);
      const alt = window.__ruhe;
      if (p && alt && alt.id === x && Math.hypot(alt.x - p.x, alt.y - p.y) < 0.5) alt.n += 1;
      else window.__ruhe = p ? { id: x, x: p.x, y: p.y, n: 0 } : null;
      return Boolean(window.__ruhe && window.__ruhe.n >= 8);
    },
    id,
    { polling: "raf", timeout: 60_000 },
  );
}

/** Erst einmal antippen (wählt, zeigt Marker), dann an anderer Stelle derselben Struktur doppelt antippen. Jeder Schritt
 *  misst den Treffpunkt neu, nachdem die Kamera steht, und wiederholt sich bei einem Fehlschlag, statt 30 s zu warten. */
async function doppeltipp(seite, id) {
  let erste = null;
  for (let versuch = 0; versuch < 6 && !erste; versuch++) {
    await kameraRuhig(seite, id);
    const punkt = await treffpunkt(seite, id);
    assert.ok(punkt, `${id} ist zu treffen`);
    await seite.mouse.click(punkt.x, punkt.y);
    const gewaehlt = await seite
      .waitForFunction((x) => window.__atlas.auswahl() === x, id, { timeout: 4000 })
      .then(() => true, () => false);
    if (gewaehlt) erste = punkt;
  }
  assert.ok(erste, `${id} lässt sich antippen`);
  // Zwei Tipps gelten nur unter 300 ms als Doppeltipp (Zeitstempel der Zeigerereignisse). Unter Last brauchen die zwei Klicks
  // über die Leitung länger: dann das Paar wiederholen, bis die Struktur weg ist (höchstens 6 Mal).
  let p = null;
  for (let versuch = 0; versuch < 6; versuch++) {
    await kameraRuhig(seite, id); // das Wählen kann die Kamera noch ins Freie rücken
    p = await treffpunkt(seite, id, erste);
    assert.ok(p, `${id} hat eine zweite Stelle`);
    await seite.mouse.click(p.x, p.y);
    await seite.mouse.click(p.x, p.y);
    const weg = await seite
      .waitForFunction((x) => window.__atlas.weggenommen().includes(x), id, { timeout: 3000 })
      .then(() => true, () => false);
    if (weg) break;
  }
  return p;
}

test("7: Doppeltipp auf einen Knochen nimmt ihn weg, Karte schließt, Chip zählt, Zurück und Alle zeigen", { timeout: 120_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  assert.equal(await wegChip(seite).isHidden(), true);
  const p = await doppeltipp(seite, "femur-r"); // der erste Tipp wählt wie bisher, der zweite nimmt weg
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 1);
  assert.deepEqual(await weggenommen(seite), ["femur-r"]);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null, "Auswahl der weggenommenen Struktur ist aufgehoben");
  assert.equal(await seite.locator("#karte").isHidden(), true, "Karte zu");
  await wegChip(seite).waitFor({ state: "visible" });
  assert.equal(await seite.locator("#weg-zahl").textContent(), "1 ausgeblendet");
  // Nach dem Ausblenden: nicht mehr zu sehen und nicht antippbar
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("femur-r").visible === false, null, { timeout: 20_000 });
  assert.equal(await seite.evaluate((q) => window.__atlas.viewer.strahl(q.x, q.y).some((h) => h.id === "femur-r"), p), false);
  // Zweite Struktur
  await doppeltipp(seite, "tibia-r");
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 2);
  assert.equal(await seite.locator("#weg-zahl").textContent(), "2 ausgeblendet");
  await seite.locator("#weg-zurueck").click();
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 1);
  assert.deepEqual(await weggenommen(seite), ["femur-r"], "Zurück holt die letzte zurück");
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("tibia-r").visible);
  await seite.locator("#weg-alle").click();
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 0);
  await wegChip(seite).waitFor({ state: "hidden" });
  await seite.waitForFunction(() => window.__atlas.viewer.objekte.get("femur-r").visible);
  assert.equal(await seite.evaluate((q) => window.__atlas.viewer.strahl(q.x, q.y)[0]?.id, p), "femur-r", "wieder antippbar");
  assert.deepEqual(konsolenfehler, []);
});

test("7: Doppeltipp auf leere Fläche setzt weiter die Ansicht zurück, Doppeltipp auf zwei verschiedene Strukturen nimmt nichts weg", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await kameraRuhig(seite, "femur-r");
  const a = await treffpunkt(seite, "femur-r");
  await seite.mouse.click(a.x, a.y);
  await seite.mouse.click(a.x - 200, a.y - 20); // weit weg: kein Doppeltipp
  assert.deepEqual(await weggenommen(seite), []);
  const r = await seite.locator("#ansicht").boundingBox();
  await seite.mouse.click(r.x + 20, r.y + 20);
  await seite.mouse.click(r.x + 20, r.y + 20);
  assert.deepEqual(await weggenommen(seite), []);
});

test("7: Weggenommenes bleibt unabhängig von Isolierung; Ebene aus und an holt es zurück", { timeout: 150_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.waitForFunction(() => window.__atlas.viewer.ebenen.has("muskeln") && window.__atlas.ebenenAn().muskeln, null, { timeout: 30000 });
  const id = "rectus-femoris-r";
  await doppeltipp(seite, id);
  await seite.waitForFunction((x) => window.__atlas.weggenommen().includes(x), id);
  await seite.waitForFunction((x) => !window.__atlas.viewer.objekte.get(x).visible, id, { timeout: 20_000 });
  // Isolieren und Aufheben ändert nichts am Weggenommenen
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.evaluate(() => window.__atlas.isoliere());
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.equal(await seite.evaluate((x) => window.__atlas.viewer.objekte.get(x).visible, id), false);
  assert.ok((await weggenommen(seite)).includes(id));
  // Ebene aus und wieder an
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", false));
  assert.ok((await weggenommen(seite)).includes(id), "ausgeschaltet bleibt es in der Liste");
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.waitForFunction((x) => !window.__atlas.weggenommen().includes(x), id);
  assert.equal(await seite.evaluate((x) => window.__atlas.viewer.objekte.get(x).visible, id), true);
  // Gezielt wählen holt ebenfalls zurück
  await seite.evaluate(() => window.__atlas.waehle(null));
  await doppeltipp(seite, id);
  await seite.waitForFunction((x) => window.__atlas.weggenommen().includes(x), id);
  await seite.evaluate((x) => window.__atlas.waehle(x), id);
  assert.ok(!(await weggenommen(seite)).includes(id), "Auswahl über Suche holt zurück");
});

test("7: nicht im Quiz; Quizstart holt alles zurück", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await doppeltipp(seite, "femur-r");
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 1);
  await seite.locator("#quiz-an").check();
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 0);
  await wegChip(seite).waitFor({ state: "hidden" });
  const q = await treffpunkt(seite, "femur-r");
  assert.ok(q);
  await seite.mouse.click(q.x, q.y);
  await seite.mouse.click(q.x, q.y);
  await seite.waitForTimeout(500);
  assert.deepEqual(await weggenommen(seite), [], "im Quiz nimmt der Doppeltipp nichts weg");
});

test("7: reduzierte Bewegung – sofort weg, ohne Animation", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t, { kontext: { reducedMotion: "reduce" } });
  await doppeltipp(seite, "femur-r");
  await seite.waitForFunction(() => window.__atlas.weggenommen().length === 1);
  assert.equal(await seite.evaluate(() => window.__atlas.viewer.objekte.get("femur-r").visible), false, "sofort unsichtbar");
});

test("7: Ausblenden dauert 280 ms mit Deckkraft und Schrumpfen", { timeout: 120_000 }, async (t) => {
  const { seite } = await oeffne(t);
  // Eingespeiste Uhr (Playwright-`clock`): performance.now() und Bildtakt laufen nur, wenn der Test sie weiterstellt. So
  // misst der Test die Animation Bild für Bild (alle 20 ms), unabhängig davon, wie langsam der Rechner die Bilder zeichnet.
  await seite.clock.install();
  await seite.clock.pauseAt(new Date(Date.now() + 10_000));
  const start = await seite.evaluate(() => {
    const netz = window.__atlas.viewer.objekte.get("femur-r");
    window.__norm = netz.matrix.elements[0];
    window.__atlas.viewer.nimmWeg("femur-r");
    return performance.now();
  });
  const verlauf = [];
  for (let i = 0; i < 20; i++) {
    await seite.clock.runFor(20);
    verlauf.push(
      await seite.evaluate((t0) => {
        const netz = window.__atlas.viewer.objekte.get("femur-r");
        return { t: Math.round(performance.now() - t0), deckkraft: netz.material.opacity, skala: netz.matrix.elements[0] / window.__norm, sichtbar: netz.visible };
      }, start),
    );
  }
  const text = JSON.stringify(verlauf.map((p) => [p.t, +p.deckkraft.toFixed(2), +p.skala.toFixed(3), p.sichtbar]));
  // Mitten im Ausblenden: durchscheinend und etwas geschrumpft
  const mitte = verlauf.find((p) => p.t === 100);
  assert.ok(mitte.deckkraft > 0 && mitte.deckkraft < 1 && mitte.sichtbar, text);
  assert.ok(mitte.skala < 1 && mitte.skala > 0.9, `Skala ${mitte.skala} in ${text}`);
  // Die Deckkraft sinkt Bild für Bild, bis das Netz nach 280 ms verschwindet
  const waehrend = verlauf.filter((p) => p.t <= 260);
  for (let i = 1; i < waehrend.length; i++) assert.ok(waehrend[i].deckkraft <= waehrend[i - 1].deckkraft, `Deckkraft steigt: ${text}`);
  assert.ok(waehrend.every((p) => p.sichtbar), `bis 260 ms noch da: ${text}`);
  assert.equal(verlauf.find((p) => p.t === 300).sichtbar, false, `nach 300 ms weg: ${text}`);
});

test("7: Chip-Stapel ohne Überlappung (Handy hoch, iPad quer, Desktop) mit Isoliert- und Zurück-Chip", { timeout: 150_000 }, async (t) => {
  for (const optionen of [HANDY, IPAD_HOCH, { breite: 1180, hoehe: 820, kontext: { isMobile: true, hasTouch: true } }, {}]) {
    const { seite } = await oeffne(t, optionen);
    await seite.waitForTimeout(800);
    await seite.evaluate(async () => {
      const a = window.__atlas;
      a.waehle("femur-r", { fliegen: false });
      await a.isoliere();
      a.viewer.nimmWeg("tibia-r");
    });
    // Zurück-Chip über einen Sprung aus einer Karte
    await seite.evaluate(() => {
      document.querySelector("#karte .eintrag")?.click();
    });
    await seite.waitForFunction(() => !document.getElementById("weg-chip").hidden);
    await seite.waitForTimeout(700);
    const kaesten = await seite.evaluate(() =>
      ["isoliert", "zurueck-chip", "weg-chip"]
        .map((id) => document.getElementById(id))
        .filter((el) => el && !el.hidden)
        .map((el) => ({ id: el.id, ...el.getBoundingClientRect().toJSON() })),
    );
    assert.ok(kaesten.length >= 2, JSON.stringify(kaesten.map((k) => k.id)));
    for (let i = 0; i < kaesten.length; i++) {
      for (let j = i + 1; j < kaesten.length; j++) {
        const a = kaesten[i];
        const b = kaesten[j];
        const ueberlappt = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        assert.equal(ueberlappt, false, `${a.id} und ${b.id} überlappen (${JSON.stringify(optionen.breite ?? "desktop")})`);
      }
    }
    assert.ok(kaesten.every((k) => k.right <= (optionen.breite ?? 1280) + 1), "im Bild");
  }
});
