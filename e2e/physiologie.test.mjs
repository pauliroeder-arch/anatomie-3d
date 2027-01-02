// „Erklärungen“: Übersicht vom Startbildschirm aus, jeder Film mit Schritten am Modell, Zeichnung und Übung, Schließen mit
// allem wie vorher, Drehen des Geräts, Tastatur, Selbstlauf, „Bewegung reduzieren“.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

async function oeffne(t, { breite = 375, hoehe = 667, still = true, willkommen = false } = {}) {
  const g = await oeffneApp(browser, server.url, {
    breite, hoehe, willkommen, kontext: { hasTouch: true, ...(still && { reducedMotion: "reduce" }) },
  });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  await g.seite.waitForFunction(() => window.__atlas.physiologie);
  return g;
}
const geladen = (seite) => seite.waitForFunction(() => document.querySelector(".physio-lade").textContent === "", null, { timeout: 60_000 });
const starte = async (seite, film) => {
  await seite.evaluate((f) => window.__atlas.physiologie.oeffne(f), film);
  await geladen(seite);
};
const gehe = async (seite, ort) => {
  await seite.evaluate((o) => window.__atlas.physiologie.gehe(o), ort);
  await geladen(seite);
};
const stand = (seite) => seite.evaluate(() => window.__atlas.physiologie.stand());
/** Was zu sehen ist: Ebenen, sichtbare Knoten, Kamera, Region, Auswahl, Weggenommenes. */
const ansicht = (seite) =>
  seite.evaluate(() => {
    const a = window.__atlas;
    const runde = (l) => l.map((x) => Math.round(x * 1000) / 1000);
    const k = a.viewer.kameraZustand();
    return {
      ebenen: a.ebenenAn(), region: a.region(), auswahl: a.auswahl(), weg: a.weggenommen(), kamera: [runde(k.position), runde(k.ziel)],
      sichtbar: [...a.viewer.objekte].filter(([, n]) => n.visible && a.ebenenAn()[n.userData.ebene]).map(([id]) => id).sort(),
      versatz: a.viewer.kamera.view?.enabled ? [a.viewer.kamera.view.offsetX, a.viewer.kamera.view.offsetY] : null,
    };
  });

const FILME = ["patellarsehnenreflex", "muskelkontraktion", "knochenheilung", "nerv", "herzschlag", "atmung", "verdauung", "niere", "proteine"];

test("Übersicht: vom Startbildschirm in den Film und Stufe für Stufe zurück, auch mit Escape und Zurück-Geste", { timeout: 100_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t, { willkommen: true });
  const start = () => seite.evaluate(() => window.__atlas.startseite.offen());
  const inListe = async (wo) => {
    await seite.getByRole("dialog", { name: "Erklärungen", exact: true }).waitFor();
    assert.equal(await seite.evaluate(() => window.__atlas.physiologie.stand()), null, wo);
    assert.equal(await seite.locator("#physio-weiter").isVisible(), false, wo);
  };
  const film = seite.locator('[data-film="muskelkontraktion"]');
  await seite.locator("#startseite-erklaerungen").click();
  await inListe("vom Start");
  assert.equal(await start(), false);
  const { lektionen } = JSON.parse(await readFile(new URL("../app/data/physiologie.json", import.meta.url), "utf8"));
  assert.deepEqual(await seite.locator("[data-film]").evaluateAll((k) => k.map((b) => b.dataset.film)), FILME, "alle Filme, in der Reihenfolge der Daten");
  assert.deepEqual(await seite.locator(".physio-liste h3").allTextContents(), [...new Set(lektionen.map((l) => l.gruppe))]);
  assert.deepEqual(await seite.locator(".physio-liste strong").allTextContents(), lektionen.map((l) => l.titel));
  for (const zurueck of [() => seite.locator("#physio-zu").click(), () => seite.keyboard.press("Escape"), () => seite.goBack()]) {
    await film.click();
    await seite.getByRole("dialog", { name: "Erklärung: Wie sich ein Muskel verkürzt" }).waitFor();
    await geladen(seite);
    await seite.locator("#physio-weiter").click();
    await zurueck();
    await inListe(String(zurueck));
    assert.equal(await seite.evaluate(() => document.activeElement.dataset.film), "muskelkontraktion", "der Fokus steht auf dem Film von eben");
  }
  for (const zurueck of [() => seite.goBack(), () => seite.keyboard.press("Escape"), () => seite.locator("#physio-zu").click()]) {
    await inListe(String(zurueck));
    await zurueck();
    await seite.locator("#physiologie").waitFor({ state: "hidden" });
    await seite.waitForFunction(() => window.__atlas.startseite.offen());
    await seite.locator("#startseite-erklaerungen").click();
  }
  await inListe("zum Schluss");
  assert.deepEqual(konsolenfehler, []);
});

