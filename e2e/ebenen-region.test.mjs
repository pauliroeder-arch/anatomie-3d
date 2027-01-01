// P3: Ebenen-Blatt (langer Druck auf eine Ebene im Dock) und Regions-Filter.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { starteServer } from "./server.mjs";
import { chromium, oeffneApp, oeffneSuche, quizBereit, raten } from "./hilfen.mjs";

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

const HANDY = { breite: 393, hoehe: 852, kontext: { isMobile: true, hasTouch: true } };
async function oeffne(t, optionen = HANDY) {
  const g = await oeffneApp(browser, server.url, optionen);
  t.after(() => g.kontext.close());
  await g.seite.evaluate(() => window.__atlas.bereit.then(() => true));
  return g;
}
const item = (seite, name) => seite.locator(`.dock-item[data-ebene="${name}"]`);
/** Maus gedrückt halten (Playwright-Ersatz für langen Druck). */
async function langDruecken(seite, name, ms = 520) {
  const k = await item(seite, name).boundingBox();
  await seite.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
  await seite.mouse.down();
  await seite.waitForTimeout(ms);
  await seite.mouse.up();
}
const an = (seite) => seite.evaluate(() => window.__atlas.ebenenAn());

test("langer Druck öffnet das Blatt der Ebene, schaltet sie nicht um", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await langDruecken(seite, "muskeln");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true);
  assert.match(await seite.locator("#blatt-titel").textContent(), /Muskeln/);
  assert.equal((await an(seite)).muskeln, true, "der Klick nach dem langen Druck schaltet nicht um");
  assert.equal(await seite.locator("#ebene-muskeln").getAttribute("aria-haspopup"), "dialog");
  // kurzes Tippen schaltet weiterhin
  await item(seite, "baender").click();
  await seite.waitForFunction(() => window.__atlas.ebenenAn().baender === true);
});

test("kurzes Drücken öffnet kein Blatt", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await langDruecken(seite, "baender", 100);
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
});

test("Tastatur: Shift+F10 öffnet das Blatt, Esc schließt und gibt den Fokus zurück", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Shift+F10");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true);
  assert.match(await seite.locator("#blatt-titel").textContent(), /Knochen/);
  await seite.keyboard.press("Escape");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
  assert.equal(await seite.evaluate(() => document.activeElement.id), "ebene-knochen");
});

test("Regler im Blatt wirkt nur auf diese Ebene", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Shift+F10"); // Blatt der Knochen, obwohl Muskeln die oberste Ebene sind
  await seite.locator("#blatt-durchsicht").fill("40");
  const stand = await seite.evaluate(() => {
    const v = window.__atlas.viewer;
    const deckkraft = (ebene) => {
      const netz = [...v.objekte.values()].find((n) => n.userData.ebene === ebene);
      return Array.isArray(netz.material) ? netz.material[0].opacity : netz.material.opacity;
    };
    return { knochen: deckkraft("knochen"), muskeln: deckkraft("muskeln") };
  });
  assert.ok(stand.knochen < 0.7, `Knochen ${stand.knochen}`);
  assert.ok(stand.muskeln > 0.95, `Muskeln ${stand.muskeln}`);
});

test("Ebenen-Blatt: „Isolieren“", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#ebene-muskeln").focus();
  await seite.keyboard.press("Shift+F10");
  await seite.locator("#blatt-isolieren").click();
  await seite.waitForFunction(() => window.__atlas.isoliert()?.length > 0);
  assert.equal(await seite.locator("#isoliert").isVisible(), true);
  const nurMuskeln = await seite.evaluate(() => window.__atlas.isoliert().every((id) => window.__atlas.viewer.objekte.get(id).userData.ebene === "muskeln"));
  assert.equal(nurMuskeln, true);
  assert.equal(await seite.locator("#blatt-isolieren").textContent(), "Alles zeigen");
  await seite.locator("#blatt-isolieren").click();
  assert.equal(await seite.evaluate(() => window.__atlas.isoliert()), null);
  assert.equal(await seite.locator("#isoliert").isVisible(), false);
});

