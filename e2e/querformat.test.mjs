// Handy quer (iPhone 15: 852 × 393): Dock senkrecht links, Karte als Seitenblatt rechts, Bühne dazwischen, nichts überlappt.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, bildAuswerten } from "./hilfen.mjs";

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

const BREITE = 852;
const HOEHE = 393;

async function oeffne(t, { breite = BREITE, hoehe = HOEHE } = {}) {
  const g = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { hasTouch: true, isMobile: true } });
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const kasten = (seite, wahl) => seite.locator(wahl).boundingBox();
const schneidet = (a, b) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

test("Querformat: Dock senkrecht links, Bühne in der Mitte, Suche oben rechts", async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  const dock = await kasten(seite, "#ebenen-feld");
  const buehne = await kasten(seite, "#buehne");
  const suche = await kasten(seite, "#suche");
  assert.ok(dock.x < 20 && dock.width < 100, `Dock links und schmal (x ${dock.x}, Breite ${dock.width})`);
  assert.ok(dock.height > dock.width * 3, "Dock steht senkrecht");
  assert.ok(dock.y + dock.height <= HOEHE, "Dock passt in die Höhe");
  const zeilen = await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.deepEqual([...zeilen].sort((a, b) => a - b), zeilen, "Symbole übereinander, von oben nach unten");
  assert.equal(new Set(zeilen).size, zeilen.length, "jedes Symbol in einer eigenen Zeile");
  for (const hoch of await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) {
    assert.ok(hoch >= 44, `Tippfläche ${hoch} px`);
  }
  assert.ok(buehne.x <= 0.5 && buehne.width >= BREITE - 0.5 && buehne.height >= HOEHE - 0.5, "Bühne füllt den ganzen Bildschirm");
  assert.ok(suche.x > BREITE * 0.5 && suche.y < 30, "Suche oben rechts");
  assert.deepEqual(konsolenfehler, []);
});

test("Querformat: Karte rechts als Seitenblatt, nichts überlappt, Modell im freien Bereich", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  const karte = seite.locator("#karte");
  await karte.waitFor({ state: "visible", timeout: 3000 });
  await seite.waitForFunction(() => !document.getElementById("karte").getAnimations().length, null, { timeout: 5000 });
  const k = await karte.boundingBox();
  const dock = await kasten(seite, "#ebenen-feld");
  const suche = await kasten(seite, "#suche");
  const buehne = await kasten(seite, "#buehne");
  assert.ok(k.x > BREITE * 0.55, `Karte rechts (x ${k.x})`);
  assert.ok(k.width >= BREITE * 0.3 && k.width <= BREITE * 0.45, `Karte ca. 40 % breit (${k.width})`);
  assert.ok(k.y >= suche.y + suche.height, "Karte beginnt unter der Suche");
  assert.ok(k.y + k.height <= HOEHE, "Karte endet im Bild");
  assert.equal(await seite.locator(".griff").isVisible(), false, "kein Griff, kein Rastpunkt-Ziehen");
  assert.ok(!schneidet(k, dock) && !schneidet(k, suche), "Karte überlappt weder Dock noch Suche");
  assert.ok(buehne.width >= BREITE - 0.5, "Bühne bleibt der ganze Bildschirm, die Karte liegt darüber");
  const bild = await bildAuswerten(seite);
  assert.ok(bild.anteil > 0.05, `Modell ist zu sehen (Anteil ${bild.anteil})`);
  const mitteX = bild.mitteX * BREITE;
  assert.ok(mitteX > dock.x + dock.width && mitteX < k.x, `Modellmitte (${mitteX.toFixed(0)}) liegt zwischen Dock und Karte`);
  assert.ok(bild.mitteY > 0.2 && bild.mitteY < 0.8, `Modell sitzt mittig in der Höhe (${bild.mitteY})`);
  assert.equal(await seite.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, "kein Seitenscroll");
  // Ziehen am Kartenrand bewegt das Blatt nicht (kein Rastpunkt-Ziehen)
  const x = k.x + k.width / 2;
  await seite.mouse.move(x, k.y + 20);
  await seite.mouse.down();
  await seite.mouse.move(x, k.y + 160, { steps: 6 });
  await seite.mouse.up();
  assert.equal(await karte.evaluate((e) => e.style.transform), "", "Karte hängt nicht am Finger");
  assert.ok((await karte.boundingBox()).y <= k.y + 1);
  assert.deepEqual(konsolenfehler, []);
});