for (const id of FILME) {
  test(`Film „${id}“: durch alle Schritte bis zur Übung, ohne Wertung im Lernstand`, { timeout: 100_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t);
    const lernstand = () => seite.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.includes("willkommen")).sort()));
    const vorher = await lernstand();
    const l = await seite.evaluate((id) => window.__atlas.physiologie.liste().find((x) => x.id === id), id);
    await starte(seite, id);
    const blatt = seite.getByRole("dialog", { name: `Erklärung: ${l.titel}` });
    await blatt.waitFor();
    assert.equal(await seite.evaluate(() => document.activeElement.id), "physio-titel");
    assert.deepEqual(await seite.getByRole("list", { name: l.ablauf }).locator("small").allTextContents(), l.stationen.map((s) => s.unter));
    const hoehen = new Set();
    for (const [i, s] of l.schritte.entries()) {
      await geladen(seite);
      assert.equal(await seite.locator("#physio-titel").textContent(), s.titel);
      assert.equal(await seite.locator(".physio-zahl").textContent(), `${i + 1} von ${l.schritte.length}`);
      hoehen.add(Math.round((await seite.locator("#physio-weiter").boundingBox()).y));
      const sicht = await seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id).sort());
      assert.deepEqual(sicht, [...s.zeigen].sort(), `Schritt ${i + 1}: nur seine Strukturen, und alle haben eine Form`);
      await seite.locator("#physio-weiter").click();
    }
    assert.equal(hoehen.size, 1, "„Weiter“ bleibt an derselben Stelle");
    // Übung
    const { titel, folge, falsch, fertig } = l.uebung;
    assert.equal(await seite.locator("#physio-titel").textContent(), titel);
    const meldung = seite.locator(".physio-meldung");
    await blatt.getByRole("button", { name: folge[2] }).click();
    assert.equal(await meldung.textContent(), falsch);
    for (const name of folge) await blatt.getByRole("button", { name }).click();
    assert.equal(await meldung.textContent(), fertig);
    await blatt.getByRole("button", { name: "Von vorn" }).click();
    assert.equal((await stand(seite)).ort, 0);
    await blatt.getByRole("button", { name: "Erklärung schließen" }).click();
    await blatt.waitFor({ state: "hidden" });
    assert.equal(await lernstand(), vorher, "keine Wertung");
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Schließen mitten in der Lektion und Zurück-Geste: Ansicht wie vorher", async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(async () => {
    const a = window.__atlas;
    await a.zeigeEbene("nerven", true);
    a.setzeRegion("untere");
    a.viewer.nimmWeg("tibia-l");
    a.waehle("femur-r", { fliegen: false });
    await a.isoliere();
    a.viewer.setzeKameraZustand({ position: [0.4, 0.9, 1.1], ziel: [-0.05, 0.6, 0] });
  });
  await seite.waitForTimeout(400);
  const vorher = await ansicht(seite);
  await starte(seite);
  await gehe(seite, 6);
  assert.notDeepEqual((await ansicht(seite)).sichtbar, vorher.sichtbar);
  await seite.locator("#physio-zu").click();
  await seite.waitForTimeout(400);
  assert.deepEqual(await ansicht(seite), vorher);
  assert.equal(await seite.locator("#karte").isVisible(), true, "Karte der Auswahl ist wieder da");
  // Zurück-Geste
  await starte(seite);
  await seite.locator("#physio-weiter").click();
  await seite.goBack();
  await seite.locator("#physiologie").waitFor({ state: "hidden" });
  await seite.waitForTimeout(400);
  assert.deepEqual(await ansicht(seite), vorher);
  assert.ok(seite.url().startsWith(server.url), "die App bleibt offen");
});