const gruppen = (seite) =>
  seite.evaluate(async () => {
    const { gruppeVon } = await import("./js/region.js");
    const a = window.__atlas;
    const aus = { obere: [], untere: [], rumpf: [], kopf: [], unklar: [] };
    for (const [id, netz] of a.viewer.objekte) {
      const g = gruppeVon(a.struktur(netz.userData.id)) ?? "unklar";
      aus[g].push({ id, sichtbar: netz.visible });
    }
    return aus;
  });
const waehleRegion = async (seite, gruppe) => {
  await seite.locator("#ebene-knochen").focus();
  await seite.keyboard.press("Shift+F10");
  await seite.locator(`#ebenen-blatt [data-region="${gruppe}"]`).click();
};

test("Region filtert das Bild: andere Regionen sind weg und nicht antippbar, die Kamera rahmt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const vorher = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  await waehleRegion(seite, "obere");
  assert.equal(await seite.locator('[data-region="obere"]').getAttribute("aria-checked"), "true");
  const g = await gruppen(seite);
  assert.ok(g.obere.length > 5 && g.untere.length > 5, "Daten für beide Gruppen vorhanden");
  assert.ok(g.obere.every((o) => o.sichtbar), "obere sichtbar");
  assert.ok(g.untere.every((o) => !o.sichtbar) && g.rumpf.every((o) => !o.sichtbar) && g.kopf.every((o) => !o.sichtbar), "untere, Rumpf und Kopf weg");
  // nicht antippbar: Strahl durch den Schwerpunkt eines ausgeblendeten Knochens trifft ihn nicht
  const getroffen = await seite.evaluate(() => {
    const a = window.__atlas;
    const id = [...a.viewer.objekte].find(([, n]) => n.userData.ebene === "knochen" && !n.visible)[0];
    const p = a.viewer.bildschirmPosition(id);
    return a.viewer.strahl(p.x, p.y).some((h) => h.id === id);
  });
  assert.equal(getroffen, false);
  await seite.waitForTimeout(1500); // Kameraflug
  const nachher = await seite.evaluate(() => window.__atlas.viewer.kameraZustand());
  assert.notDeepEqual(nachher, vorher, "Kamera hat auf die Region gerahmt");
  await seite.locator('[data-region="alle"]').click();
  const alle = await gruppen(seite);
  assert.ok(Object.values(alle).flat().every((o) => o.sichtbar), "alle wieder sichtbar");
});

test("Region „Kopf & Hals“ zeigt Luft- und Speiseröhre, „Rumpf“ auch, die Extremitäten nicht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("organe", true));
  const sichtbar = () => seite.evaluate(() => Object.fromEntries(["trachea", "oesophagus", "larynx", "cor"].map((id) => [id, window.__atlas.viewer.objekte.get(id).visible])));
  for (const [region, erwartet] of [
    ["kopf", { trachea: true, oesophagus: true, larynx: true, cor: false }],
    ["rumpf", { trachea: true, oesophagus: true, larynx: false, cor: true }],
    ["obere", { trachea: false, oesophagus: false, larynx: false, cor: false }],
  ]) {
    await seite.evaluate((r) => window.__atlas.setzeRegion(r), region);
    assert.deepEqual(await sichtbar(), erwartet, region);
  }
});

test("Suche: Treffer außerhalb der Region sind ausgegraut, ein Tipp wechselt zu Alle", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const optionen = async (text) => {
    await oeffneSuche(seite);
    await seite.locator("#suche").fill(text);
    await seite.waitForTimeout(200);
    return { innen: await seite.locator("#vorschlaege [role=option]:not(.ausserhalb)").count(), aussen: await seite.locator("#vorschlaege [role=option].ausserhalb").count() };
  };
  assert.ok((await optionen("Femur")).innen > 0, "ohne Filter gefunden");
  await waehleRegion(seite, "obere");
  const femur = await optionen("Femur");
  assert.equal(femur.innen, 0, "Femur ist nicht in der oberen Extremität");
  assert.ok(femur.aussen > 0, "Femur bleibt als ausgegrauter Treffer stehen");
  assert.match(await seite.locator("#vorschlaege .ausserhalb .region-hinweis").first().textContent(), /andere Region, tippen wechselt zu Alle/);
  assert.ok((await optionen("Humerus")).innen > 0, "Humerus gehört dazu");
  await optionen("Femur");
  await seite.locator("#vorschlaege .ausserhalb").first().click();
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await seite.locator("#region-chip").isVisible(), false);
});

