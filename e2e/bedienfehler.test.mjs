// Bedienungsfehler aus der Bugsuche vom 1.1.2027: leere Bilder, hängende Tour, verdeckte Knöpfe. Je Fund ein Test.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche } from "./hilfen.mjs";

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

const ZEIT = { timeout: 120_000 };
async function oeffne(t, { breite = 393, hoehe = 852, still = true, ...rest } = {}) {
  const { seite, kontext } = await oeffneApp(browser, server.url, { breite, hoehe, kontext: { isMobile: true, hasTouch: true, ...(still ? { reducedMotion: "reduce" } : {}) }, ...rest });
  t.after(() => kontext.close());
  await seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return { seite, kontext };
}
/** Wie viele Strukturen gerade zu sehen sind; mit `id`: ob diese es ist. */
const sichtbar = (seite, id = null) => seite.evaluate((id) => {
  const { viewer } = window.__atlas;
  const da = [...viewer.objekte].filter(([, n]) => n.visible && viewer.ebenen.get(n.userData.ebene)?.visible).map(([i]) => i);
  return id ? da.includes(id) : da.length;
}, id);
const auswahl = (seite) => seite.evaluate(() => window.__atlas.auswahl());
const kasten = (seite, sel) => seite.evaluate((sel) => {
  const e = document.querySelector(sel);
  if (!e?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
  const { left, top, right, bottom } = e.getBoundingClientRect();
  return { left, top, right, bottom };
}, sel);
const frei = (a, b) => !a || !b || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

test("Tour: „Fertig“ und sofort „Beenden“, danach läuft die nächste Tour normal", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.touren.starte("pes-anserinus"));
  for (let i = 0; i < 6; i++) await seite.evaluate(() => window.__atlas.touren.weiter());
  await seite.evaluate(() => { document.getElementById("tour-weiter").click(); document.getElementById("tour-ende").click(); });
  await seite.evaluate(() => window.__atlas.touren.starte("zns"));
  await seite.evaluate(() => document.getElementById("tour-weiter").click());
  assert.deepEqual(await seite.evaluate(() => window.__atlas.touren.stand()), { id: "zns", schritt: 1, von: 7 });
});

test("Karte: eine andere Struktur beginnt oben, dieselbe behält ihre Stelle", ZEIT, async (t) => {
  const { seite } = await oeffne(t, { breite: 375, hoehe: 667 });
  const lage = () => seite.evaluate(() => document.getElementById("karte").scrollTop);
  const rolle = () => seite.evaluate(() => { document.getElementById("karte").scrollTop = 120; });
  await seite.evaluate(() => window.__atlas.waehle("femur-r"));
  await rolle();
  assert.equal(await lage(), 120, "die Karte lässt sich rollen");
  await seite.evaluate(() => window.__atlas.karteAn(true)); // dieselbe Karte neu gezeichnet
  assert.equal(await lage(), 120, "dieselbe Karte bleibt, wo sie war");
  await seite.evaluate(() => window.__atlas.waehle("tibia-r"));
  assert.equal(await lage(), 0, "die neue Karte beginnt mit ihrem Namen");
});

test("Ebene isoliert: Gesuchtes, Sprünge aus der Karte und Touren sind zu sehen", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  const isoliere = async () => { await seite.evaluate(() => { window.__atlas.waehle(null); return window.__atlas.isoliereEbene("muskeln"); }); };
  await isoliere();
  assert.equal(await sichtbar(seite, "femur-r"), false);
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("Femur");
  await seite.keyboard.press("Enter");
  await seite.waitForFunction(() => window.__atlas.auswahl());
  assert.equal(await sichtbar(seite, await auswahl(seite)), true, "das Gesuchte ist da");
  await isoliere();
  await seite.evaluate(() => window.__atlas.waehle("gluteus-medius-r"));
  assert.equal(await sichtbar(seite, "femur-r"), false, "ein Muskel aus der isolierten Ebene lässt sie stehen");
  await seite.evaluate(() => window.__atlas.springe("femur-r"));
  assert.equal(await sichtbar(seite, "femur-r"), true, "der Sprung aus der Karte zeigt sein Ziel");
  await isoliere();
  await seite.evaluate(() => window.__atlas.touren.starte("hueftgelenk"));
  await seite.waitForFunction(() => window.__atlas.auswahl() === "os-coxae-r");
  assert.equal(await sichtbar(seite, "os-coxae-r"), true, "die Tour zeigt ihren ersten Schritt");
});