/** Beschriftungen des Schemas: Überschneidungen, abgeschnittene und zu kleine Schrift. */
const pruefeNamen = (seite) =>
  seite.evaluate(() => {
    const feld = document.querySelector(".physio-bild").getBoundingClientRect();
    const texte = [...document.querySelectorAll(".ps text")].map((t) => ({ name: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a }));
    const fehler = [];
    for (const { name, r, px } of texte) {
      if (r.left < feld.left - 0.5 || r.right > feld.right + 0.5 || r.top < feld.top - 2 || r.bottom > feld.bottom + 2) fehler.push(`${name} ragt hinaus`);
      if (px < 10.9) fehler.push(`${name}: ${px} px`);
    }
    for (const [i, a] of texte.entries()) for (const b of texte.slice(i + 1)) if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) fehler.push(`${a.name} über ${b.name}`);
    return { fehler, anzahl: texte.length };
  });
/** Blatt und Knöpfe ganz im Bild, daneben oder darüber ein freier Teil, in dessen Mitte die Kamera zielt. */
const pruefeLage = (seite) =>
  seite.evaluate(() => {
    const b = document.getElementById("physiologie").getBoundingClientRect();
    const fehler = [];
    for (const k of document.querySelectorAll("#physiologie .physio-fuss button:not([hidden]), #physio-zu")) {
      const r = k.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) fehler.push(`${k.textContent || k.ariaLabel}: ${r.width}×${r.height}`);
      if (r.left < b.left || r.right > b.right || r.bottom > innerHeight || r.right > innerWidth) fehler.push(`${k.textContent || k.ariaLabel} ragt hinaus`);
    }
    const rumpf = document.querySelector(".physio-rumpf");
    if (rumpf.scrollHeight > rumpf.clientHeight + 1) fehler.push(`Inhalt muss gescrollt werden (${rumpf.scrollHeight} statt ${rumpf.clientHeight})`);
    const s = window.__atlas.viewer.steuerung.target;
    const p = window.__atlas.viewer.bildschirmPosition(s);
    if (p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom) fehler.push(`Modell hinter dem Blatt (${p.x}, ${p.y})`);
    const frei = Math.max(b.top * innerWidth, (innerWidth - b.right) * innerHeight, b.left * innerHeight) / (innerWidth * innerHeight);
    if (frei < 0.27) fehler.push(`nur ${Math.round(frei * 100)} % frei`);
    return fehler;
  });

const GROESSEN = [[320, 568], [375, 667], [667, 375], [393, 852], [852, 393], [820, 1180], [1180, 820]];

test("Übersicht in allen Größen: ganz im Bild, Knöpfe groß genug, kein Text abgeschnitten", { timeout: 100_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 320, hoehe: 568 });
  await seite.evaluate(() => window.__atlas.physiologie.oeffneListe());
  const ganzesModell = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const mitte = v.box.min.clone().add(v.box.max).multiplyScalar(0.5);
    const y = (h) => v.bildschirmPosition(mitte.clone().setY(h)).y;
    const b = document.getElementById("physiologie").getBoundingClientRect();
    return { oben: y(v.box.max.y), unten: y(v.box.min.y), blatt: b.top };
  });
  await seite.waitForTimeout(300);
  const m = await ganzesModell();
  assert.ok(m.oben >= 0 && m.unten <= m.blatt, `das Modell steht ganz über dem Blatt: ${JSON.stringify(m)}`);
  for (const [width, height] of GROESSEN) {
    await seite.setViewportSize({ width, height });
    await seite.waitForTimeout(350);
    const fehler = await seite.evaluate(() => {
      const b = document.getElementById("physiologie").getBoundingClientRect();
      const f = b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth ? ["Blatt ragt hinaus"] : [];
      for (const k of document.querySelectorAll(".physio-liste button, #physio-zu")) {
        k.scrollIntoView({ block: "nearest" }); // auf kleinen Handys scrollt die Liste
        const r = k.getBoundingClientRect();
        if (r.width < 43.5 || r.height < 43.5) f.push(`${k.textContent || k.ariaLabel}: ${r.width}×${r.height}`);
        if (r.left < b.left || r.right > b.right || r.bottom > b.bottom || [...k.querySelectorAll("strong, small")].some((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right - 8)) f.push(`${k.textContent || k.ariaLabel} ragt hinaus`);
      }
      return f;
    });
    assert.deepEqual(fehler, [], `${width}×${height}`);
    // Unten läuft die Liste nur weich aus, solange noch ein Film folgt
    for (const ganzUnten of [true, false]) {
      const [weich, folgt] = await seite.evaluate(async (ganzUnten) => {
        const r = document.querySelector(".physio-rumpf");
        r.scrollTop = ganzUnten ? r.scrollHeight : 0;
        await new Promise((w) => setTimeout(w, 60));
        return [getComputedStyle(r).maskImage !== "none", r.scrollHeight - r.scrollTop - r.clientHeight > 4];
      }, ganzUnten);
      assert.equal(weich, folgt, `${width}×${height}: ${ganzUnten ? "unten" : "oben"}`);
      if (ganzUnten) assert.equal(folgt, false);
    }
  }
});