test("Chip „Region ✕“ steht nebeneinander mit „Isoliert“; ✕ setzt auf Alle", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  assert.equal(await seite.locator("#region-chip").isVisible(), false);
  await waehleRegion(seite, "obere");
  const chip = seite.locator("#region-chip");
  assert.equal(await chip.isVisible(), true);
  assert.match(await chip.locator("#region-name").textContent(), /Obere Extremität/);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true).then(() => window.__atlas.zeigeEbene("knochen", false)));
  await seite.evaluate(() => window.__atlas.isoliereEbene("muskeln"));
  // Der Chip gleitet beim Erscheinen 10 px herauf: erst messen, wenn er steht
  await seite.evaluate(() => Promise.all(document.getElementById("isoliert").getAnimations().map((a) => a.finished)));
  const k1 = await chip.boundingBox();
  const k2 = await seite.locator("#isoliert").boundingBox();
  assert.ok(k2, "Isoliert-Chip da");
  assert.ok(Math.abs(k1.y - k2.y) < 4, "nebeneinander, nicht gestapelt");
  assert.ok(k1.x >= k2.x + k2.width - 1 || k2.x >= k1.x + k1.width - 1, "ohne Überlappung");
  await seite.locator("#region-aus").click();
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
  assert.equal(await chip.isVisible(), false);
});

test("Kurzes Tippen auf „Durchsicht“ öffnet das Blatt der obersten Ebene, folgt ihr, zweites Tippen schließt", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const knopf = seite.locator("#ebenen-knopf");
  await knopf.click();
  assert.equal(await knopf.getAttribute("aria-expanded"), "true");
  assert.match(await seite.locator("#blatt-titel").textContent(), /Knochen/);
  assert.equal(await seite.locator('#ebenen-blatt [data-region="obere"]').isVisible(), true, "Region im selben Blatt");
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  assert.match(await seite.locator("#blatt-titel").textContent(), /Muskeln/, "folgt der obersten Ebene");
  await knopf.click();
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
  assert.equal(await knopf.getAttribute("aria-expanded"), "false");
});

test("Kamera rahmt die Region im sichtbaren Bereich (über dem Blatt, unter der Kopfleiste) mit Rand", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await waehleRegion(seite, "obere");
  await seite.waitForTimeout(1500);
  const r = await seite.evaluate(() => {
    const a = window.__atlas;
    const ids = [...a.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id);
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const id of ids) {
      const box = new (a.viewer.kamera.position.constructor)();
      void box;
      const netz = a.viewer.objekte.get(id);
      const pos = netz.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 37) {
        const v = new (a.viewer.kamera.position.constructor)().fromBufferAttribute(pos, i).applyMatrix4(netz.matrixWorld);
        const p = a.viewer.bildschirmPosition(v);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
    }
    return { minY, maxY, minX, maxX, blattOben: document.getElementById("ebenen-blatt").getBoundingClientRect().top, kopfUnten: document.querySelector(".kopf").getBoundingClientRect().bottom, breite: innerWidth };
  });
  assert.ok(r.maxY <= r.blattOben + 4, `Unterkante ${r.maxY} über Blatt ${r.blattOben}`);
  assert.ok(r.minY >= r.kopfUnten - 4, `Oberkante ${r.minY} unter Kopf ${r.kopfUnten}`);
  const frei = r.blattOben - r.kopfUnten;
  assert.ok(r.maxY - r.minY > frei * 0.6, `füllt den freien Bereich (${Math.round(r.maxY - r.minY)} von ${Math.round(frei)})`);
});