test("Isoliert: die Ebene ausschalten oder eine andere Region wählen lässt nie ein leeres Bild", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  const isoliereFemur = () => seite.evaluate(async () => { window.__atlas.waehle("femur-r"); await window.__atlas.isoliere(); window.__atlas.waehle(null); });
  await isoliereFemur();
  await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
  assert.equal(await sichtbar(seite), 1, "gehört der Knochen zur Region, bleibt er isoliert");
  await seite.evaluate(() => window.__atlas.setzeRegion("kopf"));
  assert.ok((await sichtbar(seite)) > 5, "Kopf und Hals sind da");
  assert.equal(await kasten(seite, "#isoliert"), null, "der Chip „Isoliert“ ist weg");
  await seite.evaluate(() => window.__atlas.setzeRegion("alle"));
  await isoliereFemur();
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true).then(() => window.__atlas.zeigeEbene("knochen", false)));
  assert.ok((await sichtbar(seite)) > 50, "die Muskeln sind da");
  assert.equal(await kasten(seite, "#isoliert"), null, "und der Chip ist weg");
});

test("♀ bei offener Karte eines männlichen Organs: Die Karte geht zu, die Harnblase wechselt mit", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  const koerper = (w) => seite.evaluate((w) => window.__atlas.weiblich.setze(w), w);
  const waehle = (id) => seite.evaluate((id) => window.__atlas.zeigeEbene("organe", true).then(() => { window.__atlas.waehle(id); }), id);
  await waehle("prostata");
  await seite.evaluate(() => window.__atlas.isoliere());
  await koerper(true);
  assert.equal(await auswahl(seite), null);
  assert.equal(await kasten(seite, "#karte"), null);
  assert.ok((await sichtbar(seite)) > 50, "das Bild ist nicht leer");
  await koerper(false);
  await waehle("vesica-urinaria");
  await koerper(true);
  assert.equal(await auswahl(seite), "weiblich-vesica-urinaria");
  await koerper(false);
  assert.equal(await auswahl(seite), "vesica-urinaria");
});

test("Film „Niere“ am weiblichen Körper: Die Harnblase ist da", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  const frau = () => seite.evaluate(() => new Promise((fertig) => {
    const { viewer, weiblich } = window.__atlas;
    viewer.zeichneBald();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const netz = weiblich.netz();
      const { index, attributes } = netz.gruppe.children[0].geometry;
      fertig(netz.gruppe.visible ? [...new Set(Array.from(index.array, (e) => netz.ids[attributes.nr.getX(e)]))] : []);
    }));
  }));
  await seite.evaluate(() => window.__atlas.weiblich.setze(true));
  await seite.waitForFunction(() => window.__atlas.physiologie); // lädt nach dem Modell
  await seite.evaluate(() => { window.__atlas.physiologie.oeffne("niere"); window.__atlas.physiologie.gehe(7); });
  await seite.waitForFunction(() => window.__atlas.ebenenAn().organe && window.__atlas.viewer.ebenen.has("organe"));
  assert.deepEqual(await frau(), ["weiblich-vesica-urinaria"]);
  await seite.evaluate(() => window.__atlas.physiologie.schliesse());
  assert.ok(!(await frau()).includes("weiblich-vesica-urinaria"), "danach wieder wie vorher: Organe aus");
});

test("Start → „Erklärungen“ → ✕ → Modell: derselbe Abstand wie auf dem direkten Weg", ZEIT, async (t) => {
  const abstand = async (umweg) => {
    const { seite } = await oeffne(t, { still: false, willkommen: true });
    if (umweg) {
      await seite.locator("#startseite-erklaerungen").tap();
      await seite.locator("#physio-zu").tap();
    }
    await seite.evaluate(() => document.getElementById("startseite-modell").click());
    await seite.waitForTimeout(3500);
    return seite.evaluate(() => { const { position: p, ziel: z } = window.__atlas.viewer.kameraZustand(); return Math.hypot(...p.map((w, i) => w - z[i])); });
  };
  const [direkt, umweg] = await Promise.all([abstand(false), abstand(true)]);
  assert.ok(Math.abs(direkt - umweg) < 0.05, `direkt ${direkt.toFixed(2)}, über die Erklärungen ${umweg.toFixed(2)}`);
});

test("Haut mit Tast-Ringen tritt beim Isolieren und in Filmen zurück und kommt danach wieder", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  const haut = () => seite.evaluate(() => window.__atlas.tasten.haut().sichtbar());
  await seite.evaluate(() => window.__atlas.tasten.setzeHaut(true));
  assert.equal(await haut(), true);
  await seite.evaluate(() => { window.__atlas.waehle("femur-r"); return window.__atlas.isoliere(); });
  assert.equal(await haut(), false, "isoliert");
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.equal(await haut(), true);
  await seite.evaluate(() => window.__atlas.physiologie.oeffne("atmung"));
  assert.equal(await haut(), false, "im Film");
  await seite.evaluate(() => window.__atlas.physiologie.schliesse());
  assert.equal(await haut(), true);
});