for (const id of FILME) test(`Alle Größen, „${id}“: Beschriftungen frei, Knöpfe erreichbar, Modell neben oder über dem Blatt; Drehen passt neu ein`, { timeout: 170_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 320, hoehe: 568 });
  await starte(seite, id);
  for (const [width, height] of GROESSEN) {
    await seite.setViewportSize({ width, height }); // die Lektion ist dabei offen, wie beim Drehen des Geräts
    await seite.waitForTimeout(350);
    for (let i = 0; i < 9; i++) {
      await gehe(seite, i);
      const wo = `${width}×${height}, Schritt ${i + 1}`;
      if (i < 8) {
        const { fehler, anzahl } = await pruefeNamen(seite);
        assert.ok(anzahl > 0, wo);
        assert.deepEqual(fehler, [], wo);
      }
      assert.deepEqual(await pruefeLage(seite), [], wo);
    }
  }
});

test("Tastatur: Pfeile, Escape, Quellen; Tasten der App ruhen", async (t) => {
  const { seite } = await oeffne(t, { breite: 1180, hoehe: 820 });
  await starte(seite);
  await seite.keyboard.press("ArrowRight");
  await seite.keyboard.press("ArrowRight");
  await seite.keyboard.press("ArrowLeft");
  assert.equal((await stand(seite)).ort, 1);
  await geladen(seite);
  const ebenen = await seite.evaluate(() => window.__atlas.ebenenAn());
  await seite.keyboard.press("4");
  assert.deepEqual(await seite.evaluate(() => window.__atlas.ebenenAn()), ebenen, "Ebenen-Taste wirkt nicht");
  const blatt = seite.locator("#physiologie");
  await blatt.getByRole("button", { name: "Quellen zu diesem Schritt" }).press("Enter");
  assert.deepEqual(await blatt.getByRole("link").evaluateAll((l) => l.map((a) => a.textContent)), ["Wikipedia: Muskelspindel", "Wikipedia: Patellarsehnenreflex"]);
  await seite.keyboard.press("Escape");
  assert.equal(await blatt.getByRole("link").count(), 0, "Escape schließt zuerst die Quellen");
  assert.equal((await stand(seite)).ort, 1);
  assert.match(await blatt.getByRole("img").getAttribute("aria-label"), /^Schema/);
  for (const name of ["Zurück", "Schritt noch einmal zeigen", "Von selbst weiterlaufen", "Weiter", "Erklärung schließen"]) assert.equal(await blatt.getByRole("button", { name, exact: true }).count(), 1, name);
  await seite.keyboard.press("Escape");
  assert.equal(await stand(seite), null);
});

test("Bewegung: das Signal läuft und kommt an; Selbstlauf an und aus; Tippen ins Modell wählt nichts", async (t) => {
  const { seite } = await oeffne(t, { still: false });
  await starte(seite);
  assert.equal((await stand(seite)).selbst, true, "der Film läuft von selbst los");
  await seite.locator("#physiologie").getByRole("button", { name: "Selbstlauf anhalten" }).click();
  await gehe(seite, 3);
  const synapse = () => seite.evaluate(() => Number(document.querySelector('[data-n="synapse"]').getAttribute("r")));
  assert.ok((await synapse()) < 17, "läuft erst los");
  await seite.waitForFunction(() => document.querySelector('[data-n="synapse"]').getAttribute("r") === "17", null, { timeout: 15_000 });
  const knopf = seite.locator("#physiologie").getByRole("button", { name: "Von selbst weiterlaufen" });
  await knopf.click();
  assert.equal((await stand(seite)).selbst, true);
  await seite.locator("#physiologie").getByRole("button", { name: "Selbstlauf anhalten" }).click();
  assert.equal((await stand(seite)).selbst, false);
  const vorher = await seite.evaluate(() => window.__atlas.weggenommen().length);
  await seite.mouse.dblclick(187, 120);
  assert.equal(await seite.evaluate(() => window.__atlas.auswahl()), null);
  assert.equal(await seite.evaluate(() => window.__atlas.weggenommen().length), vorher);
  assert.equal((await stand(seite)).ort, 3);
});