test("Marker ausgeblendeter Strukturen sind weg und nicht antippbar (Region, Nur diese Ebene)", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const stand = () =>
    seite.evaluate(() => {
      const v = window.__atlas.viewer;
      return { sichtbar: v.markerSichtbar.length, gesamt: v.marker.length, punkte: v.markerPunkte?.geometry.attributes.position.count ?? 0 };
    });
  // Marker auf einem Femur (untere) und einem Humerus (obere): beide gesetzt
  await seite.evaluate(() => {
    const a = window.__atlas;
    const pro = (kn) => a.daten.strukturen.filter((s) => s.typ === "punkt" && s.anker?.length && s.knochen?.some((k) => k === kn)).slice(0, 3);
    const liste = [...pro("femur-r"), ...pro("humerus-r")].map((p) => ({ id: p.id, anker: p.anker, knochen: p.knochen }));
    a.viewer.zeigeMarker(liste);
  });
  const alle = await stand();
  assert.ok(alle.gesamt > 0 && alle.sichtbar === alle.gesamt, JSON.stringify(alle));
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  const obere = await stand();
  assert.ok(obere.sichtbar > 0 && obere.sichtbar < alle.gesamt && obere.punkte === obere.sichtbar, JSON.stringify(obere));
  await seite.evaluate(() => window.__atlas.setzeRegion("alle"));
  assert.equal((await stand()).sichtbar, alle.gesamt);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true).then(() => window.__atlas.zeigeEbene("knochen", false)));
  const nurMuskeln = await stand();
  assert.equal(nurMuskeln.sichtbar, 0, "ohne Knochen keine Knochenpunkte");
  assert.equal(nurMuskeln.punkte, 0);
});

test("Ein Wirbel allein: Nur die Punkte, die auf ihm sitzen, bleiben; keiner schwebt im Leeren", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  const stand = () => seite.evaluate(() => {
    const v = window.__atlas.viewer, netz = v.objekte.get("vertebra-l3");
    netz.geometry.computeBoundingBox();
    const box = netz.geometry.boundingBox.clone().applyMatrix4(netz.matrixWorld);
    return { zahl: v.markerSichtbar.length, weit: Math.max(0, ...v.markerSichtbar.map((m) => box.distanceToPoint(m.punkt))) };
  });
  await seite.evaluate(() => window.__atlas.waehle("vertebra-l3", { fliegen: false }));
  const ganz = await stand();
  assert.ok(ganz.weit > 0.05, `vorher auch auf den Nachbarn: ${JSON.stringify(ganz)}`);
  await seite.evaluate(() => window.__atlas.isoliere());
  const allein = await stand();
  assert.ok(allein.zahl >= 2 && allein.zahl < ganz.zahl && allein.weit < 0.01, JSON.stringify(allein));
  await seite.evaluate(() => window.__atlas.allesZeigen());
  assert.equal((await stand()).zahl, ganz.zahl);
});

test("Region filtert den Vorrat der Abfrage", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await quizBereit(seite);
  await raten(seite);
  const gesamt = async () => Number((await seite.locator("#quiz-stand").textContent()).match(/von (\d+)/)[1]);
  await seite.waitForFunction(() => /von \d+/.test(document.getElementById("quiz-stand").textContent));
  const alle = await gesamt();
  await seite.evaluate(() => window.__atlas.setzeRegion("obere"));
  const obere = await gesamt();
  await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
  const untere = await gesamt();
  await seite.evaluate(() => window.__atlas.setzeRegion("rumpf"));
  const rumpf = await gesamt();
  await seite.evaluate(() => window.__atlas.setzeRegion("kopf"));
  const kopf = await gesamt();
  assert.ok(kopf > 0, "Kopf und Hals haben Strukturen (P5)");
  assert.ok(obere > 0 && untere > 0 && obere < alle && untere < alle, `${alle}/${obere}/${untere}/${rumpf}`);
  assert.ok(obere + untere + rumpf + kopf >= alle, "unklare Strukturen zählen in jeder Region");
});

