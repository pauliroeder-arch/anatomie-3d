// Handy quer (iPhone 15: 852 × 393): Dock senkrecht links, Karte als Seitenblatt rechts, Bühne dazwischen, nichts überlappt.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { bildAuswerten, chromium, oeffneApp, starteAbfrage } from "./hilfen.mjs";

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
  const suche = await kasten(seite, "#suche-knopf");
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

// Echtes iPhone quer: Aussparung links und rechts 59 px, unten 21 px. Nichts liegt auf dem Modell.
for (const [breite, hoehe, seitlich, unten] of [[852, 393, 59, 21], [932, 430, 59, 21], [667, 375, 0, 0], [568, 320, 0, 0]]) {
  test(`Querformat ${breite} × ${hoehe}: Kopf, Arme und Füße bleiben frei von Knöpfen`, { timeout: 90_000 }, async (t) => {
    const { seite, kontext } = await oeffne(t, { breite, hoehe });
    const cdp = await kontext.newCDPSession(seite);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: seitlich, right: seitlich, top: 0, bottom: unten } });
    await seite.evaluate(() => { document.getElementById("gesten").remove(); window.__atlas.viewer.groesse(); window.__atlas.viewer.setzeAnsichtZurueck(); });
    await seite.waitForTimeout(900);
    const modell = await seite.evaluate(async () => {
      const { viewer } = window.__atlas;
      const { strukturen } = await (await fetch("data/strukturen.json")).json();
      const { min, max } = viewer.kastenVon(strukturen.filter((s) => s.typ === "knochen").map((s) => s.id));
      const ecken = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => viewer.bildschirmPosition([x, y, z]))));
      const [xs, ys] = [ecken.map((e) => e.x), ecken.map((e) => e.y)];
      return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    });
    assert.ok(modell.width > 60 && modell.height > hoehe * 0.6, `Modell zu klein: ${JSON.stringify(modell)}`);
    assert.ok(modell.y >= 0 && modell.y + modell.height <= hoehe, `Modell ragt aus dem Bild: ${JSON.stringify(modell)}`);
    for (const wahl of ["#ebenen-feld", "#haus-knopf", "#suche-knopf", "#quellen-knopf", "#heute-chip", ".koerper-wahl"]) {
      const flaeche = (await seite.locator(wahl).isVisible()) && (await kasten(seite, wahl));
      assert.ok(!flaeche || !schneidet(modell, flaeche), `${wahl} liegt auf dem Modell: ${JSON.stringify({ modell, flaeche })}`);
    }
  });
}

test("Querformat: „Üben“ geht neben dem Modell auf, das Bild gleitet hin und zurück; neben den Knöpfen bleibt das Modell antippbar", { timeout: 90_000 }, async (t) => {
  const g = await oeffneApp(browser, server.url, { breite: BREITE, hoehe: HOEHE, kontext: { hasTouch: true, isMobile: true, reducedMotion: "no-preference" } });
  t.after(() => g.kontext.close());
  const { seite } = g;
  await seite.evaluate(() => window.__atlas.bereit.then(() => document.getElementById("gesten")?.remove()));
  const kopf = () => seite.evaluate(() => window.__atlas.viewer.bildschirmPosition("os-frontale").x);
  await seite.waitForTimeout(1200);
  const mitte = await kopf();
  // Der Kopfbereich links neben den Knöpfen gehört dem Modell
  const unter = await seite.evaluate(() => { const r = document.getElementById("haus-knopf").getBoundingClientRect(); return document.elementFromPoint(r.left - 30, r.top + 20).tagName; });
  assert.equal(unter, "CANVAS");
  // Gleich nach dem Tipp steht das Bild noch, wo es war (es gleitet los); ein Sprung wäre hier schon am Ziel.
  const gleichDanach = await seite.evaluate(async () => {
    document.getElementById("heute-chip").click();
    await Promise.resolve();
    return window.__atlas.viewer.bildschirmPosition("os-frontale").x;
  });
  assert.ok(Math.abs(gleichDanach - mitte) < 2, `das Bild springt von ${mitte.toFixed(0)} auf ${gleichDanach.toFixed(0)}`);
  await seite.waitForTimeout(1200);
  const blatt = await kasten(seite, "#heute");
  const daneben = await kopf();
  assert.ok(daneben - 60 > blatt.x + blatt.width, `Kopf bei ${daneben.toFixed(0)}, Blatt bis ${(blatt.x + blatt.width).toFixed(0)}`);
  assert.equal(await seite.locator("#haus-knopf").isVisible(), false, "die Knöpfe lägen auf dem Modell");
  await seite.locator("#heute-zu").click();
  await seite.waitForTimeout(1200);
  assert.ok(Math.abs((await kopf()) - mitte) < 2, "nach dem Schließen steht das Modell wieder in der Mitte");
  assert.equal(await seite.evaluate(() => document.activeElement.id), "heute-chip");
});