test("Herzschlag am Modell: das Herz wird beim Auswerfen kleiner, die Kamera bleibt, danach steht alles wie vorher", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await starte(seite, "herzschlag");
  const lage = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const netz = v.objekte.get("cor");
    netz.updateWorldMatrix(true, false);
    const hoehe = v.box.clone().setFromObject(netz);
    return { matrix: [...netz.matrix.elements], hoehe: hoehe.max.y - hoehe.min.y, mitte: (hoehe.max.y + hoehe.min.y) / 2, abstand: v.kamera.position.distanceTo(v.steuerung.target) };
  });
  const ruhe = await lage(); // Schritt 1 endet mit vollen Kammern
  await gehe(seite, 3);
  const voll = await lage();
  await gehe(seite, 5);
  const leer = await lage();
  assert.ok(Math.abs(voll.hoehe - ruhe.hoehe) < 1e-6);
  assert.ok(leer.hoehe < voll.hoehe * 0.94 && leer.hoehe > voll.hoehe * 0.9, `${leer.hoehe} statt ${voll.hoehe}`);
  assert.ok(Math.abs(leer.mitte - voll.mitte) < 1e-4, "es schlägt um seine Mitte");
  assert.ok(Math.abs(leer.abstand - voll.abstand) < 0.01 * voll.abstand, "die Kamera zuckt nicht mit");
  await seite.evaluate(() => window.__atlas.physiologie.schliesse());
  assert.deepEqual((await lage()).matrix, ruhe.matrix);
  assert.deepEqual(konsolenfehler, []);
});

test("Atmung am Modell: Zwerchfell sinkt, Rippen steigen, die Kamera bleibt; nach dem Film und beim Filmwechsel steht alles wie vorher", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await starte(seite, "atmung");
  const lage = () => seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const oben = (id) => { const n = v.objekte.get(id); n.updateWorldMatrix(true, false); return v.box.clone().setFromObject(n, true).max; }; // Punkt für Punkt, nicht nur der Hüllquader
    const [brustbein, zwerchfell, rippe] = ["corpus-sterni", "diaphragma", "costa-6-r"].map(oben);
    return { brustbein: brustbein.y, vorn: brustbein.z, kuppel: zwerchfell.y, wirbel: rippe.y, abstand: v.kamera.position.distanceTo(v.steuerung.target),
      matrizen: ["costa-6-r", "cartilago-costalis-7-l", "corpus-sterni", "diaphragma", "pulmo-dexter", "intercostales-externi-r"].map((id) => [...v.objekte.get(id).matrix.elements]) };
  });
  await gehe(seite, 3); // lädt die Muskeln
  await gehe(seite, 6); // ausgeatmet
  const ruhe = await lage();
  await gehe(seite, 2);
  const tief = await lage();
  assert.ok(ruhe.kuppel - tief.kuppel > 0.02 && Math.abs(tief.brustbein - ruhe.brustbein) < 1e-6, "erst sinkt nur das Zwerchfell");
  await gehe(seite, 3);
  const weit = await lage();
  assert.ok(weit.brustbein - ruhe.brustbein > 0.01 && weit.vorn > ruhe.vorn, "dann steigen die Rippen");
  assert.ok(Math.abs(weit.wirbel - ruhe.wirbel) < 0.004, "hinten bleiben sie stehen");
  assert.ok(Math.abs(weit.abstand - ruhe.abstand) < 0.01 * ruhe.abstand, "die Kamera zuckt nicht mit");
  await starte(seite, "herzschlag"); // ohne vorher zu schließen
  assert.deepEqual((await lage()).matrizen, ruhe.matrizen);
  await seite.evaluate(() => window.__atlas.physiologie.schliesse());
  assert.deepEqual((await lage()).matrizen, ruhe.matrizen);
  assert.deepEqual(konsolenfehler, []);
});

test("Bewegung reduzieren: das Endbild steht sofort", async (t) => {
  const { seite } = await oeffne(t);
  await starte(seite);
  assert.equal((await stand(seite)).selbst, false, "kein Selbstlauf");
  const winkel = await seite.evaluate(() => {
    window.__atlas.physiologie.gehe(5);
    return document.querySelector('[data-n="unter"]').getAttribute("transform");
  });
  assert.match(winkel, /^rotate\(-30 /);
});