test("Blatt schließt bei Tipp aufs Modell (wählt dabei), nicht beim Ziehen; Karte und Esc schließen es", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#ebenen-knopf").click();
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true);
  // ein Knochen, der nicht unter dem Blatt liegt und sich dort antippen lässt
  const p = await seite.evaluate(() => {
    const a = window.__atlas;
    const oben = document.getElementById("ebenen-blatt").getBoundingClientRect().top - 20;
    for (const [id] of a.viewer.objekte) {
      const q = a.viewer.bildschirmPosition(id);
      if (q.sichtbar && q.y > 120 && q.y < oben && a.viewer.strahl(q.x, q.y)[0]?.id) return { ...q, id: a.viewer.strahl(q.x, q.y)[0].id };
    }
    return null;
  });
  assert.ok(p, "antippbarer Punkt über dem Blatt");
  // Ziehen (Drehen) lässt es offen
  await seite.mouse.move(p.x - 40, 200);
  await seite.mouse.down();
  await seite.mouse.move(p.x + 40, 240, { steps: 5 });
  await seite.mouse.up();
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), true, "Ziehen schließt nicht");
  // Tipp aufs Modell schließt und wählt
  await seite.mouse.click(p.x, p.y);
  await seite.waitForFunction(() => window.__atlas.auswahl());
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
  // Karte auf → Blatt zu
  assert.equal(await seite.locator("#karte").isVisible(), true);
  await seite.locator("#ebenen-knopf").click();
  assert.equal(await seite.locator("#karte").isVisible(), false, "Blatt auf: Karte zu");
  await seite.evaluate(() => window.__atlas.waehle("femur-l"));
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false, "Karte auf: Blatt zu");
  await seite.evaluate(() => window.__atlas.waehle(null));
  await seite.locator("#ebenen-knopf").click();
  await seite.keyboard.press("Escape");
  assert.equal(await seite.locator("#ebenen-blatt").isVisible(), false);
});

test("Querformat: Rahmung beginnt unter der Kopfleiste", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 852, hoehe: 393, kontext: { isMobile: true, hasTouch: true } });
  await waehleRegion(seite, "obere");
  await seite.waitForTimeout(1500);
  const r = await seite.evaluate(() => {
    const a = window.__atlas;
    let minY = 1e9;
    for (const [, n] of a.viewer.objekte) {
      if (!n.visible) continue;
      const pos = n.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 37) {
        const v = new (a.viewer.kamera.position.constructor)().fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld);
        minY = Math.min(minY, a.viewer.bildschirmPosition(v).y);
      }
    }
    return { minY, kopfUnten: document.querySelector(".kopf").getBoundingClientRect().bottom };
  });
  assert.ok(r.minY >= r.kopfUnten - 2, `Oberkante ${r.minY} unter Kopfleiste ${r.kopfUnten}`);
});

// ---------- Bereiche („Filter für Gelenke“) ----------
const bereich = (seite, name) => seite.locator(`[data-bereich="bereich:${name}"]`);
const sichtbareIds = (seite) => seite.evaluate(() => [...window.__atlas.viewer.objekte].filter(([, n]) => n.visible).map(([id]) => id));

test("Bereich: erst nach der Region zu sehen, zeigt nur sein Gelenk, noch einmal getippt wieder die Region", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.zeigeEbene("muskeln", true));
  await seite.locator("#ebenen-knopf").click();
  assert.equal(await seite.locator("#blatt-bereiche").isVisible(), false, "ohne Region keine Bereiche");
  await seite.locator('[data-region="untere"]').click();
  assert.deepEqual(await seite.locator("#blatt-bereiche button").allTextContents(), ["Hüfte", "Knie", "Unterschenkel", "Fuß"]);
  const ganz = await sichtbareIds(seite);
  await bereich(seite, "knie").click();
  assert.equal(await bereich(seite, "knie").getAttribute("aria-pressed"), "true");
  assert.equal(await seite.locator('[data-region="untere"]').getAttribute("aria-checked"), "true", "die Region bleibt gewählt");
  assert.equal(await seite.locator("#region-name").textContent(), "Knie");
  const knie = await sichtbareIds(seite);
  for (const id of ["femur-r", "patella-r", "vastus-medialis-r", "gastrocnemius-r"]) assert.ok(knie.includes(id), id);
  for (const id of ["femur-l", "gluteus-maximus-r", "soleus-r", "talus-r"]) assert.ok(!knie.includes(id), id);
  await bereich(seite, "knie").click();
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "untere");
  assert.deepEqual((await sichtbareIds(seite)).sort(), ganz.sort());
  await seite.locator('[data-region="kopf"]').click();
  assert.deepEqual(await seite.locator("#blatt-bereiche button").allTextContents(), ["Kopf", "Hals"]);
  await seite.locator('[data-region="alle"]').click();
  assert.equal(await seite.locator("#blatt-bereiche").isVisible(), false);
});