for (const [breite, hoehe] of [[320, 568], [375, 667], [393, 852]]) {
  test(`Schalter ♂/♀ ${breite}×${hoehe}: kein Chip und kein Knopf liegt darauf`, ZEIT, async (t) => {
    const { seite } = await oeffne(t, { breite, hoehe });
    const pruefe = async (wann) => {
      const wahl = await kasten(seite, ".koerper-wahl");
      for (const sel of ["#weg-chip", "#isoliert", "#region-chip", "#zurueck-chip", ".zurueck", ".ansatz-leiste", "#karte", "#gesten"]) {
        const k = await kasten(seite, sel);
        if (k) assert.ok(k.left >= 0 && k.right <= breite, `${wann}: ${sel} ragt hinaus ${JSON.stringify(k)}`);
        assert.ok(frei(wahl, k), `${wann}: ${sel} ${JSON.stringify(k)} liegt auf dem Schalter ${JSON.stringify(wahl)}`);
      }
    };
    const weg = (id) => seite.evaluate((id) => { const a = window.__atlas; a.waehle(id); document.querySelector("#karte .art-ausblenden, #karte [data-art=ausblenden]")?.click(); if (!a.weggenommen().includes(id)) { a.viewer.nimmWeg(id); a.waehle(null); } }, id);
    await weg("patella-r");
    assert.ok(await kasten(seite, "#weg-chip"), "der Chip „ausgeblendet“ ist da");
    for (const id of ["ulna-r", "ulna-l", "radius-r", "radius-l", "tibia-l", "fibula-l", "fibula-r", "humerus-l", "humerus-r"]) await seite.evaluate((id) => window.__atlas.viewer.nimmWeg(id), id);
    await seite.evaluate(() => { window.__atlas.waehle("femur-l"); document.querySelector("#karte .art-ausblenden")?.click(); window.__atlas.waehle(null); });
    await pruefe("ausgeblendet");
    await seite.evaluate(() => window.__atlas.setzeRegion("bereich:huefte"));
    await pruefe("ausgeblendet und Region");
    await seite.evaluate(() => { window.__atlas.viewer.holeAlleZurueck(); window.__atlas.waehle("femur-r"); });
    await pruefe("Region und Karte");
    await seite.evaluate(() => { window.__atlas.setzeRegion("alle"); window.__atlas.waehle("rectus-femoris-r"); });
    await seite.locator("#karte .art-ansaetze").click();
    await seite.locator(".ansatz-leiste").waitFor();
    await pruefe("Am Knochen");
  });
}

test("„Bewegung“ in der Karte beendet die Tour und öffnet die Bewegungen", ZEIT, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.touren.starte("hueftgelenk"));
  await seite.locator("#karte .art-bewegung").click();
  await seite.waitForFunction(() => window.__atlas.bewegung.offen());
  assert.equal(await seite.evaluate(() => window.__atlas.touren.stand()), null);
});

test("Karte zugewischt und sofort etwas anderes gewählt: Die neue Karte bleibt", ZEIT, async (t) => {
  const { seite, kontext } = await oeffne(t, { still: false });
  const cdp = await kontext.newCDPSession(seite);
  const wische = async () => {
    await seite.evaluate(() => window.__atlas.waehle("femur-r"));
    await seite.waitForTimeout(900);
    const g = await seite.locator("#karte .griff").boundingBox();
    const [x, y] = [g.x + g.width / 2, g.y + g.height / 2];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + i * 50 }] });
    // Der Tipp aufs Modell fällt mitten ins Hinausgleiten: im selben Augenblick wie das Loslassen, sonst wäre es Glückssache.
    await seite.evaluate(() => document.getElementById("karte").addEventListener("touchend", () => setTimeout(() => window.__danach?.(), 60), { once: true }));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await seite.waitForTimeout(900);
  };
  await wische();
  assert.equal(await auswahl(seite), null, "allein schließt das Wischen die Karte");
  await seite.evaluate(() => (window.__danach = () => window.__atlas.waehle("tibia-r")));
  await wische();
  assert.equal(await auswahl(seite), "tibia-r");
  assert.ok(await kasten(seite, "#karte"));
  assert.equal(await seite.evaluate(() => document.getElementById("karte").className.includes("zieht")), false);
});