test("Querformat: Karte rechts als Seitenblatt, nichts überlappt, Modell im freien Bereich", { timeout: 90_000 }, async (t) => {
  const { seite, konsolenfehler } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  const karte = seite.locator("#karte");
  await karte.waitFor({ state: "visible", timeout: 3000 });
  await seite.waitForFunction(() => !document.getElementById("karte").getAnimations().length, null, { timeout: 5000 });
  const k = await karte.boundingBox();
  const dock = await kasten(seite, "#ebenen-feld");
  const suche = await kasten(seite, "#suche-knopf");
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
  await starteAbfrage(seite);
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
    // Rand: Die Kreise ragen höchstens --woelb über die Leiste, und er hat nirgends eine Kante, auch nicht dort, wo der
    // erste Kreis in die runde Ecke läuft (Punkte unter 0,3 px Abstand zählen nicht: Rundung der Zahlen)
    const grat = await seite.locator(".dock-kante .grat").getAttribute("d");
    const punkte = [...grat.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => [Number(m[1]), Number(m[2])]).filter(([x, y], i, alle) => i === 0 || Math.hypot(x - alle[i - 1][0], y - alle[i - 1][1]) > 0.3);
    const { breite: breiteLeiste, raum } = await seite.locator("#ebenen-feld").evaluate((e) => ({ breite: e.offsetWidth, raum: parseFloat(getComputedStyle(e).getPropertyValue("--woelb")) }));
    const weit = Math.max(...punkte.map(([x]) => x)) - breiteLeiste;
    assert.ok(Math.abs(weit - raum) < 0.6, `Kreise ragen ${weit.toFixed(1)} px heraus (Platz ${raum})`);
    for (let i = 2; i < punkte.length; i++) {
      const [a, b, c] = [punkte[i - 2], punkte[i - 1], punkte[i]];
      let knick = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * (180 / Math.PI);
      if (knick > 180) knick = 360 - knick;
      assert.ok(knick < 16, `Kante von ${knick.toFixed(1)}° bei ${b}`);
    }
    assert.deepEqual(konsolenfehler, []);
  });
}

/** Lage einer Struktur und ob sie im freien Teil liegt (nicht unter Karte, Blatt oder außerhalb), dazu die Kamera. */
const lage = (seite, id) =>
  seite.evaluate((id) => {
    const v = window.__atlas.viewer;
    const p = window.__atlas.bildschirmPosition(id);
    const oben = document.elementFromPoint(p.x, p.y);
    const d = v.kamera.position.clone().sub(v.steuerung.target);
    const rund = (x) => Number(x.toFixed(4));
    return { x: Math.round(p.x), y: Math.round(p.y), frei: Boolean(oben?.closest("#buehne")), abstand: rund(d.length()), richtung: d.normalize().toArray().map(rund), ziel: v.steuerung.target.toArray().map(rund) };
  }, id);

for (const [von, nach] of [[[390, 844], [844, 390]], [[844, 390], [390, 844]], [[820, 1180], [1180, 820]], [[1180, 820], [820, 1180]]]) {
  test(`Gedreht mit offener Karte (${von.join(" × ")} → ${nach.join(" × ")}): das Gewählte bleibt frei, Blickrichtung und Zoom bleiben`, { timeout: 90_000 }, async (t) => {
    const { seite, konsolenfehler } = await oeffne(t, { breite: von[0], hoehe: von[1] });
    await seite.evaluate(() => window.__atlas.waehle("patella-r", { fliegen: true }));
    await seite.waitForTimeout(1200);
    // selbst gedreht und etwas herausgezoomt
    await seite.evaluate(() => {
      const v = window.__atlas.viewer;
      const s = v.kameraZustand();
      const d = s.position.map((p, i) => p - s.ziel[i]);
      const [c, w] = [Math.cos(0.4), Math.sin(0.4)];
      v.setzeKameraZustand({ ...s, position: [d[0] * c - d[2] * w, d[1], d[0] * w + d[2] * c].map((x, i) => s.ziel[i] + x * 1.3) });
    });
    const vorher = await lage(seite, "patella-r");
    assert.ok(vorher.frei, JSON.stringify(vorher));
    const drehe = async ([width, height]) => {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(1200);
      const l = await lage(seite, "patella-r");
      t.diagnostic(`${width} × ${height}: ${JSON.stringify(l)}`);
      assert.ok(l.frei && l.x > 0 && l.x < width && l.y > 0 && l.y < height, JSON.stringify(l));
      assert.deepEqual([l.abstand, l.richtung], [vorher.abstand, vorher.richtung]);
    };
    await drehe(nach);
    await drehe(von);
    assert.deepEqual(konsolenfehler, []);
  });
}

test("Nur die Höhe geändert (Adressleiste): was von Hand unter die Karte geschoben wurde, bleibt dort", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844 });
  const kamera = () => seite.evaluate(() => JSON.stringify(window.__atlas.viewer.kameraZustand(), (_, w) => (typeof w === "number" ? Number(w.toFixed(9)) : w)));
  await seite.evaluate(() => window.__atlas.waehle("patella-r", { fliegen: true }));
  await seite.waitForTimeout(1200);
  await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const s = v.kameraZustand();
    v.setzeKameraZustand({ ...s, ziel: [s.ziel[0], s.ziel[1] + 0.2, s.ziel[2]], position: [s.position[0], s.position[1] + 0.2, s.position[2]] });
  });
  const geschoben = await kamera();
  await seite.setViewportSize({ width: 390, height: 780 });
  await seite.waitForTimeout(700);
  assert.equal(await kamera(), geschoben);
});

test("Gedreht mitten im Fall: das Modell sitzt danach in der Mitte des freien Teils", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 390, hoehe: 844 });
  await seite.evaluate(() => window.__atlas.faelle.oeffne({ direkt: true }));
  await seite.locator("#faelle[data-phase=frage]").waitFor();
  await seite.waitForTimeout(1000);
  await seite.setViewportSize({ width: 844, height: 390 });
  await seite.waitForTimeout(1000);
  const gedreht = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const { links, rechts } = v.verdeckteRaender;
    const ist = v.bildschirmPosition(v.steuerung.target);
    return { ist: [ist.x, ist.y], soll: [(links + innerWidth - rechts) / 2, innerHeight / 2] };
  });
  t.diagnostic(JSON.stringify(gedreht));
  assert.ok(Math.abs(gedreht.ist[0] - gedreht.soll[0]) < 30 && Math.abs(gedreht.ist[1] - gedreht.soll[1]) < 60, JSON.stringify(gedreht));
});