test("Bereich: Die Reihe passt in eine Zeile, jeder Knopf ist mit dem Finger zu treffen", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.locator("#ebenen-knopf").click();
  for (const region of ["untere", "obere", "rumpf", "kopf"]) {
    await seite.locator(`[data-region="${region}"]`).click();
    const kaesten = await seite.locator("#blatt-bereiche button").evaluateAll((l) => l.map((k) => { const r = k.getBoundingClientRect(); return { y: Math.round(r.top), h: r.height, b: r.width, passt: k.scrollWidth <= k.clientWidth }; }));
    assert.equal(new Set(kaesten.map((k) => k.y)).size, 1, `${region} in einer Zeile`);
    assert.ok(kaesten.every((k) => k.h >= 44 && k.b >= 44 && k.passt), JSON.stringify(kaesten));
  }
});

test("Bereich: Das Gelenk steht groß im freien Bild und wächst, wenn das Blatt zugeht; der Rücken zeigt sich von hinten", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { ...HANDY, kontext: { ...HANDY.kontext, reducedMotion: "reduce" } });
  await seite.locator("#ebenen-knopf").click();
  await seite.locator('[data-region="untere"]').click();
  await bereich(seite, "knie").click();
  const lage = () => seite.evaluate(() => {
    const a = window.__atlas, y = (id) => a.bildschirmPosition(id).y;
    return { knie: y("patella-r"), oben: document.querySelector(".kopf").getBoundingClientRect().bottom, blatt: document.getElementById("ebenen-blatt").getBoundingClientRect().top };
  });
  const abstand = () => seite.evaluate(() => { const k = window.__atlas.viewer.kameraZustand(); return Math.hypot(...k.position.map((x, i) => x - k.ziel[i])); });
  const offen = await lage();
  const weit = await abstand();
  assert.ok(offen.knie > offen.oben && offen.knie < offen.blatt, JSON.stringify(offen));
  await seite.locator("#ebenen-knopf").click();
  assert.ok((await abstand()) < weit * 0.97, "mehr Platz: näher heran");
  const z = () => seite.evaluate(() => { const k = window.__atlas.viewer.kameraZustand(); return k.position[2] - k.ziel[2]; });
  await seite.evaluate(() => window.__atlas.setzeRegion("bereich:ruecken"));
  assert.ok((await z()) < 0, "von hinten");
  await seite.evaluate(() => window.__atlas.setzeRegion("rumpf"));
  assert.ok((await z()) > 0, "die nächste Region wieder von vorn");
});

test("Bereich: Selbst gedreht bleibt der Blick, auch wenn das Blatt zugeht", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t, { ...HANDY, kontext: { ...HANDY.kontext, reducedMotion: "reduce" } });
  await seite.locator("#ebenen-knopf").click();
  await seite.locator('[data-region="untere"]').click();
  await bereich(seite, "knie").click();
  await seite.mouse.move(120, 300);
  await seite.mouse.down();
  await seite.mouse.move(220, 300, { steps: 5 });
  await seite.mouse.up();
  const ort = () => seite.evaluate(() => window.__atlas.viewer.kameraZustand().position);
  const strecke = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  let vorher = await ort();
  for (let still = 0; still < 3; ) { // der Schwung der Drehung läuft aus, bis die Kamera steht
    await seite.waitForTimeout(200);
    const jetzt = await ort();
    still = strecke(jetzt, vorher) < 1e-5 ? still + 1 : 0;
    vorher = jetzt;
  }
  await seite.locator("#ebenen-knopf").click();
  await seite.waitForTimeout(400);
  const weg = strecke(await ort(), vorher);
  assert.ok(weg < 0.01, `Kamera um ${weg} m gewandert`);
});