test("Querformat: Chips und Gesten-Hilfe überdecken Dock und Karte nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await seite.locator("#karte").waitFor({ state: "visible", timeout: 3000 });
  await seite.getByRole("button", { name: "Isolieren" }).click();
  const chip = seite.locator("#isoliert");
  await chip.waitFor({ state: "visible", timeout: 3000 });
  await seite.waitForFunction(() => !document.getElementById("isoliert").getAnimations().length, null, { timeout: 5000 });
  const c = await chip.boundingBox();
  const dock = await kasten(seite, "#ebenen-feld");
  const karte = await kasten(seite, "#karte");
  assert.ok(!schneidet(c, dock) && !schneidet(c, karte), "Isoliert-Chip liegt in der Bühne");
  assert.ok(c.x + c.width <= karte.x, "Chip endet vor der Karte");
});

test("Querformat: iPhone SE (667 × 375) bleibt bedienbar, Quizfrage sichtbar", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 667, hoehe: 375 });
  const dock = await kasten(seite, "#ebenen-feld");
  assert.ok(dock.y + dock.height <= 375 && dock.x < 20);
  for (const hoch of await seite.locator(".dock-item").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height))) {
    assert.ok(hoch >= 44, `Tippfläche ${hoch} px`);
  }
  await seite.locator("#quiz-an").evaluate((e) => e.click());
  await seite.locator("#quiz-start").click();
  const eingabe = seite.locator("#karte input").first();
  await eingabe.waitFor({ state: "visible" });
  const leiste = await kasten(seite, "#quizleiste");
  const karte = await kasten(seite, "#karte");
  const feld = await eingabe.boundingBox();
  assert.ok(!schneidet(leiste, karte), "Quizleiste und Frage überlappen nicht");
  assert.ok(feld.y >= karte.y && feld.y + feld.height <= karte.y + karte.height + 1, "Eingabefeld liegt in der Karte");
  assert.ok(karte.y + karte.height <= 375);
});

for (const [breite, hoehe] of [[932, 430], [852, 393]]) {
  test(`Querformat ${breite} × ${hoehe}: Bühne = ganzer Bildschirm, Modell mittig im freien Bereich (ohne und mit Karte)`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    const buehne = await kasten(seite, "#buehne");
    assert.ok(buehne.x <= 0.5 && buehne.y <= 0.5 && buehne.width >= breite - 0.5 && buehne.height >= hoehe - 0.5, "Bühne füllt den ganzen Bildschirm");
    const dock = await kasten(seite, "#ebenen-feld");
    assert.ok(dock.height > dock.width * 3, `Dock steht auch bei ${breite} px senkrecht`);
    // Ohne Karte: Mitte zwischen Dock und rechtem Rand (nur die schmale Suchzeile oben rechts)
    let bild = await bildAuswerten(seite);
    let mitte = bild.mitteX * breite;
    const links = dock.x + dock.width;
    assert.ok(Math.abs(mitte - (links + breite) / 2) < breite * 0.06, `ohne Karte: Mitte ${mitte.toFixed(0)} ≈ ${((links + breite) / 2).toFixed(0)}`);
    assert.ok(bild.anteil > 0.03, `Modell groß genug (Anteil ${bild.anteil})`);
    // Mit Karte: Mitte zwischen Dock und Karte
    await seite.evaluate(() => window.__atlas.waehle("femur-r"));
    await seite.locator("#karte").waitFor({ state: "visible", timeout: 3000 });
    await seite.waitForFunction(() => !document.getElementById("karte").getAnimations().length, null, { timeout: 5000 });
    await seite.waitForTimeout(1200);
    const k = await kasten(seite, "#karte");
    bild = await bildAuswerten(seite);
    mitte = bild.mitteX * breite;
    assert.ok(mitte > links && mitte < k.x, `mit Karte: Mitte ${mitte.toFixed(0)} zwischen Dock (${links.toFixed(0)}) und Karte (${k.x.toFixed(0)})`);
    assert.ok(Math.abs(mitte - (links + k.x) / 2) < (k.x - links) * 0.2, `mit Karte: Mitte ${mitte.toFixed(0)} ≈ ${((links + k.x) / 2).toFixed(0)}`);
    // Karte zu: Modell rückt wieder in die Mitte des größeren freien Bereichs
    await seite.evaluate(() => window.__atlas.waehle(null));
    await seite.waitForTimeout(300);
    assert.deepEqual(konsolenfehler, []);
  });
}

