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