test("Bereich: Gefäße, die durch das Knie ziehen, bleiben; ein Treffer von weiter weg hebt den Bereich auf", { timeout: 110_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await seite.evaluate(() => window.__atlas.gefaesse.setze(true));
  await seite.evaluate(() => window.__atlas.setzeRegion("bereich:knie"));
  const erlaubt = (id) => seite.evaluate((x) => { const g = window.__atlas.gefaesse; return window.__atlas.zusatzErlaubt(g.struktur(x), g.netz().kasten(x)); }, id);
  assert.equal(await erlaubt("a-poplitea-r"), true);
  assert.equal(await erlaubt("a-poplitea-l"), false, "nur die rechte Seite");
  assert.equal(await erlaubt("a-dorsalis-pedis-r"), false, "liegt am Fuß");
  await seite.evaluate(() => window.__atlas.gefaesse.waehle("a-poplitea-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "bereich:knie");
  await seite.evaluate(() => window.__atlas.gefaesse.waehle("a-dorsalis-pedis-r"));
  assert.equal(await seite.evaluate(() => window.__atlas.region()), "alle");
});

test("Bereich: Das Quiz fragt nur daraus, die Suche graut anderes aus, eine Übung stellt ihn danach wieder her", { timeout: 90_000 }, async (t) => {
  const { seite } = await oeffne(t);
  await quizBereit(seite);
  await raten(seite);
  await seite.waitForFunction(() => /von \d+/.test(document.getElementById("quiz-stand").textContent));
  const gesamt = async () => Number((await seite.locator("#quiz-stand").textContent()).match(/von (\d+)/)[1]);
  await seite.evaluate(() => window.__atlas.setzeRegion("untere"));
  const region = await gesamt();
  await seite.evaluate(() => window.__atlas.setzeRegion("bereich:knie"));
  const knie = await gesamt();
  assert.ok(knie > 10 && knie < region / 2, `${knie} von ${region}`);
  assert.deepEqual(await seite.evaluate(() => ["femur-r", "calcaneus-r", "talus-r"].map((id) => window.__atlas.regionErlaubt(window.__atlas.struktur(id)))), [true, false, false], "Halt gebende Knochen fragt es nicht");
  await raten(seite, false);
  await oeffneSuche(seite);
  await seite.locator("#suche").fill("talus");
  await seite.locator("#vorschlaege [role=option].ausserhalb").first().waitFor();
  assert.equal(await seite.locator("#vorschlaege [role=option]:not(.ausserhalb)").count(), 0, "der Talus liegt außerhalb");
  await seite.keyboard.press("Escape");
  await seite.evaluate(() => window.__atlas.bewegung.oeffne("knie-flexion"));
  await seite.waitForFunction(() => window.__atlas.region() === "alle");
  await seite.locator("#karte .schliessen").click();
  await seite.waitForFunction(() => window.__atlas.region() === "bereich:knie");
});

test("Querformat: Region und Bereiche stehen ohne Rollen im Blatt, das Modell daneben", { timeout: 60_000 }, async (t) => {
  const { seite } = await oeffne(t, { breite: 852, hoehe: 393, kontext: { isMobile: true, hasTouch: true, reducedMotion: "reduce" } });
  await seite.locator("#ebenen-knopf").click();
  await seite.locator('[data-region="obere"]').click();
  await bereich(seite, "hand").click();
  const lage = await seite.evaluate(() => {
    const blatt = document.getElementById("ebenen-blatt"), r = blatt.getBoundingClientRect(), hand = document.querySelector('[data-bereich="bereich:hand"]').getBoundingClientRect();
    return { rollt: blatt.scrollHeight - blatt.clientHeight, hand: hand.bottom <= r.bottom, rechts: r.right, modell: window.__atlas.bildschirmPosition("os-metacarpi-3-r").x };
  });
  assert.ok(lage.rollt <= 1 && lage.hand && lage.modell > lage.rechts, JSON.stringify(lage));
});