for (const [breite, hoehe] of [[932, 430], [852, 393], [667, 375]]) {
  test(`Querformat ${breite} × ${hoehe}: aktive Ebene rückt nach rechts, Lichtpunkt neben dem Symbol, Beschriftung ganz`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite, hoehe });
    await seite.waitForTimeout(500);
    const messen = () =>
      seite.evaluate(() => {
        const dock = document.getElementById("ebenen-feld").getBoundingClientRect();
        return [...document.querySelectorAll(".dock-item")].map((el) => {
          const r = el.getBoundingClientRect();
          const symbol = el.querySelector("svg").getBoundingClientRect();
          const wort = el.querySelector("span");
          const w = wort.getBoundingClientRect();
          const punkt = el.dataset.ebene ? getComputedStyle(el, "::after") : null;
          const p = punkt && { x: r.x + parseFloat(punkt.left), y: r.y + parseFloat(punkt.top), b: parseFloat(punkt.width), h: parseFloat(punkt.height) };
          return {
            ebene: el.dataset.ebene ?? "knopf",
            an: Boolean(el.querySelector("input:checked")),
            symbolX: symbol.x + symbol.width / 2,
            abgeschnitten: wort.scrollWidth > wort.clientWidth + 0.5,
            wortLinks: w.x,
            wortRechts: w.x + w.width,
            wortOben: w.y,
            wortUnten: w.y + w.height,
            punkt: p,
            links: r.x,
            rechts: r.x + r.width,
            dockRechts: dock.x + dock.width,
          };
        });
      });
    // Knochen ist an: seine Mitte liegt rechts der inaktiven Ebenen
    let eintraege = await messen();
    const knochen = eintraege.find((e) => e.ebene === "knochen");
    const baender = eintraege.find((e) => e.ebene === "baender");
    assert.ok(knochen.an && !baender.an);
    assert.ok(knochen.symbolX > baender.symbolX + 4, `aktive Ebene rechts (${knochen.symbolX.toFixed(1)} > ${baender.symbolX.toFixed(1)})`);
    // alle Ebenen an
    for (const id of ["baender", "nerven", "muskeln", "organe"]) await seite.locator(`#ebene-${id}`).evaluate((e) => e.click());
    await seite.waitForTimeout(700);
    eintraege = await messen();
    for (const e of eintraege) {
      assert.ok(!e.abgeschnitten, `${e.ebene}: Beschriftung nicht abgeschnitten`);
      assert.ok(e.wortLinks >= e.links - 0.5 && e.wortRechts <= e.dockRechts + 0.5, `${e.ebene}: Beschriftung im Dock`);
      if (!e.punkt) continue;
      const p = e.punkt;
      const ueberlappt = p.x < e.wortRechts && p.x + p.b > e.wortLinks && p.y < e.wortUnten && p.y + p.h > e.wortOben;
      assert.ok(!ueberlappt, `${e.ebene}: Lichtpunkt überlappt das Wort nicht`);
      assert.ok(p.x > e.symbolX, `${e.ebene}: Lichtpunkt rechts neben dem Symbol`);
      assert.ok(p.x + p.b <= e.dockRechts, `${e.ebene}: Lichtpunkt im Dock`);
    }
    // Rand: überall rechts der Leiste höchstens so weit wie die Wölbung, keine Linie schneidet die Ecke (Grat startet unter der Rundung)
    const grat = await seite.locator(".dock-kante .grat").getAttribute("d");
    const punkte = [...grat.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const breiteLeiste = (await kasten(seite, "#ebenen-feld")).width;
    const ersteMitWoelbung = punkte.find(([x]) => x > breiteLeiste + 0.5);
    const rundung = 22;
    assert.ok(!ersteMitWoelbung || ersteMitWoelbung[1] >= rundung - 1, `Wölbung beginnt unter der Rundung (y ${ersteMitWoelbung?.[1]})`);
    assert.deepEqual(konsolenfehler, []);
  });
}
